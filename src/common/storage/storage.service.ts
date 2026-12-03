import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Client as MinioClient } from 'minio';
import sharp from 'sharp';
import { MediaFolder } from '../enums/domain.enums';

export interface StoredFileResult {
  key: string;
  url: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  driver: 'minio' | 'local';
}

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
const DOCUMENT_MIMES = new Set(['application/pdf']);

const PRESET_WIDTHS: Record<MediaFolder, number> = {
  [MediaFolder.PROJECTS]: 1600,
  [MediaFolder.GALLERY]: 1600,
  [MediaFolder.PROFILE]: 900,
  [MediaFolder.LOGOS]: 512,
  [MediaFolder.CV]: 0,
  [MediaFolder.GENERAL]: 1600,
};

function detectMagicMime(buffer: Buffer): string | null {
  if (buffer.length < 4) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47)
    return 'image/png';
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) return 'image/gif';
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buffer.subarray(0, 4).toString('ascii') === '%PDF') return 'application/pdf';
  return null;
}

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly driver: 'minio' | 'local';
  private readonly bucket: string;
  private readonly publicUrl: string;
  private readonly localRoot: string;
  private readonly appUrl: string;
  private minioClient: MinioClient | null = null;

  constructor(private readonly configService: ConfigService) {
    const requestedDriver = this.configService.get<string>('STORAGE_DRIVER', 'minio').toLowerCase();
    this.driver = requestedDriver === 'local' ? 'local' : 'minio';
    this.bucket = this.configService.get<string>('MINIO_BUCKET', 'portfolio-media');
    this.publicUrl = this.configService
      .get<string>('MINIO_PUBLIC_URL', `http://localhost:9000/${this.bucket}`)
      .replace(/\/$/, '');
    this.appUrl = this.configService
      .get<string>('APP_URL', 'http://localhost:4000')
      .replace(/\/$/, '');
    this.localRoot = path.resolve(
      process.cwd(),
      this.configService.get<string>('LOCAL_STORAGE_PATH', './storage'),
    );

    if (this.driver === 'minio') {
      this.minioClient = new MinioClient({
        endPoint: this.configService.get<string>('MINIO_ENDPOINT', 'localhost'),
        port: Number(this.configService.get<string>('MINIO_PORT', '9000')),
        useSSL: this.configService.get<string>('MINIO_USE_SSL', 'false') === 'true',
        accessKey: this.configService.get<string>('MINIO_ACCESS_KEY', 'minioadmin'),
        secretKey: this.configService.get<string>('MINIO_SECRET_KEY', 'minioadmin123'),
      });
    }
  }

  async onModuleInit(): Promise<void> {
    if (this.driver === 'local') {
      await fs.mkdir(this.localRoot, { recursive: true });
      return;
    }

    if (this.minioClient) {
      try {
        const exists = await this.minioClient.bucketExists(this.bucket);
        if (!exists) {
          await this.minioClient.makeBucket(this.bucket);
          const policy = {
            Version: '2012-10-17',
            Statement: [
              {
                Effect: 'Allow',
                Principal: { AWS: ['*'] },
                Action: ['s3:GetObject'],
                Resource: [`arn:aws:s3:::${this.bucket}/*`],
              },
            ],
          };
          await this.minioClient.setBucketPolicy(this.bucket, JSON.stringify(policy));
        }
      } catch (error) {
        this.logger.warn(
          `MinIO non joignable au démarrage (${error instanceof Error ? error.message : String(error)}).`,
        );
      }
    }
  }

  getDriver(): 'minio' | 'local' {
    return this.driver;
  }

  async checkHealth(): Promise<{ status: 'up' | 'degraded'; driver: string }> {
    if (this.driver === 'local') {
      await fs.mkdir(this.localRoot, { recursive: true });
      return { status: 'up', driver: 'local' };
    }
    try {
      if (this.minioClient) {
        await this.minioClient.bucketExists(this.bucket);
        return { status: 'up', driver: 'minio' };
      }
      return { status: 'degraded', driver: 'minio' };
    } catch {
      return { status: 'degraded', driver: 'minio' };
    }
  }

  async uploadFile(
    file: Express.Multer.File,
    folder: MediaFolder = MediaFolder.GENERAL,
  ): Promise<StoredFileResult> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Fichier vide ou manquant.');
    }

    const detectedMime = detectMagicMime(file.buffer) ?? file.mimetype;
    const isPdfFolder = folder === MediaFolder.CV;

    if (isPdfFolder && !DOCUMENT_MIMES.has(detectedMime)) {
      throw new BadRequestException('Le CV doit obligatoirement être un fichier PDF valide.');
    }

    const isImage = IMAGE_MIMES.has(detectedMime);
    const isPdf = DOCUMENT_MIMES.has(detectedMime);

    if (!isImage && !isPdf) {
      throw new BadRequestException(
        'Format non autorisé. Seules les images (JPEG, PNG, WebP, GIF, AVIF) et les fichiers PDF sont acceptés.',
      );
    }

    let finalBuffer = file.buffer;
    let finalMime = detectedMime;
    let extension = isPdf ? 'pdf' : 'webp';
    let width: number | undefined;
    let height: number | undefined;

    if (isImage) {
      try {
        const maxWidth = PRESET_WIDTHS[folder] || 1600;
        const pipeline = sharp(file.buffer, { failOn: 'error' }).rotate();
        const metadata = await pipeline.metadata();

        if (metadata.width && metadata.width > maxWidth) {
          pipeline.resize({ width: maxWidth, withoutEnlargement: true });
        }

        const optimized = await pipeline.webp({ quality: 82, effort: 4 }).toBuffer({
          resolveWithObject: true,
        });

        finalBuffer = optimized.data;
        finalMime = 'image/webp';
        extension = 'webp';
        width = optimized.info.width;
        height = optimized.info.height;
      } catch {
        throw new BadRequestException('Impossible de traiter l’image (fichier corrompu).');
      }
    }

    const id = randomUUID();
    const safeFilename = `${id}.${extension}`;
    const key = `${folder}/${safeFilename}`;

    if (this.driver === 'minio' && this.minioClient) {
      await this.minioClient.putObject(this.bucket, key, finalBuffer, finalBuffer.length, {
        'Content-Type': finalMime,
      });
      return {
        key,
        url: `${this.publicUrl}/${key}`,
        filename: safeFilename,
        originalName: file.originalname,
        mimeType: finalMime,
        size: finalBuffer.length,
        width,
        height,
        driver: 'minio',
      };
    }

    const targetPath = path.join(this.localRoot, key);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, finalBuffer);

    return {
      key,
      url: `${this.appUrl}/api/v1/media/files/${key}`,
      filename: safeFilename,
      originalName: file.originalname,
      mimeType: finalMime,
      size: finalBuffer.length,
      width,
      height,
      driver: 'local',
    };
  }

  async getFileBuffer(key: string): Promise<{ buffer: Buffer; mimeType: string }> {
    const normalized = path.posix.normalize(key).replace(/^(\.\.[/\\])+/, '');

    if (this.driver === 'minio' && this.minioClient) {
      const stream = await this.minioClient.getObject(this.bucket, normalized);
      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
      }
      const stat = await this.minioClient.statObject(this.bucket, normalized);
      return {
        buffer: Buffer.concat(chunks),
        mimeType:
          (stat.metaData['content-type'] as string | undefined) ?? 'application/octet-stream',
      };
    }

    const fullPath = path.join(this.localRoot, normalized);
    if (!fullPath.startsWith(this.localRoot)) {
      throw new BadRequestException('Chemin de fichier invalide.');
    }
    const buffer = await fs.readFile(fullPath);
    const mimeType = normalized.endsWith('.pdf')
      ? 'application/pdf'
      : normalized.endsWith('.webp')
        ? 'image/webp'
        : 'application/octet-stream';
    return { buffer, mimeType };
  }

  async deleteFile(key: string): Promise<void> {
    const normalized = path.posix.normalize(key).replace(/^(\.\.[/\\])+/, '');
    if (this.driver === 'minio' && this.minioClient) {
      try {
        await this.minioClient.removeObject(this.bucket, normalized);
      } catch (error) {
        this.logger.warn(
          `Suppression MinIO impossible pour ${normalized}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      return;
    }

    const fullPath = path.join(this.localRoot, normalized);
    if (fullPath.startsWith(this.localRoot)) {
      await fs.unlink(fullPath).catch(() => undefined);
    }
  }
}
