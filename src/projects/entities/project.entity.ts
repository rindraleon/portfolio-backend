import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Category } from '../../categories/entities/category.entity';
import { ContentStatus } from '../../common/enums/domain.enums';
import { Technology } from '../../technologies/entities/technology.entity';

export interface ProjectGalleryImage {
  url: string;
  caption?: string;
  alt?: string;
}

@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 180 })
  title: string;

  @Column({ unique: true, length: 200 })
  slug: string;

  @Column({ name: 'short_description', type: 'text' })
  shortDescription: string;

  @Column({ length: 120 })
  role: string;

  @Column({ length: 20 })
  year: string;

  @Column({ type: 'varchar', length: 140, nullable: true })
  client: string | null;

  @Column({ type: 'enum', enum: ContentStatus, default: ContentStatus.DRAFT })
  status: ContentStatus;

  @Column({ default: false })
  featured: boolean;

  @Column({ name: 'display_order', type: 'int', default: 0 })
  displayOrder: number;

  @Column({ type: 'text', nullable: true })
  context: string | null;

  @Column({ type: 'text', nullable: true })
  problem: string | null;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  objectives: string[];

  @Column({ type: 'text', nullable: true })
  architecture: string | null;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  features: string[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  results: string[];

  @Column({ name: 'cover_image_url', type: 'text', nullable: true })
  coverImageUrl: string | null;

  @Column({ name: 'gallery_images', type: 'jsonb', default: () => "'[]'" })
  galleryImages: ProjectGalleryImage[];

  @Column({ name: 'github_url', type: 'text', nullable: true })
  githubUrl: string | null;

  @Column({ name: 'demo_url', type: 'text', nullable: true })
  demoUrl: string | null;

  @Column({ name: 'docs_url', type: 'text', nullable: true })
  docsUrl: string | null;

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId: string | null;

  @ManyToOne(() => Category, (category) => category.projects, {
    nullable: true,
    onDelete: 'SET NULL',
    eager: true,
  })
  @JoinColumn({ name: 'category_id' })
  category: Category | null;

  @ManyToMany(() => Technology, { eager: true })
  @JoinTable({
    name: 'project_technologies',
    joinColumn: { name: 'project_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'technology_id', referencedColumnName: 'id' },
  })
  technologies: Technology[];

  @Column({ name: 'views_count', type: 'int', default: 0 })
  viewsCount: number;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
