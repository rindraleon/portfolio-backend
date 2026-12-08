import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser, PaginatedData } from '../common/interfaces/api-response.interface';
import { buildPaginatedData } from '../common/utils/helpers.util';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  async findAll(query: PaginationQueryDto): Promise<PaginatedData<User>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const qb = this.repo.createQueryBuilder('user').orderBy('user.createdAt', 'DESC');

    if (query.search) {
      qb.andWhere('(user.fullName ILIKE :s OR user.email ILIKE :s)', {
        s: `%${query.search}%`,
      });
    }

    const [items, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return buildPaginatedData(items, total, page, limit);
  }

  async findById(id: string): Promise<User> {
    const user = await this.repo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('Utilisateur introuvable.');
    }
    return user;
  }

  async count(): Promise<number> {
    return this.repo.count();
  }

  async findByEmailWithSecrets(email: string): Promise<User | null> {
    return this.repo
      .createQueryBuilder('user')
      .addSelect(['user.passwordHash', 'user.refreshTokenHash'])
      .where('LOWER(user.email) = LOWER(:email)', { email })
      .getOne();
  }

  async findByIdWithSecrets(id: string): Promise<User | null> {
    return this.repo
      .createQueryBuilder('user')
      .addSelect(['user.passwordHash', 'user.refreshTokenHash'])
      .where('user.id = :id', { id })
      .getOne();
  }

  async create(dto: CreateUserDto, actor?: AuthenticatedUser): Promise<User> {
    const existing = await this.repo.findOne({ where: { email: dto.email.toLowerCase() } });
    if (existing) {
      throw new ConflictException('Un utilisateur avec cet email existe déjà.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = this.repo.create({
      email: dto.email.toLowerCase(),
      fullName: dto.fullName.trim(),
      passwordHash,
      role: dto.role ?? UserRole.EDITOR,
      isActive: true,
    });
    const saved = await this.repo.save(user);

    await this.activityLogs.log({
      user: actor,
      action: 'CREATE',
      entityType: 'USER',
      entityId: saved.id,
      description: `Création de l’utilisateur ${saved.email} (${saved.role})`,
    });

    return this.findById(saved.id);
  }

  async update(id: string, dto: UpdateUserDto, actor?: AuthenticatedUser): Promise<User> {
    const user = await this.findById(id);
    if (dto.fullName !== undefined) user.fullName = dto.fullName.trim();
    if (dto.role !== undefined) user.role = dto.role;
    if (dto.isActive !== undefined) user.isActive = dto.isActive;
    if (dto.password) {
      user.passwordHash = await bcrypt.hash(dto.password, 12);
    }

    await this.repo.save(user);

    await this.activityLogs.log({
      user: actor,
      action: 'UPDATE',
      entityType: 'USER',
      entityId: user.id,
      description: `Modification de l’utilisateur ${user.email}`,
    });

    return this.findById(user.id);
  }

  async setRefreshTokenHash(userId: string, hash: string | null): Promise<void> {
    await this.repo.update(userId, { refreshTokenHash: hash });
  }

  async setPasswordResetToken(
    userId: string,
    tokenHash: string | null,
    expiresAt: Date | null,
  ): Promise<void> {
    await this.repo.update(userId, {
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: expiresAt,
    });
  }

  async findByResetTokenHash(tokenHash: string): Promise<User | null> {
    return this.repo
      .createQueryBuilder('user')
      .addSelect([
        'user.passwordHash',
        'user.resetPasswordTokenHash',
        'user.resetPasswordExpiresAt',
      ])
      .where('user.resetPasswordTokenHash = :tokenHash', { tokenHash })
      .getOne();
  }

  async markLastLogin(userId: string): Promise<void> {
    await this.repo.update(userId, { lastLoginAt: new Date() });
  }

  async updatePassword(userId: string, newPasswordHash: string): Promise<void> {
    await this.repo.update(userId, { passwordHash: newPasswordHash });
  }

  async remove(id: string, actor?: AuthenticatedUser): Promise<{ deleted: boolean }> {
    const user = await this.findById(id);
    if (actor && actor.id === user.id) {
      throw new ConflictException('Vous ne pouvez pas supprimer votre propre compte.');
    }
    await this.repo.remove(user);

    await this.activityLogs.log({
      user: actor,
      action: 'DELETE',
      entityType: 'USER',
      entityId: id,
      description: `Suppression de l’utilisateur ${user.email}`,
    });

    return { deleted: true };
  }
}
