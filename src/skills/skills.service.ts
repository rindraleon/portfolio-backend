import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { ReorderDto } from '../common/dto/pagination.dto';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { CreateSkillDto, UpdateSkillDto } from './dto/skill.dto';
import { Skill } from './entities/skill.entity';

@Injectable()
export class SkillsService {
  constructor(
    @InjectRepository(Skill)
    private readonly repo: Repository<Skill>,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  findPublic(): Promise<Skill[]> {
    return this.repo.find({
      where: { isVisible: true },
      order: { displayOrder: 'ASC', name: 'ASC' },
    });
  }

  findAll(): Promise<Skill[]> {
    return this.repo.find({
      order: { displayOrder: 'ASC', name: 'ASC' },
    });
  }

  async findOne(id: string): Promise<Skill> {
    const skill = await this.repo.findOne({ where: { id } });
    if (!skill) throw new NotFoundException('Compétence introuvable.');
    return skill;
  }

  async create(dto: CreateSkillDto, actor?: AuthenticatedUser): Promise<Skill> {
    const skill = this.repo.create({
      name: dto.name.trim(),
      category: dto.category.trim(),
      level: dto.level ?? 85,
      yearsOfExperience: dto.yearsOfExperience ?? 1,
      description: dto.description?.trim() ?? null,
      icon: dto.icon?.trim() ?? null,
      isVisible: dto.isVisible ?? true,
      displayOrder: dto.displayOrder ?? 0,
    });
    const saved = await this.repo.save(skill);
    await this.activityLogs.log({
      user: actor,
      action: 'CREATE',
      entityType: 'SKILL',
      entityId: saved.id,
      description: `Ajout de la compétence "${saved.name}"`,
    });
    return saved;
  }

  async update(id: string, dto: UpdateSkillDto, actor?: AuthenticatedUser): Promise<Skill> {
    const skill = await this.findOne(id);
    if (dto.name !== undefined) skill.name = dto.name.trim();
    if (dto.category !== undefined) skill.category = dto.category.trim();
    if (dto.level !== undefined) skill.level = dto.level;
    if (dto.yearsOfExperience !== undefined) skill.yearsOfExperience = dto.yearsOfExperience;
    if (dto.description !== undefined) skill.description = dto.description.trim() || null;
    if (dto.icon !== undefined) skill.icon = dto.icon.trim() || null;
    if (dto.isVisible !== undefined) skill.isVisible = dto.isVisible;
    if (dto.displayOrder !== undefined) skill.displayOrder = dto.displayOrder;

    const saved = await this.repo.save(skill);
    await this.activityLogs.log({
      user: actor,
      action: 'UPDATE',
      entityType: 'SKILL',
      entityId: saved.id,
      description: `Modification de la compétence "${saved.name}"`,
    });
    return saved;
  }

  async reorder(dto: ReorderDto, actor?: AuthenticatedUser): Promise<Skill[]> {
    await Promise.all(
      dto.items.map((item) => this.repo.update(item.id, { displayOrder: item.displayOrder })),
    );
    await this.activityLogs.log({
      user: actor,
      action: 'REORDER',
      entityType: 'SKILL',
      description: `Réordonnancement de ${dto.items.length} compétences`,
    });
    return this.findAll();
  }

  async remove(id: string, actor?: AuthenticatedUser): Promise<{ deleted: boolean }> {
    const skill = await this.findOne(id);
    await this.repo.remove(skill);
    await this.activityLogs.log({
      user: actor,
      action: 'DELETE',
      entityType: 'SKILL',
      entityId: id,
      description: `Suppression de la compétence "${skill.name}"`,
    });
    return { deleted: true };
  }
}
