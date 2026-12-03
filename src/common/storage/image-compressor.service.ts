import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';
import { MediaFolder } from '../enums/domain.enums';

export interface CompressionPreset {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  minQuality: number;
  targetMaxBytes: number;
}

export interface CompressedImageResult {
  buffer: Buffer;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  originalSize: number;
  compressedSize: number;
  savedBytes: number;
  compressionRatio: number;
  qualityUsed: number;
}

const FOLDER_PRESETS: Record<MediaFolder, CompressionPreset> = {
  [MediaFolder.PROJECTS]: {
    maxWidth: 1600,
    maxHeight: 1200,
    quality: 80,
    minQuality: 56,
    targetMaxBytes: 350 * 1024,
  },
  [MediaFolder.GALLERY]: {
    maxWidth: 1600,
    maxHeight: 1200,
    quality: 78,
    minQuality: 54,
    targetMaxBytes: 320 * 1024,
  },
  [MediaFolder.PROFILE]: {
    maxWidth: 1200,
    maxHeight: 1200,
    quality: 82,
    minQuality: 60,
    targetMaxBytes: 250 * 1024,
  },
  [MediaFolder.LOGOS]: {
    maxWidth: 512,
    maxHeight: 512,
    quality: 85,
    minQuality: 65,
    targetMaxBytes: 100 * 1024,
  },
  [MediaFolder.CV]: {
    maxWidth: 1600,
    maxHeight: 1200,
    quality: 80,
    minQuality: 56,
    targetMaxBytes: 350 * 1024,
  },
  [MediaFolder.GENERAL]: {
    maxWidth: 1600,
    maxHeight: 1200,
    quality: 80,
    minQuality: 56,
    targetMaxBytes: 350 * 1024,
  },
};

@Injectable()
export class ImageCompressorService {
  private readonly logger = new Logger(ImageCompressorService.name);
  private readonly defaultEffort: number;
  private readonly qualityOverride: number | null;
  private readonly maxWidthOverride: number | null;

  constructor(private readonly configService: ConfigService) {
    const effortRaw = Number(this.configService.get<string>('IMAGE_COMPRESSION_EFFORT', '6'));
    this.defaultEffort = Number.isFinite(effortRaw)
      ? Math.min(6, Math.max(1, Math.round(effortRaw)))
      : 6;

    const qualityRaw = this.configService.get<string>('IMAGE_COMPRESSION_QUALITY', '').trim();
    const parsedQuality = qualityRaw ? Number(qualityRaw) : NaN;
    this.qualityOverride =
      Number.isFinite(parsedQuality) && parsedQuality >= 40 && parsedQuality <= 95
        ? Math.round(parsedQuality)
        : null;

    const maxWidthRaw = this.configService.get<string>('IMAGE_MAX_WIDTH', '').trim();
    const parsedMaxWidth = maxWidthRaw ? Number(maxWidthRaw) : NaN;
    this.maxWidthOverride =
      Number.isFinite(parsedMaxWidth) && parsedMaxWidth >= 320 ? Math.round(parsedMaxWidth) : null;
  }

  getPreset(folder: MediaFolder): CompressionPreset {
    const base = FOLDER_PRESETS[folder] ?? FOLDER_PRESETS[MediaFolder.GENERAL];
    return {
      ...base,
      maxWidth: this.maxWidthOverride
        ? Math.min(base.maxWidth, this.maxWidthOverride)
        : base.maxWidth,
      quality: this.qualityOverride ?? base.quality,
    };
  }

  async compress(
    inputBuffer: Buffer,
    folder: MediaFolder = MediaFolder.GENERAL,
    originalMime?: string,
  ): Promise<CompressedImageResult> {
    if (!inputBuffer || inputBuffer.length === 0) {
      throw new BadRequestException('Image vide ou manquante.');
    }

    const preset = this.getPreset(folder);
    const originalSize = inputBuffer.length;
    const isGif = originalMime === 'image/gif';

    try {
      const probe = sharp(inputBuffer, { failOn: 'error', animated: isGif });
      const metadata = await probe.metadata();

      const isAnimated = Boolean(metadata.pages && metadata.pages > 1);
      const needsResize = Boolean(
        (metadata.width && metadata.width > preset.maxWidth) ||
        (metadata.height && metadata.height > preset.maxHeight),
      );

      const encodeAtQuality = async (quality: number) => {
        const pipeline = sharp(inputBuffer, { failOn: 'error', animated: isAnimated }).rotate();

        if (needsResize) {
          pipeline.resize({
            width: preset.maxWidth,
            height: preset.maxHeight,
            fit: 'inside',
            withoutEnlargement: true,
          });
        }

        // Sharp strips EXIF/IPTC/XMP metadata by default (no .withMetadata()), reducing weight & protecting privacy
        return pipeline
          .webp({
            quality,
            effort: this.defaultEffort,
            smartSubsample: true,
            alphaQuality: Math.min(100, quality + 10),
          })
          .toBuffer({ resolveWithObject: true });
      };

      let qualityUsed = preset.quality;
      let best = await encodeAtQuality(qualityUsed);

      // Adaptive pass: step down quality until under target weight budget (for large photos)
      while (best.data.length > preset.targetMaxBytes && qualityUsed > preset.minQuality) {
        qualityUsed = Math.max(preset.minQuality, qualityUsed - 8);
        const candidate = await encodeAtQuality(qualityUsed);
        if (candidate.data.length < best.data.length) {
          best = candidate;
        } else {
          break;
        }
      }

      // If input was already a smaller compliant WebP within dimensions, keep original bytes
      const alreadyOptimalWebp =
        originalMime === 'image/webp' &&
        !needsResize &&
        originalSize < best.data.length &&
        metadata.width &&
        metadata.height;

      const finalBuffer = alreadyOptimalWebp ? inputBuffer : best.data;
      const finalWidth = alreadyOptimalWebp ? metadata.width! : best.info.width;
      const finalHeight = alreadyOptimalWebp ? metadata.height! : best.info.height;
      const compressedSize = finalBuffer.length;
      const savedBytes = Math.max(0, originalSize - compressedSize);
      const compressionRatio =
        originalSize > 0 ? Number(((savedBytes / originalSize) * 100).toFixed(1)) : 0;

      this.logger.debug(
        `Image compressée (${folder}) : ${originalSize} o → ${compressedSize} o (-${compressionRatio}%, q=${qualityUsed}, ${finalWidth}x${finalHeight})`,
      );

      return {
        buffer: finalBuffer,
        mimeType: 'image/webp',
        extension: 'webp',
        width: finalWidth,
        height: finalHeight,
        originalSize,
        compressedSize,
        savedBytes,
        compressionRatio,
        qualityUsed,
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(
        'Impossible de compresser l’image (fichier corrompu ou format non supporté).',
      );
    }
  }
}
