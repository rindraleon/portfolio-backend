import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { ReorderDto } from '../common/dto/pagination.dto';
import { ContentStatus, EducationType } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { CreateEducationDto, UpdateEducationDto } from './dto/education.dto';
import { Education } from './entities/education.entity';

@Injectable()
export class EducationService {
  constructor(
    @InjectRepository(Education)
    private readonly repo: Repository<Education>,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  findPublic(): Promise<Education[]> {
    return this.repo.find({
      where: { status: ContentStatus.PUBLISHED },
      order: { displayOrder: 'ASC', startDate: 'DESC' },
    });
  }

  findAll(): Promise<Education[]> {
    return this.repo.find({
      order: { displayOrder: 'ASC', startDate: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Education> {
    const item = await this.repo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Formation ou certification introuvable.');
    return item;
  }

  async create(dto: CreateEducationDto, actor?: AuthenticatedUser): Promise<Education> {
    const item = this.repo.create({
      title: dto.title.trim(),
      institution: dto.institution.trim(),
      location: dto.location?.trim() || null,
      type: dto.type ?? EducationType.EDUCATION,
      startDate: dto.startDate.trim(),
      endDate: dto.isCurrent ? null : dto.endDate?.trim() || null,
      isCurrent: dto.isCurrent ?? false,
      description: dto.description?.trim() || null,
      credentialId: dto.credentialId?.trim() || null,
      credentialUrl: dto.credentialUrl?.trim() || null,
      status: dto.status ?? ContentStatus.PUBLISHED,
      displayOrder: dto.displayOrder ?? 0,
    });
    const saved = await this.repo.save(item);
    await this.activityLogs.log({
      user: actor,
      action: 'CREATE',
      entityType: 'EDUCATION',
      entityId: saved.id,
      description: `Ajout de "${saved.title}" (${saved.type})`,
    });
    return saved;
  }

  async update(id: string, dto: UpdateEducationDto, actor?: AuthenticatedUser): Promise<Education> {
    const item = await this.findOne(id);
    if (dto.title !== undefined) item.title = dto.title.trim();
    if (dto.institution !== undefined) item.institution = dto.institution.trim();
    if (dto.location !== undefined) item.location = dto.location ? dto.location.trim() : null;
    if (dto.type !== undefined) item.type = dto.type;
    if (dto.startDate !== undefined) item.startDate = dto.startDate.trim();
    if (dto.isCurrent !== undefined) item.isCurrent = dto.isCurrent;
    if (dto.endDate !== undefined)
      item.endDate = item.isCurrent ? null : dto.endDate?.trim() || null;
    if (dto.description !== undefined)
      item.description = dto.description ? dto.description.trim() : null;
    if (dto.credentialId !== undefined)
      item.credentialId = dto.credentialId ? dto.credentialId.trim() : null;
    if (dto.credentialUrl !== undefined)
      item.credentialUrl = dto.credentialUrl ? dto.credentialUrl.trim() : null;
    if (dto.status !== undefined) item.status = dto.status;
    if (dto.displayOrder !== undefined) item.displayOrder = dto.displayOrder;

    const saved = await this.repo.save(item);
    await this.activityLogs.log({
      user: actor,
      action: 'UPDATE',
      entityType: 'EDUCATION',
      entityId: saved.id,
      description: `Modification de "${saved.title}"`,
    });
    return saved;
  }

  async reorder(dto: ReorderDto, actor?: AuthenticatedUser): Promise<Education[]> {
    await Promise.all(
      dto.items.map((item) => this.repo.update(item.id, { displayOrder: item.displayOrder })),
    );
    await this.activityLogs.log({
      user: actor,
      action: 'REORDER',
      entityType: 'EDUCATION',
      description: `Réordonnancement de ${dto.items.length} formations/certifications`,
    });
    return this.findAll();
  }

  async remove(id: string, actor?: AuthenticatedUser): Promise<{ deleted: boolean }> {
    const item = await this.findOne(id);
    await this.repo.remove(item);
    await this.activityLogs.log({
      user: actor,
      action: 'DELETE',
      entityType: 'EDUCATION',
      entityId: id,
      description: `Suppression de "${item.title}"`,
    });
    return { deleted: true };
  }
}
