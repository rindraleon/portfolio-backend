import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { MediaFolder } from '../common/enums/domain.enums';
import { AuthenticatedUser, PaginatedData } from '../common/interfaces/api-response.interface';
import { isStorageNotFoundError, StorageService } from '../common/storage/storage.service';
import { buildPaginatedData } from '../common/utils/helpers.util';
import { QueryMediaDto } from './dto/media.dto';
import { MediaFile } from './entities/media-file.entity';

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  constructor(
    @InjectRepository(MediaFile)
    private readonly repo: Repository<MediaFile>,
    private readonly storageService: StorageService,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  async upload(
    file: Express.Multer.File,
    folder: MediaFolder = MediaFolder.GENERAL,
    altText?: string,
    actor?: AuthenticatedUser,
  ): Promise<MediaFile> {
    const stored = await this.storageService.uploadFile(file, folder);

    const media = this.repo.create({
      filename: stored.filename,
      originalName: stored.originalName,
      key: stored.key,
      url: stored.url,
      mimeType: stored.mimeType,
      size: stored.size,
      width: stored.width ?? null,
      height: stored.height ?? null,
      folder,
      altText: altText?.trim() || null,
      driver: stored.driver,
      uploadedById: actor?.id ?? null,
    });

    const saved = await this.repo.save(media);

    const compressionInfo =
      stored.compressionRatio !== undefined
        ? `, -${stored.compressionRatio}% (${stored.originalSize} → ${stored.size} o)`
        : '';

    await this.activityLogs.log({
      user: actor,
      action: 'UPLOAD',
      entityType: 'MEDIA',
      entityId: saved.id,
      description: `Upload média "${saved.originalName}" (${saved.folder}, ${saved.mimeType}${compressionInfo})`,
    });

    return saved;
  }

  async findAll(query: QueryMediaDto): Promise<PaginatedData<MediaFile>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 24;
    const qb = this.repo.createQueryBuilder('media').orderBy('media.createdAt', 'DESC');

    if (query.folder) {
      qb.andWhere('media.folder = :folder', { folder: query.folder });
    }
    if (query.search) {
      qb.andWhere('(media.originalName ILIKE :s OR media.altText ILIKE :s)', {
        s: `%${query.search}%`,
      });
    }

    const [items, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return buildPaginatedData(items, total, page, limit);
  }

  async findOne(id: string): Promise<MediaFile> {
    const media = await this.repo.findOne({ where: { id } });
    if (!media) throw new NotFoundException('Fichier média introuvable.');
    return media;
  }

  async getFileStream(folder: string, filename: string) {
    if (
      !Object.values(MediaFolder).includes(folder as MediaFolder) ||
      !/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(filename)
    ) {
      throw new BadRequestException('Chemin de fichier invalide.');
    }
    const key = `${folder}/${filename}`;
    try {
      return await this.storageService.getFileStream(key);
    } catch (error) {
      if (isStorageNotFoundError(error) || (error as NodeJS.ErrnoException)?.code === 'ENOENT') {
        throw new NotFoundException('Fichier introuvable.');
      }
      this.logger.error(
        `Lecture du média ${key} impossible`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException('Stockage média indisponible.');
    }
  }

  async remove(id: string, actor?: AuthenticatedUser): Promise<{ deleted: boolean }> {
    const media = await this.findOne(id);
    await this.storageService.deleteFile(media.key);
    await this.repo.remove(media);

    await this.activityLogs.log({
      user: actor,
      action: 'DELETE',
      entityType: 'MEDIA',
      entityId: id,
      description: `Suppression du média "${media.originalName}"`,
    });
    return { deleted: true };
  }
}
