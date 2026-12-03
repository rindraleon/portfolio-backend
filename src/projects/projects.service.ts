import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { ReorderDto } from '../common/dto/pagination.dto';
import { ContentStatus } from '../common/enums/domain.enums';
import { AuthenticatedUser, PaginatedData } from '../common/interfaces/api-response.interface';
import { buildPaginatedData, slugify } from '../common/utils/helpers.util';
import { TechnologiesService } from '../technologies/technologies.service';
import { CreateProjectDto, QueryProjectsDto, UpdateProjectDto } from './dto/project.dto';
import { Project } from './entities/project.entity';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly repo: Repository<Project>,
    private readonly technologiesService: TechnologiesService,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  async findPublic(query: QueryProjectsDto): Promise<PaginatedData<Project>> {
    return this.queryProjects({ ...query, status: ContentStatus.PUBLISHED });
  }

  async findAdmin(query: QueryProjectsDto): Promise<PaginatedData<Project>> {
    return this.queryProjects(query);
  }

  private async queryProjects(query: QueryProjectsDto): Promise<PaginatedData<Project>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.repo
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.category', 'category')
      .leftJoinAndSelect('project.technologies', 'technology')
      .orderBy('project.featured', 'DESC')
      .addOrderBy('project.displayOrder', 'ASC')
      .addOrderBy('project.createdAt', 'DESC');

    if (query.status) {
      qb.andWhere('project.status = :status', { status: query.status });
    }
    if (query.featured === 'true') {
      qb.andWhere('project.featured = true');
    } else if (query.featured === 'false') {
      qb.andWhere('project.featured = false');
    }
    if (query.category) {
      qb.andWhere('(category.slug = :cat OR category.id::text = :cat)', { cat: query.category });
    }
    if (query.technology) {
      qb.andWhere(
        'EXISTS (SELECT 1 FROM project_technologies pt JOIN technologies t ON t.id = pt.technology_id WHERE pt.project_id = project.id AND (t.slug = :tech OR t.id::text = :tech))',
        { tech: query.technology },
      );
    }
    if (query.search) {
      qb.andWhere(
        '(project.title ILIKE :s OR project.shortDescription ILIKE :s OR project.role ILIKE :s OR project.client ILIKE :s)',
        { s: `%${query.search}%` },
      );
    }

    const [items, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return buildPaginatedData(items, total, page, limit);
  }

  async findBySlugPublic(slug: string): Promise<Project> {
    const project = await this.repo.findOne({
      where: { slug, status: ContentStatus.PUBLISHED },
    });
    if (!project) {
      throw new NotFoundException('Projet introuvable.');
    }
    await this.repo.increment({ id: project.id }, 'viewsCount', 1);
    project.viewsCount += 1;
    return project;
  }

  async findOne(id: string): Promise<Project> {
    const project = await this.repo.findOne({ where: { id } });
    if (!project) {
      throw new NotFoundException('Projet introuvable.');
    }
    return project;
  }

  async create(dto: CreateProjectDto, actor?: AuthenticatedUser): Promise<Project> {
    const technologies = dto.technologyIds
      ? await this.technologiesService.findByIds(dto.technologyIds)
      : [];

    const status = dto.status ?? ContentStatus.DRAFT;
    const project = this.repo.create({
      title: dto.title.trim(),
      slug: dto.slug ? slugify(dto.slug) : slugify(dto.title),
      shortDescription: dto.shortDescription.trim(),
      role: dto.role.trim(),
      year: dto.year.trim(),
      client: dto.client?.trim() || null,
      status,
      featured: dto.featured ?? false,
      displayOrder: dto.displayOrder ?? 0,
      context: dto.context?.trim() || null,
      problem: dto.problem?.trim() || null,
      objectives: dto.objectives ?? [],
      architecture: dto.architecture?.trim() || null,
      features: dto.features ?? [],
      results: dto.results ?? [],
      coverImageUrl: dto.coverImageUrl?.trim() || null,
      galleryImages: dto.galleryImages ?? [],
      githubUrl: dto.githubUrl?.trim() || null,
      demoUrl: dto.demoUrl?.trim() || null,
      docsUrl: dto.docsUrl?.trim() || null,
      categoryId: dto.categoryId ?? null,
      technologies,
      publishedAt: status === ContentStatus.PUBLISHED ? new Date() : null,
    });

    const saved = await this.repo.save(project);

    await this.activityLogs.log({
      user: actor,
      action: 'CREATE',
      entityType: 'PROJECT',
      entityId: saved.id,
      description: `Création du projet "${saved.title}" (${saved.status})`,
    });

    return this.findOne(saved.id);
  }

  async update(id: string, dto: UpdateProjectDto, actor?: AuthenticatedUser): Promise<Project> {
    const project = await this.findOne(id);

    if (dto.title !== undefined) project.title = dto.title.trim();
    if (dto.slug !== undefined) project.slug = slugify(dto.slug);
    if (dto.shortDescription !== undefined) project.shortDescription = dto.shortDescription.trim();
    if (dto.role !== undefined) project.role = dto.role.trim();
    if (dto.year !== undefined) project.year = dto.year.trim();
    if (dto.client !== undefined) project.client = dto.client ? dto.client.trim() : null;
    if (dto.featured !== undefined) project.featured = dto.featured;
    if (dto.displayOrder !== undefined) project.displayOrder = dto.displayOrder;
    if (dto.context !== undefined) project.context = dto.context ? dto.context.trim() : null;
    if (dto.problem !== undefined) project.problem = dto.problem ? dto.problem.trim() : null;
    if (dto.objectives !== undefined) project.objectives = dto.objectives;
    if (dto.architecture !== undefined)
      project.architecture = dto.architecture ? dto.architecture.trim() : null;
    if (dto.features !== undefined) project.features = dto.features;
    if (dto.results !== undefined) project.results = dto.results;
    if (dto.coverImageUrl !== undefined)
      project.coverImageUrl = dto.coverImageUrl ? dto.coverImageUrl.trim() : null;
    if (dto.galleryImages !== undefined) project.galleryImages = dto.galleryImages;
    if (dto.githubUrl !== undefined)
      project.githubUrl = dto.githubUrl ? dto.githubUrl.trim() : null;
    if (dto.demoUrl !== undefined) project.demoUrl = dto.demoUrl ? dto.demoUrl.trim() : null;
    if (dto.docsUrl !== undefined) project.docsUrl = dto.docsUrl ? dto.docsUrl.trim() : null;
    if (dto.categoryId !== undefined) project.categoryId = dto.categoryId;
    if (dto.technologyIds !== undefined) {
      project.technologies = await this.technologiesService.findByIds(dto.technologyIds);
    }
    if (dto.status !== undefined) {
      project.status = dto.status;
      if (dto.status === ContentStatus.PUBLISHED && !project.publishedAt) {
        project.publishedAt = new Date();
      }
    }

    await this.repo.save(project);

    await this.activityLogs.log({
      user: actor,
      action: 'UPDATE',
      entityType: 'PROJECT',
      entityId: project.id,
      description: `Modification du projet "${project.title}"`,
    });

    return this.findOne(project.id);
  }

  async updateStatus(
    id: string,
    status: ContentStatus,
    actor?: AuthenticatedUser,
  ): Promise<Project> {
    const project = await this.findOne(id);
    project.status = status;
    if (status === ContentStatus.PUBLISHED && !project.publishedAt) {
      project.publishedAt = new Date();
    }
    await this.repo.save(project);

    await this.activityLogs.log({
      user: actor,
      action: 'STATUS_CHANGE',
      entityType: 'PROJECT',
      entityId: project.id,
      description: `Changement de statut du projet "${project.title}" → ${status}`,
    });

    return this.findOne(project.id);
  }

  async reorder(dto: ReorderDto, actor?: AuthenticatedUser): Promise<{ reordered: number }> {
    await Promise.all(
      dto.items.map((item) => this.repo.update(item.id, { displayOrder: item.displayOrder })),
    );
    await this.activityLogs.log({
      user: actor,
      action: 'REORDER',
      entityType: 'PROJECT',
      description: `Réordonnancement de ${dto.items.length} projets`,
    });
    return { reordered: dto.items.length };
  }

  async remove(id: string, actor?: AuthenticatedUser): Promise<{ deleted: boolean }> {
    const project = await this.findOne(id);
    await this.repo.remove(project);

    await this.activityLogs.log({
      user: actor,
      action: 'DELETE',
      entityType: 'PROJECT',
      entityId: id,
      description: `Suppression du projet "${project.title}"`,
    });

    return { deleted: true };
  }
}
