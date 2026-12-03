import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { ReorderDto } from '../common/dto/pagination.dto';
import { ContentStatus } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { CreateExperienceDto, UpdateExperienceDto } from './dto/experience.dto';
import { Experience } from './entities/experience.entity';

@Injectable()
export class ExperiencesService {
  constructor(
    @InjectRepository(Experience)
    private readonly repo: Repository<Experience>,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  findPublic(): Promise<Experience[]> {
    return this.repo.find({
      where: { status: ContentStatus.PUBLISHED },
      order: { displayOrder: 'ASC', startDate: 'DESC' },
    });
  }

  findAll(): Promise<Experience[]> {
    return this.repo.find({
      order: { displayOrder: 'ASC', startDate: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Experience> {
    const exp = await this.repo.findOne({ where: { id } });
    if (!exp) throw new NotFoundException('Expérience introuvable.');
    return exp;
  }

  async create(dto: CreateExperienceDto, actor?: AuthenticatedUser): Promise<Experience> {
    const exp = this.repo.create({
      role: dto.role.trim(),
      company: dto.company.trim(),
      companyUrl: dto.companyUrl?.trim() || null,
      location: dto.location?.trim() || 'Madagascar',
      employmentType: dto.employmentType?.trim() || 'Temps plein',
      startDate: dto.startDate.trim(),
      endDate: dto.isCurrent ? null : dto.endDate?.trim() || null,
      isCurrent: dto.isCurrent ?? false,
      summary: dto.summary.trim(),
      highlights: dto.highlights ?? [],
      technologies: dto.technologies ?? [],
      status: dto.status ?? ContentStatus.PUBLISHED,
      displayOrder: dto.displayOrder ?? 0,
    });
    const saved = await this.repo.save(exp);
    await this.activityLogs.log({
      user: actor,
      action: 'CREATE',
      entityType: 'EXPERIENCE',
      entityId: saved.id,
      description: `Ajout de l’expérience "${saved.role}" chez ${saved.company}`,
    });
    return saved;
  }

  async update(
    id: string,
    dto: UpdateExperienceDto,
    actor?: AuthenticatedUser,
  ): Promise<Experience> {
    const exp = await this.findOne(id);
    if (dto.role !== undefined) exp.role = dto.role.trim();
    if (dto.company !== undefined) exp.company = dto.company.trim();
    if (dto.companyUrl !== undefined)
      exp.companyUrl = dto.companyUrl ? dto.companyUrl.trim() : null;
    if (dto.location !== undefined) exp.location = dto.location.trim();
    if (dto.employmentType !== undefined) exp.employmentType = dto.employmentType.trim();
    if (dto.startDate !== undefined) exp.startDate = dto.startDate.trim();
    if (dto.isCurrent !== undefined) exp.isCurrent = dto.isCurrent;
    if (dto.endDate !== undefined) exp.endDate = exp.isCurrent ? null : dto.endDate?.trim() || null;
    if (dto.summary !== undefined) exp.summary = dto.summary.trim();
    if (dto.highlights !== undefined) exp.highlights = dto.highlights;
    if (dto.technologies !== undefined) exp.technologies = dto.technologies;
    if (dto.status !== undefined) exp.status = dto.status;
    if (dto.displayOrder !== undefined) exp.displayOrder = dto.displayOrder;

    const saved = await this.repo.save(exp);
    await this.activityLogs.log({
      user: actor,
      action: 'UPDATE',
      entityType: 'EXPERIENCE',
      entityId: saved.id,
      description: `Modification de l’expérience "${saved.role}" chez ${saved.company}`,
    });
    return saved;
  }

  async reorder(dto: ReorderDto, actor?: AuthenticatedUser): Promise<Experience[]> {
    await Promise.all(
      dto.items.map((item) => this.repo.update(item.id, { displayOrder: item.displayOrder })),
    );
    await this.activityLogs.log({
      user: actor,
      action: 'REORDER',
      entityType: 'EXPERIENCE',
      description: `Réordonnancement de ${dto.items.length} expériences`,
    });
    return this.findAll();
  }

  async remove(id: string, actor?: AuthenticatedUser): Promise<{ deleted: boolean }> {
    const exp = await this.findOne(id);
    await this.repo.remove(exp);
    await this.activityLogs.log({
      user: actor,
      action: 'DELETE',
      entityType: 'EXPERIENCE',
      entityId: id,
      description: `Suppression de l’expérience "${exp.role}"`,
    });
    return { deleted: true };
  }
}
