import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Readable } from 'stream';
import { Client as MinioClient } from 'minio';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { MediaFolder } from '../enums/domain.enums';
import { ImageCompressorService } from './image-compressor.service';

export interface StoredFileResult {
  key: string;
  url: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  originalSize?: number;
  compressionRatio?: number;
  width?: number;
  height?: number;
  driver: 'minio' | 'local' | 's3';
}

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
const DOCUMENT_MIMES = new Set(['application/pdf']);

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
  private readonly driver: 'minio' | 'local' | 's3';
  private readonly bucket: string;
  private readonly publicUrl: string;
  private readonly localRoot: string;
  private readonly appUrl: string;
  private readonly minioClient: MinioClient | null = null;
  private readonly s3Client: S3Client | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly imageCompressor: ImageCompressorService,
  ) {
    const requestedDriver = this.configService.get<string>('STORAGE_DRIVER', 'minio').toLowerCase();
    this.driver = requestedDriver === 'local' ? 'local' : requestedDriver === 's3' ? 's3' : 'minio';
    this.bucket = this.configService.get<string>(
      this.driver === 's3' ? 'S3_BUCKET' : 'MINIO_BUCKET',
      this.driver === 's3' ? 'assets' : 'portfolio-media',
    );
    const defaultPublicUrl = this.driver === 's3' ? '' : `http://localhost:9000/${this.bucket}`;
    this.publicUrl = this.configService
      .get<string>(this.driver === 's3' ? 'S3_PUBLIC_URL' : 'MINIO_PUBLIC_URL', defaultPublicUrl)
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

    if (this.driver === 's3') {
      this.s3Client = new S3Client({
        forcePathStyle: this.configService.get<string>('S3_FORCE_PATH_STYLE', 'true') === 'true',
        ...(this.configService.get<string>('AWS_ENDPOINT_URL_S3')
          ? { endpoint: this.configService.get<string>('AWS_ENDPOINT_URL_S3') }
          : {}),
        ...(this.configService.get<string>('AWS_REGION')
          ? { region: this.configService.get<string>('AWS_REGION') }
          : {}),
      });
    }
  }

  async onModuleInit(): Promise<void> {
    if (this.driver === 'local') {
      await fs.mkdir(this.localRoot, { recursive: true });
      return;
    }

    if (this.driver === 's3') {
      if (!this.s3Client) return;
      try {
        await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      } catch (error) {
        this.logger.warn(
          `S3 non joignable au démarrage (${error instanceof Error ? error.message : String(error)}).`,
        );
      }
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

  getDriver(): 'minio' | 'local' | 's3' {
    return this.driver;
  }

  async checkHealth(): Promise<{ status: 'up' | 'degraded'; driver: string }> {
    if (this.driver === 'local') {
      await fs.mkdir(this.localRoot, { recursive: true });
      return { status: 'up', driver: 'local' };
    }
    try {
      if (this.driver === 's3' && this.s3Client) {
        await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucket }));
        return { status: 'up', driver: 's3' };
      }
      if (this.minioClient) {
        await this.minioClient.bucketExists(this.bucket);
        return { status: 'up', driver: 'minio' };
      }
      return { status: 'degraded', driver: this.driver };
    } catch {
      return { status: 'degraded', driver: this.driver };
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
    let originalSize = file.buffer.length;
    let compressionRatio: number | undefined;

    if (isImage) {
      const compressed = await this.imageCompressor.compress(file.buffer, folder, detectedMime);
      finalBuffer = compressed.buffer;
      finalMime = compressed.mimeType;
      extension = compressed.extension;
      width = compressed.width;
      height = compressed.height;
      originalSize = compressed.originalSize;
      compressionRatio = compressed.compressionRatio;
    }

    const id = randomUUID();
    const safeFilename = `${id}.${extension}`;
    const key = `${folder}/${safeFilename}`;

    if (this.driver === 's3' && this.s3Client) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: finalBuffer,
          ContentType: finalMime,
        }),
      );
      return {
        key,
        url: this.publicUrl
          ? `${this.publicUrl}/${key}`
          : `${this.appUrl}/api/v1/media/files/${key}`,
        filename: safeFilename,
        originalName: file.originalname,
        mimeType: finalMime,
        size: finalBuffer.length,
        originalSize,
        compressionRatio,
        width,
        height,
        driver: 's3',
      };
    }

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
        originalSize,
        compressionRatio,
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
      originalSize,
      compressionRatio,
      width,
      height,
      driver: 'local',
    };
  }

  async getFileBuffer(key: string): Promise<{ buffer: Buffer; mimeType: string }> {
    const normalized = path.posix.normalize(key).replace(/^(\.\.[/\\])+/, '');

    if (this.driver === 's3' && this.s3Client) {
      const result = await this.s3Client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: normalized }),
      );
      if (!result.Body) {
        throw new BadRequestException('Fichier introuvable.');
      }
      const buffer =
        result.Body instanceof Readable
          ? await this.streamToBuffer(result.Body)
          : Buffer.from(await result.Body.transformToByteArray());
      return {
        buffer,
        mimeType: result.ContentType ?? 'application/octet-stream',
      };
    }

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
    const mimeType = this.resolveLocalMimeType(normalized);
    return { buffer, mimeType };
  }

  private resolveLocalMimeType(filename: string): string {
    if (filename.endsWith('.pdf')) return 'application/pdf';
    if (filename.endsWith('.webp')) return 'image/webp';
    return 'application/octet-stream';
  }

  private async streamToBuffer(stream: Readable): Promise<Buffer> {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
    }
    return Buffer.concat(chunks);
  }

  async deleteFile(key: string): Promise<void> {
    const normalized = path.posix.normalize(key).replace(/^(\.\.[/\\])+/, '');
    if (this.driver === 's3' && this.s3Client) {
      try {
        await this.s3Client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: normalized }));
      } catch (error) {
        this.logger.warn(
          `Suppression S3 impossible pour ${normalized}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      return;
    }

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
