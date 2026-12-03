import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticatedUser, PaginatedData } from '../common/interfaces/api-response.interface';
import { buildPaginatedData } from '../common/utils/helpers.util';
import { QueryActivityLogsDto } from './dto/query-activity-logs.dto';
import { ActivityLog } from './entities/activity-log.entity';

export interface LogActivityParams {
  user?: AuthenticatedUser | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  description: string;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
}

@Injectable()
export class ActivityLogsService {
  constructor(
    @InjectRepository(ActivityLog)
    private readonly repo: Repository<ActivityLog>,
  ) {}

  async log(params: LogActivityParams): Promise<ActivityLog> {
    const entry = this.repo.create({
      userId: params.user?.id ?? null,
      userEmail: params.user?.email ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      description: params.description,
      metadata: params.metadata ?? null,
      ipAddress: params.ipAddress ?? null,
    });
    return this.repo.save(entry);
  }

  async findAll(query: QueryActivityLogsDto): Promise<PaginatedData<ActivityLog>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const qb = this.repo.createQueryBuilder('log').orderBy('log.createdAt', 'DESC');

    if (query.action) {
      qb.andWhere('log.action = :action', { action: query.action });
    }
    if (query.entityType) {
      qb.andWhere('log.entityType = :entityType', { entityType: query.entityType });
    }
    if (query.search) {
      qb.andWhere(
        '(log.description ILIKE :search OR log.userEmail ILIKE :search OR log.entityType ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    const [items, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return buildPaginatedData(items, total, page, limit);
  }

  async findRecent(limit = 10): Promise<ActivityLog[]> {
    return this.repo.find({
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }
}
