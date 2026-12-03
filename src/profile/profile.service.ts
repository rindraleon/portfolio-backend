import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { MediaFolder } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { MediaService } from '../media/media.service';
import { UpdateProfileDto } from './dto/profile.dto';
import { Profile } from './entities/profile.entity';

@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(Profile)
    private readonly repo: Repository<Profile>,
    private readonly mediaService: MediaService,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  async getProfile(): Promise<Profile> {
    const existing = await this.repo.find({ take: 1, order: { createdAt: 'ASC' } });
    if (existing.length > 0) {
      return existing[0];
    }

    const created = this.repo.create({
      fullName: 'Rindra Léon',
      headline: 'Développeur Frontend & Full-stack',
      heroTagline:
        'Je conçois des applications web et mobiles performantes avec TypeScript, React, Next.js, Angular et NestJS.',
      bio: "Développeur full-stack spécialisé dans la création d'applications web et mobiles robustes, maintenables et centrées sur l'utilisateur.",
      email: 'rindra.leon@gmail.com',
      location: 'Madagascar',
      isAvailable: true,
      availabilityText: 'Disponible pour de nouveaux projets',
    });
    return this.repo.save(created);
  }

  async updateProfile(dto: UpdateProfileDto, actor?: AuthenticatedUser): Promise<Profile> {
    const profile = await this.getProfile();
    Object.assign(profile, {
      ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
      ...(dto.headline !== undefined ? { headline: dto.headline.trim() } : {}),
      ...(dto.heroTagline !== undefined ? { heroTagline: dto.heroTagline.trim() } : {}),
      ...(dto.bio !== undefined ? { bio: dto.bio.trim() } : {}),
      ...(dto.secondaryBio !== undefined ? { secondaryBio: dto.secondaryBio?.trim() || null } : {}),
      ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl?.trim() || null } : {}),
      ...(dto.heroBackgroundUrl !== undefined
        ? { heroBackgroundUrl: dto.heroBackgroundUrl?.trim() || null }
        : {}),
      ...(dto.email !== undefined ? { email: dto.email.trim() } : {}),
      ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
      ...(dto.location !== undefined ? { location: dto.location.trim() } : {}),
      ...(dto.isAvailable !== undefined ? { isAvailable: dto.isAvailable } : {}),
      ...(dto.availabilityText !== undefined
        ? { availabilityText: dto.availabilityText.trim() }
        : {}),
      ...(dto.cvUrl !== undefined ? { cvUrl: dto.cvUrl?.trim() || null } : {}),
      ...(dto.cvFilename !== undefined ? { cvFilename: dto.cvFilename?.trim() || null } : {}),
      ...(dto.githubUrl !== undefined ? { githubUrl: dto.githubUrl?.trim() || null } : {}),
      ...(dto.linkedinUrl !== undefined ? { linkedinUrl: dto.linkedinUrl?.trim() || null } : {}),
      ...(dto.twitterUrl !== undefined ? { twitterUrl: dto.twitterUrl?.trim() || null } : {}),
      ...(dto.websiteUrl !== undefined ? { websiteUrl: dto.websiteUrl?.trim() || null } : {}),
      ...(dto.heroStats !== undefined ? { heroStats: dto.heroStats } : {}),
      ...(dto.services !== undefined ? { services: dto.services } : {}),
      ...(dto.processSteps !== undefined ? { processSteps: dto.processSteps } : {}),
      ...(dto.testimonials !== undefined ? { testimonials: dto.testimonials } : {}),
      ...(dto.clients !== undefined ? { clients: dto.clients } : {}),
      ...(dto.highlights !== undefined ? { highlights: dto.highlights } : {}),
    });

    const saved = await this.repo.save(profile);
    await this.activityLogs.log({
      user: actor,
      action: 'UPDATE',
      entityType: 'PROFILE',
      entityId: saved.id,
      description: 'Mise à jour du profil personnel',
    });
    return saved;
  }

  async uploadCv(file: Express.Multer.File, actor?: AuthenticatedUser): Promise<Profile> {
    const media = await this.mediaService.upload(file, MediaFolder.CV, 'CV Rindra Léon', actor);
    const profile = await this.getProfile();
    profile.cvUrl = media.url;
    profile.cvFilename = media.originalName;
    profile.cvUpdatedAt = new Date();
    const saved = await this.repo.save(profile);

    await this.activityLogs.log({
      user: actor,
      action: 'CV_UPLOAD',
      entityType: 'PROFILE',
      entityId: saved.id,
      description: `Mise à jour du CV (${media.originalName})`,
    });
    return saved;
  }

  async deleteCv(actor?: AuthenticatedUser): Promise<Profile> {
    const profile = await this.getProfile();
    if (!profile.cvUrl) {
      throw new NotFoundException('Aucun CV actif à supprimer.');
    }
    profile.cvUrl = null;
    profile.cvFilename = null;
    profile.cvUpdatedAt = null;
    const saved = await this.repo.save(profile);

    await this.activityLogs.log({
      user: actor,
      action: 'CV_DELETE',
      entityType: 'PROFILE',
      entityId: saved.id,
      description: 'Suppression du CV actif',
    });
    return saved;
  }
}
