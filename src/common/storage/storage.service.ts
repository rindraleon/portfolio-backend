import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import { createReadStream } from 'fs';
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

export interface FileStreamResult {
  stream: Readable;
  mimeType: string;
  contentLength?: number;
  etag?: string;
  lastModified?: Date;
}

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
const DOCUMENT_MIMES = new Set(['application/pdf']);

const EXTENSION_MIMES: Record<string, string> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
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
  // AVIF / HEIF : boîte `ftyp` + marque (avif, avis, mif1, mif2, heic, heix, hevc…)
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii').toLowerCase();
    if (brand === 'avif' || brand === 'avis' || brand === 'mif1' || brand === 'mif2') {
      return 'image/avif';
    }
    if (brand.startsWith('hei') || brand.startsWith('hev')) {
      return 'image/heic';
    }
  }
  if (buffer.subarray(0, 4).toString('ascii') === '%PDF') return 'application/pdf';
  return null;
}

function mimeFromKey(key: string): string {
  return EXTENSION_MIMES[path.posix.extname(key).toLowerCase()] ?? 'application/octet-stream';
}

/** Vrai si l'erreur S3/MinIO correspond à un objet/bucket absent (→ 404, pas 500). */
export function isStorageNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as Record<string, unknown>;
  const name = typeof record.name === 'string' ? record.name : '';
  const code = typeof record.code === 'string' ? record.code : '';
  const metadata = record.$metadata as Record<string, unknown> | undefined;
  const status = metadata?.httpStatusCode;
  if (name === 'NoSuchBucket' || code === 'NoSuchBucket') return false;
  return (
    name === 'NoSuchKey' ||
    name === 'NotFound' ||
    code === 'NoSuchKey' ||
    code === 'NotFound' ||
    code === '404' ||
    status === 404
  );
}

function errorLabel(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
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
      // Endpoint personnalisé = S3-compatible (Neon Object Storage, MinIO distant…).
      // Sans endpoint, le SDK vise AWS S3 réel.
      const customEndpoint =
        this.configService.get<string>('AWS_ENDPOINT_URL_S3')?.trim() || undefined;
      const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID')?.trim() || undefined;
      const secretAccessKey =
        this.configService.get<string>('AWS_SECRET_ACCESS_KEY')?.trim() || undefined;
      const region = this.configService.get<string>('AWS_REGION')?.trim() || undefined;

      // Path-style OBLIGATOIRE pour Neon Object Storage (pas de virtual-hosted-style).
      // Défaut : true si endpoint personnalisé, false pour AWS. S3_FORCE_PATH_STYLE force le choix.
      const forcePathStyleRaw = this.configService
        .get<string>('S3_FORCE_PATH_STYLE')
        ?.trim()
        .toLowerCase();
      const forcePathStyle = forcePathStyleRaw
        ? forcePathStyleRaw === 'true'
        : Boolean(customEndpoint);

      if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
        this.logger.warn(
          'AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY : un seul des deux est défini, la chaîne de credentials par défaut du SDK sera utilisée.',
        );
      }

      this.s3Client = new S3Client({
        // Credentials EXPLICITES : ne pas dépendre uniquement de la chaîne par défaut
        // (utile sur Render/CI où les variables peuvent être renommées ou absentes).
        // Si absentes, le SDK retombe sur sa chaîne par défaut (env, fichier partagé, rôle IAM…).
        ...(accessKeyId && secretAccessKey
          ? { credentials: { accessKeyId, secretAccessKey } }
          : {}),
        ...(customEndpoint ? { endpoint: customEndpoint } : {}),
        // La région est fournie par la configuration ou résolue par le SDK.
        ...(region ? { region } : {}),
        forcePathStyle,
        // Neon rejette les checksums CRC32 ajoutés par défaut par les SDK récents :
        // WHEN_REQUIRED = checksum uniquement si explicitement demandé.
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
      });

      this.logger.log(
        `Stockage S3 configuré : bucket="${this.bucket}", endpoint=${customEndpoint ?? 'AWS S3 (défaut)'}, ` +
          `region=${region ?? 'résolue par le SDK'}, forcePathStyle=${forcePathStyle}, ` +
          `credentials=${accessKeyId && secretAccessKey ? 'explicites (env)' : 'chaîne par défaut du SDK'}.`,
      );
    }
  }

  async onModuleInit(): Promise<void> {
    if (this.driver === 'local') {
      await fs.mkdir(this.localRoot, { recursive: true });
      this.logger.warn(
        `STORAGE_DRIVER=local : les fichiers sont écrits sur le disque local (${this.localRoot}). ` +
          'En production (Render, conteneur éphémère), ils disparaissent à chaque redéploiement — utilisez STORAGE_DRIVER=s3.',
      );
      return;
    }

    if (this.driver === 's3') {
      if (!this.s3Client) return;
      try {
        await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`Bucket S3 "${this.bucket}" accessible.`);
      } catch (error) {
        this.logger.warn(
          `S3 non joignable au démarrage (${errorLabel(error)}). ` +
            'Vérifiez AWS_ENDPOINT_URL_S3, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY et S3_BUCKET.',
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
        this.logger.warn(`MinIO non joignable au démarrage (${errorLabel(error)}).`);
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
        return {
          status: (await this.minioClient.bucketExists(this.bucket)) ? 'up' : 'degraded',
          driver: 'minio',
        };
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

    const detectedMime = detectMagicMime(file.buffer) ?? '';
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

    // Compression AVANT envoi au bucket : Sharp → WebP redimensionné + qualité adaptative.
    // Les PDF sont stockés tels quels (pas de compression possible côté Sharp).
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

    this.logger.log(
      `Upload ${this.driver} : "${file.originalname}" (${detectedMime}) → ${key} ` +
        `(${originalSize} o → ${finalBuffer.length} o` +
        (compressionRatio !== undefined ? `, -${compressionRatio}%` : '') +
        (width && height ? `, ${width}x${height}` : '') +
        `, ${finalMime}).`,
    );

    if (this.driver === 's3' && this.s3Client) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: finalBuffer,
          ContentType: finalMime,
          // Affichage direct dans le navigateur (PDF/image) + cache long (clé UUID immuable).
          ContentDisposition: 'inline',
          CacheControl: 'public, max-age=31536000, immutable',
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
        'Content-Disposition': 'inline',
        'Cache-Control': 'public, max-age=31536000, immutable',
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

  /** Lit un fichier en mémoire (compat). Préférer getFileStream pour servir en production. */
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
      const mimeType =
        result.ContentType && result.ContentType !== 'application/octet-stream'
          ? result.ContentType
          : mimeFromKey(normalized);
      return { buffer, mimeType };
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
        mimeType: (stat.metaData['content-type'] as string | undefined) ?? mimeFromKey(normalized),
      };
    }

    const fullPath = path.join(this.localRoot, normalized);
    if (!fullPath.startsWith(this.localRoot + path.sep)) {
      throw new BadRequestException('Chemin de fichier invalide.');
    }
    const buffer = await fs.readFile(fullPath);
    return { buffer, mimeType: mimeFromKey(normalized) };
  }

  /**
   * Lit un fichier en flux (sans tout charger en mémoire) pour le servir via HTTP.
   * Le Content-Type stocké sur l'objet est renvoyé ; à défaut, il est déduit de l'extension.
   */
  async getFileStream(key: string): Promise<FileStreamResult> {
    const normalized = path.posix.normalize(key).replace(/^(\.\.[/\\])+/, '');

    if (this.driver === 's3' && this.s3Client) {
      const result = await this.s3Client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: normalized }),
      );
      if (!result.Body) {
        throw new BadRequestException('Fichier introuvable.');
      }
      const stream =
        result.Body instanceof Readable
          ? result.Body
          : Readable.from(Buffer.from(await result.Body.transformToByteArray()));
      const mimeType =
        result.ContentType && result.ContentType !== 'application/octet-stream'
          ? result.ContentType
          : mimeFromKey(normalized);
      return {
        stream,
        mimeType,
        contentLength: result.ContentLength,
        etag: result.ETag,
        lastModified: result.LastModified,
      };
    }

    if (this.driver === 'minio' && this.minioClient) {
      const stream = await this.minioClient.getObject(this.bucket, normalized);
      const stat = await this.minioClient.statObject(this.bucket, normalized);
      return {
        stream: stream as unknown as Readable,
        mimeType: (stat.metaData['content-type'] as string | undefined) ?? mimeFromKey(normalized),
        contentLength: stat.size,
        lastModified: stat.lastModified,
      };
    }

    const fullPath = path.join(this.localRoot, normalized);
    if (!fullPath.startsWith(this.localRoot + path.sep)) {
      throw new BadRequestException('Chemin de fichier invalide.');
    }
    const stat = await fs.stat(fullPath);
    return {
      stream: createReadStream(fullPath),
      mimeType: mimeFromKey(normalized),
      contentLength: stat.size,
      lastModified: stat.mtime,
    };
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
        this.logger.warn(`Suppression S3 impossible pour ${normalized}: ${errorLabel(error)}`);
      }
      return;
    }

    if (this.driver === 'minio' && this.minioClient) {
      try {
        await this.minioClient.removeObject(this.bucket, normalized);
      } catch (error) {
        this.logger.warn(`Suppression MinIO impossible pour ${normalized}: ${errorLabel(error)}`);
      }
      return;
    }

    const fullPath = path.join(this.localRoot, normalized);
    if (fullPath.startsWith(this.localRoot + path.sep)) {
      await fs.unlink(fullPath).catch(() => undefined);
    }
  }
}
