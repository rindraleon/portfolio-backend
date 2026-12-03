import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('site_settings')
export class SiteSetting {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'site_name', length: 140, default: 'Rindra Léon — Portfolio' })
  siteName: string;

  @Column({ name: 'site_tagline', length: 220, default: 'Développeur Frontend & Full-stack' })
  siteTagline: string;

  @Column({ name: 'site_url', length: 255, default: 'https://rindra-leon.vercel.app' })
  siteUrl: string;

  @Column({ name: 'accent_color', length: 30, default: '#22c55e' })
  accentColor: string;

  @Column({ name: 'maintenance_mode', default: false })
  maintenanceMode: boolean;

  @Column({ name: 'show_testimonials', default: true })
  showTestimonials: boolean;

  @Column({ name: 'show_process', default: true })
  showProcess: boolean;

  @Column({ name: 'show_services', default: true })
  showServices: boolean;

  @Column({ name: 'show_availability', default: true })
  showAvailability: boolean;

  @Column({
    name: 'seo_title',
    length: 180,
    default: 'Rindra Léon — Développeur Frontend & Full-stack | Portfolio',
  })
  seoTitle: string;

  @Column({
    name: 'seo_description',
    type: 'text',
    default:
      'Portfolio de Rindra Léon, développeur frontend et full-stack basé à Madagascar. Applications web et mobiles modernes en TypeScript, React, Next.js, Angular, NestJS et Flutter.',
  })
  seoDescription: string;

  @Column({ name: 'seo_keywords', type: 'jsonb', default: () => "'[]'" })
  seoKeywords: string[];

  @Column({ name: 'og_image_url', type: 'text', nullable: true })
  ogImageUrl: string | null;

  @Column({ name: 'canonical_url', type: 'text', nullable: true })
  canonicalUrl: string | null;

  @Column({ name: 'robots_index', default: true })
  robotsIndex: boolean;

  @Column({ name: 'robots_follow', default: true })
  robotsFollow: boolean;

  @Column({ name: 'twitter_handle', type: 'varchar', length: 80, nullable: true })
  twitterHandle: string | null;

  @Column({ name: 'analytics_id', type: 'varchar', length: 80, nullable: true })
  analyticsId: string | null;

  @Column({ name: 'footer_text', type: 'text', nullable: true })
  footerText: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
