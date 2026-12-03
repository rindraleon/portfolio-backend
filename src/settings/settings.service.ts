import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { MailService } from '../mail/mail.service';
import { StorageService } from '../common/storage/storage.service';
import { UpdateSettingsDto } from './dto/settings.dto';
import { SiteSetting } from './entities/site-setting.entity';

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(SiteSetting)
    private readonly repo: Repository<SiteSetting>,
    private readonly activityLogs: ActivityLogsService,
    private readonly mailService: MailService,
    private readonly storageService: StorageService,
  ) {}

  async getSettings(): Promise<SiteSetting> {
    const existing = await this.repo.find({ take: 1, order: { createdAt: 'ASC' } });
    if (existing.length > 0) {
      return existing[0];
    }

    const created = this.repo.create({
      siteName: 'Rindra Léon — Portfolio',
      siteTagline: 'Développeur Frontend & Full-stack',
      siteUrl: 'https://rindra-leon.vercel.app',
      accentColor: '#22c55e',
      seoTitle: 'Rindra Léon — Développeur Frontend & Full-stack | Portfolio',
      seoDescription:
        'Portfolio de Rindra Léon, développeur frontend et full-stack basé à Madagascar. Applications web et mobiles modernes en TypeScript, React, Next.js, Angular, NestJS et Flutter.',
      seoKeywords: [
        'Rindra Léon',
        'développeur full-stack',
        'Next.js',
        'React',
        'NestJS',
        'TypeScript',
        'Flutter',
        'Madagascar',
      ],
      canonicalUrl: 'https://rindra-leon.vercel.app/',
      footerText: '© Rindra Léon. Conçu et développé avec passion à Madagascar.',
    });
    return this.repo.save(created);
  }

  async getAdminSettings() {
    const settings = await this.getSettings();
    return {
      ...settings,
      system: {
        smtpConfigured: this.mailService.isConfigured(),
        storageDriver: this.storageService.getDriver(),
      },
    };
  }

  async updateSettings(dto: UpdateSettingsDto, actor?: AuthenticatedUser): Promise<SiteSetting> {
    const settings = await this.getSettings();
    Object.assign(settings, {
      ...(dto.siteName !== undefined ? { siteName: dto.siteName.trim() } : {}),
      ...(dto.siteTagline !== undefined ? { siteTagline: dto.siteTagline.trim() } : {}),
      ...(dto.siteUrl !== undefined ? { siteUrl: dto.siteUrl.trim() } : {}),
      ...(dto.accentColor !== undefined ? { accentColor: dto.accentColor.trim() } : {}),
      ...(dto.maintenanceMode !== undefined ? { maintenanceMode: dto.maintenanceMode } : {}),
      ...(dto.showTestimonials !== undefined ? { showTestimonials: dto.showTestimonials } : {}),
      ...(dto.showProcess !== undefined ? { showProcess: dto.showProcess } : {}),
      ...(dto.showServices !== undefined ? { showServices: dto.showServices } : {}),
      ...(dto.showAvailability !== undefined ? { showAvailability: dto.showAvailability } : {}),
      ...(dto.seoTitle !== undefined ? { seoTitle: dto.seoTitle.trim() } : {}),
      ...(dto.seoDescription !== undefined ? { seoDescription: dto.seoDescription.trim() } : {}),
      ...(dto.seoKeywords !== undefined ? { seoKeywords: dto.seoKeywords } : {}),
      ...(dto.ogImageUrl !== undefined ? { ogImageUrl: dto.ogImageUrl?.trim() || null } : {}),
      ...(dto.canonicalUrl !== undefined ? { canonicalUrl: dto.canonicalUrl?.trim() || null } : {}),
      ...(dto.robotsIndex !== undefined ? { robotsIndex: dto.robotsIndex } : {}),
      ...(dto.robotsFollow !== undefined ? { robotsFollow: dto.robotsFollow } : {}),
      ...(dto.twitterHandle !== undefined
        ? { twitterHandle: dto.twitterHandle?.trim() || null }
        : {}),
      ...(dto.analyticsId !== undefined ? { analyticsId: dto.analyticsId?.trim() || null } : {}),
      ...(dto.footerText !== undefined ? { footerText: dto.footerText?.trim() || null } : {}),
    });

    const saved = await this.repo.save(settings);
    await this.activityLogs.log({
      user: actor,
      action: 'UPDATE',
      entityType: 'SETTINGS',
      entityId: saved.id,
      description: 'Mise à jour des paramètres du site / SEO',
    });
    return saved;
  }
}
