import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { ReorderDto } from '../common/dto/pagination.dto';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { slugify } from '../common/utils/helpers.util';
import { CreateTechnologyDto, UpdateTechnologyDto } from './dto/technology.dto';
import { Technology } from './entities/technology.entity';

@Injectable()
export class TechnologiesService {
  constructor(
    @InjectRepository(Technology)
    private readonly repo: Repository<Technology>,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  findAll(): Promise<Technology[]> {
    return this.repo.find({
      order: { displayOrder: 'ASC', name: 'ASC' },
    });
  }

  findByIds(ids: string[]): Promise<Technology[]> {
    if (!ids.length) return Promise.resolve([]);
    return this.repo.find({ where: { id: In(ids) } });
  }

  async findOne(id: string): Promise<Technology> {
    const tech = await this.repo.findOne({ where: { id } });
    if (!tech) throw new NotFoundException('Technologie introuvable.');
    return tech;
  }

  async create(dto: CreateTechnologyDto, actor?: AuthenticatedUser): Promise<Technology> {
    const tech = this.repo.create({
      name: dto.name.trim(),
      slug: dto.slug ? slugify(dto.slug) : slugify(dto.name),
      category: dto.category?.trim() || 'Frontend',
      iconUrl: dto.iconUrl?.trim() || null,
      color: dto.color ?? '#22c55e',
      websiteUrl: dto.websiteUrl?.trim() || null,
      displayOrder: dto.displayOrder ?? 0,
    });
    const saved = await this.repo.save(tech);
    await this.activityLogs.log({
      user: actor,
      action: 'CREATE',
      entityType: 'TECHNOLOGY',
      entityId: saved.id,
      description: `Ajout de la technologie "${saved.name}"`,
    });
    return saved;
  }

  async update(
    id: string,
    dto: UpdateTechnologyDto,
    actor?: AuthenticatedUser,
  ): Promise<Technology> {
    const tech = await this.findOne(id);
    if (dto.name !== undefined) tech.name = dto.name.trim();
    if (dto.slug !== undefined) tech.slug = slugify(dto.slug);
    else if (dto.name !== undefined) tech.slug = slugify(dto.name);
    if (dto.category !== undefined) tech.category = dto.category.trim();
    if (dto.iconUrl !== undefined) tech.iconUrl = dto.iconUrl.trim() || null;
    if (dto.color !== undefined) tech.color = dto.color;
    if (dto.websiteUrl !== undefined) tech.websiteUrl = dto.websiteUrl.trim() || null;
    if (dto.displayOrder !== undefined) tech.displayOrder = dto.displayOrder;

    const saved = await this.repo.save(tech);
    await this.activityLogs.log({
      user: actor,
      action: 'UPDATE',
      entityType: 'TECHNOLOGY',
      entityId: saved.id,
      description: `Mise à jour de la technologie "${saved.name}"`,
    });
    return saved;
  }

  async reorder(dto: ReorderDto, actor?: AuthenticatedUser): Promise<Technology[]> {
    await Promise.all(
      dto.items.map((item) => this.repo.update(item.id, { displayOrder: item.displayOrder })),
    );
    await this.activityLogs.log({
      user: actor,
      action: 'REORDER',
      entityType: 'TECHNOLOGY',
      description: `Réordonnancement de ${dto.items.length} technologies`,
    });
    return this.findAll();
  }

  async remove(id: string, actor?: AuthenticatedUser): Promise<{ deleted: boolean }> {
    const tech = await this.findOne(id);
    await this.repo.remove(tech);
    await this.activityLogs.log({
      user: actor,
      action: 'DELETE',
      entityType: 'TECHNOLOGY',
      entityId: id,
      description: `Suppression de la technologie "${tech.name}"`,
    });
    return { deleted: true };
  }
}
