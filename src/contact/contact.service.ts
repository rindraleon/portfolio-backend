import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { ContactMessageStatus, EmailDeliveryStatus } from '../common/enums/domain.enums';
import { AuthenticatedUser, PaginatedData } from '../common/interfaces/api-response.interface';
import { buildPaginatedData } from '../common/utils/helpers.util';
import { MailService } from '../mail/mail.service';
import {
  CreateContactMessageDto,
  QueryContactMessagesDto,
  ReplyContactMessageDto,
} from './dto/contact.dto';
import { ContactMessage } from './entities/contact-message.entity';

@Injectable()
export class ContactService {
  constructor(
    @InjectRepository(ContactMessage)
    private readonly repo: Repository<ContactMessage>,
    private readonly mailService: MailService,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  async submit(
    dto: CreateContactMessageDto,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<{ id: string; received: boolean; emailNotificationStatus: EmailDeliveryStatus }> {
    // Protection anti-spam honeypot : rejeter silencieusement ou bloquer les bots
    if (dto.website && dto.website.trim().length > 0) {
      throw new BadRequestException('Requête rejetée par la protection anti-spam.');
    }

    const entity = this.repo.create({
      name: dto.name.trim(),
      email: dto.email.trim().toLowerCase(),
      phone: dto.phone?.trim() || null,
      company: dto.company?.trim() || null,
      subject: dto.subject.trim(),
      message: dto.message.trim(),
      status: ContactMessageStatus.NEW,
      adminNotificationStatus: EmailDeliveryStatus.PENDING,
      visitorConfirmationStatus: EmailDeliveryStatus.PENDING,
      emailAttempts: 0,
      ipAddress: meta.ipAddress ?? null,
      userAgent: meta.userAgent ?? null,
    });

    const saved = await this.repo.save(entity);
    const delivered = await this.dispatchEmails(saved);

    return {
      id: delivered.id,
      received: true,
      emailNotificationStatus: delivered.adminNotificationStatus,
    };
  }

  async retryEmails(id: string, actor?: AuthenticatedUser): Promise<ContactMessage> {
    const message = await this.findOne(id);
    const updated = await this.dispatchEmails(message);

    await this.activityLogs.log({
      user: actor,
      action: 'RETRY_EMAIL',
      entityType: 'CONTACT',
      entityId: updated.id,
      description: `Nouvelle tentative SMTP pour le message de ${updated.email} (admin: ${updated.adminNotificationStatus}, visiteur: ${updated.visitorConfirmationStatus})`,
    });

    return updated;
  }

  private async dispatchEmails(entity: ContactMessage): Promise<ContactMessage> {
    const errors: string[] = [];

    if (entity.adminNotificationStatus !== EmailDeliveryStatus.SENT) {
      const adminMail = this.mailService.buildAdminNotification({
        name: entity.name,
        email: entity.email,
        subject: entity.subject,
        message: entity.message,
        phone: entity.phone ?? undefined,
        company: entity.company ?? undefined,
      });
      const adminResult = await this.mailService.sendWithRetry(adminMail);
      entity.emailAttempts += adminResult.attempts;
      entity.adminNotificationStatus = adminResult.success
        ? EmailDeliveryStatus.SENT
        : EmailDeliveryStatus.FAILED;
      if (!adminResult.success && adminResult.error) {
        errors.push(`Admin: ${adminResult.error}`);
      }
    }

    if (entity.visitorConfirmationStatus !== EmailDeliveryStatus.SENT) {
      const visitorMail = this.mailService.buildVisitorConfirmation({
        name: entity.name,
        email: entity.email,
        subject: entity.subject,
      });
      const visitorResult = await this.mailService.sendWithRetry(visitorMail);
      entity.visitorConfirmationStatus = visitorResult.success
        ? EmailDeliveryStatus.SENT
        : EmailDeliveryStatus.FAILED;
      if (!visitorResult.success && visitorResult.error) {
        errors.push(`Visiteur: ${visitorResult.error}`);
      }
    }

    entity.lastEmailError = errors.length > 0 ? errors.join(' | ') : null;
    return this.repo.save(entity);
  }

  async findAll(query: QueryContactMessagesDto): Promise<PaginatedData<ContactMessage>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.repo.createQueryBuilder('msg').orderBy('msg.createdAt', 'DESC');
    if (query.status) {
      qb.andWhere('msg.status = :status', { status: query.status });
    }
    if (query.search) {
      qb.andWhere(
        '(msg.name ILIKE :s OR msg.email ILIKE :s OR msg.subject ILIKE :s OR msg.message ILIKE :s)',
        { s: `%${query.search}%` },
      );
    }

    const [items, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return buildPaginatedData(items, total, page, limit);
  }

  async findOne(id: string): Promise<ContactMessage> {
    const message = await this.repo.findOne({ where: { id } });
    if (!message) throw new NotFoundException('Message de contact introuvable.');
    return message;
  }

  async updateStatus(
    id: string,
    status: ContactMessageStatus,
    actor?: AuthenticatedUser,
  ): Promise<ContactMessage> {
    const msg = await this.findOne(id);
    msg.status = status;
    const saved = await this.repo.save(msg);

    await this.activityLogs.log({
      user: actor,
      action: 'STATUS_CHANGE',
      entityType: 'CONTACT',
      entityId: saved.id,
      description: `Statut du message de ${saved.email} passé à ${status}`,
    });
    return saved;
  }

  async reply(
    id: string,
    dto: ReplyContactMessageDto,
    actor?: AuthenticatedUser,
  ): Promise<{ message: ContactMessage; emailSent: boolean; emailError?: string }> {
    const msg = await this.findOne(id);
    const mailPayload = this.mailService.buildAdminReply({
      name: msg.name,
      email: msg.email,
      originalSubject: msg.subject,
      replyMessage: dto.replyContent.trim(),
    });

    const result = await this.mailService.sendWithRetry(mailPayload);

    msg.replyContent = dto.replyContent.trim();
    msg.repliedAt = new Date();
    msg.status = ContactMessageStatus.REPLIED;
    if (!result.success && result.error) {
      msg.lastEmailError = `Réponse: ${result.error}`;
    }

    const saved = await this.repo.save(msg);

    await this.activityLogs.log({
      user: actor,
      action: 'REPLY',
      entityType: 'CONTACT',
      entityId: saved.id,
      description: `Réponse enregistrée pour ${saved.email} (SMTP: ${result.success ? 'envoyé' : 'échec'})`,
    });

    return {
      message: saved,
      emailSent: result.success,
      emailError: result.error,
    };
  }

  async remove(id: string, actor?: AuthenticatedUser): Promise<{ deleted: boolean }> {
    const msg = await this.findOne(id);
    await this.repo.remove(msg);
    await this.activityLogs.log({
      user: actor,
      action: 'DELETE',
      entityType: 'CONTACT',
      entityId: id,
      description: `Suppression du message de ${msg.email}`,
    });
    return { deleted: true };
  }
}
