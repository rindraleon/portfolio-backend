import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';
import { MediaFolder } from '../enums/domain.enums';
import { ImageCompressorService } from './image-compressor.service';

describe('ImageCompressorService', () => {
  let service: ImageCompressorService;

  beforeEach(() => {
    const configService = {
      get: jest.fn((_key: string, defaultValue: string) => defaultValue),
    } as unknown as ConfigService;

    service = new ImageCompressorService(configService);
  });

  it('compresse et redimensionne une grande image PNG en WebP avant stockage', async () => {
    const width = 2400;
    const height = 1600;
    const raw = Buffer.alloc(width * height * 3);
    for (let i = 0; i < raw.length; i += 3) {
      raw[i] = (i * 13) % 256;
      raw[i + 1] = (i * 29) % 256;
      raw[i + 2] = (i * 47) % 256;
    }

    const largePng = await sharp(raw, { raw: { width, height, channels: 3 } })
      .png({ compressionLevel: 0 })
      .toBuffer();

    const result = await service.compress(largePng, MediaFolder.PROJECTS, 'image/png');

    expect(result.mimeType).toBe('image/webp');
    expect(result.extension).toBe('webp');
    expect(result.width).toBeLessThanOrEqual(1600);
    expect(result.height).toBeLessThanOrEqual(1200);
    expect(result.compressedSize).toBeLessThan(result.originalSize);
    expect(result.compressionRatio).toBeGreaterThan(50);
  });

  it('applique les dimensions spécifiques au dossier logos', async () => {
    const squarePng = await sharp({
      create: {
        width: 1024,
        height: 1024,
        channels: 4,
        background: { r: 34, g: 197, b: 94, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const result = await service.compress(squarePng, MediaFolder.LOGOS, 'image/png');

    expect(result.width).toBe(512);
    expect(result.height).toBe(512);
    expect(result.mimeType).toBe('image/webp');
  });

  it('rejette un buffer image corrompu', async () => {
    await expect(
      service.compress(Buffer.from('not-an-image'), MediaFolder.GALLERY, 'image/png'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
