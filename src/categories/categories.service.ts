import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { ReorderDto } from '../common/dto/pagination.dto';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { slugify } from '../common/utils/helpers.util';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { Category } from './entities/category.entity';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly repo: Repository<Category>,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  findAll(): Promise<Category[]> {
    return this.repo.find({
      order: { displayOrder: 'ASC', name: 'ASC' },
    });
  }

  async findOne(id: string): Promise<Category> {
    const category = await this.repo.findOne({ where: { id } });
    if (!category) throw new NotFoundException('Catégorie introuvable.');
    return category;
  }

  async create(dto: CreateCategoryDto, actor?: AuthenticatedUser): Promise<Category> {
    const category = this.repo.create({
      name: dto.name.trim(),
      slug: dto.slug ? slugify(dto.slug) : slugify(dto.name),
      description: dto.description?.trim() ?? null,
      icon: dto.icon?.trim() ?? null,
      color: dto.color ?? '#22c55e',
      displayOrder: dto.displayOrder ?? 0,
    });
    const saved = await this.repo.save(category);
    await this.activityLogs.log({
      user: actor,
      action: 'CREATE',
      entityType: 'CATEGORY',
      entityId: saved.id,
      description: `Création de la catégorie "${saved.name}"`,
    });
    return saved;
  }

  async update(id: string, dto: UpdateCategoryDto, actor?: AuthenticatedUser): Promise<Category> {
    const category = await this.findOne(id);
    if (dto.name !== undefined) category.name = dto.name.trim();
    if (dto.slug !== undefined) category.slug = slugify(dto.slug);
    else if (dto.name !== undefined) category.slug = slugify(dto.name);
    if (dto.description !== undefined) category.description = dto.description.trim() || null;
    if (dto.icon !== undefined) category.icon = dto.icon.trim() || null;
    if (dto.color !== undefined) category.color = dto.color;
    if (dto.displayOrder !== undefined) category.displayOrder = dto.displayOrder;

    const saved = await this.repo.save(category);
    await this.activityLogs.log({
      user: actor,
      action: 'UPDATE',
      entityType: 'CATEGORY',
      entityId: saved.id,
      description: `Mise à jour de la catégorie "${saved.name}"`,
    });
    return saved;
  }

  async reorder(dto: ReorderDto, actor?: AuthenticatedUser): Promise<Category[]> {
    await Promise.all(
      dto.items.map((item) => this.repo.update(item.id, { displayOrder: item.displayOrder })),
    );
    await this.activityLogs.log({
      user: actor,
      action: 'REORDER',
      entityType: 'CATEGORY',
      description: `Réordonnancement de ${dto.items.length} catégories`,
    });
    return this.findAll();
  }

  async remove(id: string, actor?: AuthenticatedUser): Promise<{ deleted: boolean }> {
    const category = await this.findOne(id);
    await this.repo.remove(category);
    await this.activityLogs.log({
      user: actor,
      action: 'DELETE',
      entityType: 'CATEGORY',
      entityId: id,
      description: `Suppression de la catégorie "${category.name}"`,
    });
    return { deleted: true };
  }
}
