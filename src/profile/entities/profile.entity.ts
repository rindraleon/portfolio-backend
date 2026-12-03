import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export interface HeroStatItem {
  value: string;
  label: string;
}

export interface ServiceItem {
  num: string;
  name: string;
  description: string;
}

export interface ProcessStepItem {
  num: string;
  title: string;
  description: string;
}

export interface TestimonialItem {
  quote: string;
  author: string;
  role: string;
  avatarUrl?: string;
}

export interface HighlightItem {
  title: string;
  category: string;
}

@Entity('profiles')
export class Profile {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'full_name', length: 140 })
  fullName: string;

  @Column({ length: 180 })
  headline: string;

  @Column({ name: 'hero_tagline', type: 'text' })
  heroTagline: string;

  @Column({ type: 'text' })
  bio: string;

  @Column({ name: 'secondary_bio', type: 'text', nullable: true })
  secondaryBio: string | null;

  @Column({ name: 'avatar_url', type: 'text', nullable: true })
  avatarUrl: string | null;

  @Column({ name: 'hero_background_url', type: 'text', nullable: true })
  heroBackgroundUrl: string | null;

  @Column({ length: 180 })
  email: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  phone: string | null;

  @Column({ length: 140, default: 'Madagascar' })
  location: string;

  @Column({ name: 'is_available', default: true })
  isAvailable: boolean;

  @Column({
    name: 'availability_text',
    length: 120,
    default: 'Disponible pour de nouveaux projets',
  })
  availabilityText: string;

  @Column({ name: 'cv_url', type: 'text', nullable: true })
  cvUrl: string | null;

  @Column({ name: 'cv_filename', type: 'varchar', length: 220, nullable: true })
  cvFilename: string | null;

  @Column({ name: 'cv_updated_at', type: 'timestamptz', nullable: true })
  cvUpdatedAt: Date | null;

  @Column({ name: 'github_url', type: 'text', nullable: true })
  githubUrl: string | null;

  @Column({ name: 'linkedin_url', type: 'text', nullable: true })
  linkedinUrl: string | null;

  @Column({ name: 'twitter_url', type: 'text', nullable: true })
  twitterUrl: string | null;

  @Column({ name: 'website_url', type: 'text', nullable: true })
  websiteUrl: string | null;

  @Column({ name: 'hero_stats', type: 'jsonb', default: () => "'[]'" })
  heroStats: HeroStatItem[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  services: ServiceItem[];

  @Column({ name: 'process_steps', type: 'jsonb', default: () => "'[]'" })
  processSteps: ProcessStepItem[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  testimonials: TestimonialItem[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  clients: string[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  highlights: HighlightItem[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
