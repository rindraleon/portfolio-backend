import { ActivityLog } from '../activity-logs/entities/activity-log.entity';
import { Category } from '../categories/entities/category.entity';
import { ContactMessage } from '../contact/entities/contact-message.entity';
import { Education } from '../education/entities/education.entity';
import { Experience } from '../experiences/entities/experience.entity';
import { MediaFile } from '../media/entities/media-file.entity';
import { Profile } from '../profile/entities/profile.entity';
import { Project } from '../projects/entities/project.entity';
import { SiteSetting } from '../settings/entities/site-setting.entity';
import { Skill } from '../skills/entities/skill.entity';
import { Technology } from '../technologies/entities/technology.entity';
import { User } from '../users/entities/user.entity';

export const DATABASE_ENTITIES = [
  ActivityLog,
  Category,
  ContactMessage,
  Education,
  Experience,
  MediaFile,
  Profile,
  Project,
  SiteSetting,
  Skill,
  Technology,
  User,
];
