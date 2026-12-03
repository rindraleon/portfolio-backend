import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from '../categories/entities/category.entity';
import { ContactMessage } from '../contact/entities/contact-message.entity';
import { Education } from '../education/entities/education.entity';
import { Experience } from '../experiences/entities/experience.entity';
import { MediaFile } from '../media/entities/media-file.entity';
import { Project } from '../projects/entities/project.entity';
import { Skill } from '../skills/entities/skill.entity';
import { Technology } from '../technologies/entities/technology.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Project,
      Category,
      Technology,
      Skill,
      Experience,
      Education,
      ContactMessage,
      MediaFile,
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
