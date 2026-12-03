import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { Category } from '../categories/entities/category.entity';
import { ContactMessageStatus, ContentStatus } from '../common/enums/domain.enums';
import { ContactMessage } from '../contact/entities/contact-message.entity';
import { Education } from '../education/entities/education.entity';
import { Experience } from '../experiences/entities/experience.entity';
import { MediaFile } from '../media/entities/media-file.entity';
import { Project } from '../projects/entities/project.entity';
import { Skill } from '../skills/entities/skill.entity';
import { Technology } from '../technologies/entities/technology.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Project) private readonly projectRepo: Repository<Project>,
    @InjectRepository(Category) private readonly categoryRepo: Repository<Category>,
    @InjectRepository(Technology) private readonly technologyRepo: Repository<Technology>,
    @InjectRepository(Skill) private readonly skillRepo: Repository<Skill>,
    @InjectRepository(Experience) private readonly experienceRepo: Repository<Experience>,
    @InjectRepository(Education) private readonly educationRepo: Repository<Education>,
    @InjectRepository(ContactMessage) private readonly contactRepo: Repository<ContactMessage>,
    @InjectRepository(MediaFile) private readonly mediaRepo: Repository<MediaFile>,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  async getOverview() {
    const [
      totalProjects,
      publishedProjects,
      draftProjects,
      featuredProjects,
      totalCategories,
      totalTechnologies,
      totalSkills,
      totalExperiences,
      totalEducation,
      totalMessages,
      unreadMessages,
      totalMedia,
      recentMessages,
      recentProjects,
      recentActivities,
      viewsRow,
    ] = await Promise.all([
      this.projectRepo.count(),
      this.projectRepo.count({ where: { status: ContentStatus.PUBLISHED } }),
      this.projectRepo.count({ where: { status: ContentStatus.DRAFT } }),
      this.projectRepo.count({ where: { featured: true } }),
      this.categoryRepo.count(),
      this.technologyRepo.count(),
      this.skillRepo.count(),
      this.experienceRepo.count(),
      this.educationRepo.count(),
      this.contactRepo.count(),
      this.contactRepo.count({ where: { status: ContactMessageStatus.NEW } }),
      this.mediaRepo.count(),
      this.contactRepo.find({ order: { createdAt: 'DESC' }, take: 5 }),
      this.projectRepo.find({ order: { updatedAt: 'DESC' }, take: 5 }),
      this.activityLogs.findRecent(8),
      this.projectRepo
        .createQueryBuilder('p')
        .select('COALESCE(SUM(p.viewsCount), 0)', 'totalViews')
        .getRawOne<{ totalViews: string }>(),
    ]);

    return {
      stats: {
        projects: {
          total: totalProjects,
          published: publishedProjects,
          draft: draftProjects,
          featured: featuredProjects,
          totalViews: Number(viewsRow?.totalViews ?? 0),
        },
        messages: {
          total: totalMessages,
          unread: unreadMessages,
        },
        catalog: {
          categories: totalCategories,
          technologies: totalTechnologies,
          skills: totalSkills,
          experiences: totalExperiences,
          education: totalEducation,
          media: totalMedia,
        },
      },
      recentMessages,
      recentProjects,
      recentActivities,
    };
  }
}
