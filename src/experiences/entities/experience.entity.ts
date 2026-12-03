import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ContentStatus } from '../../common/enums/domain.enums';

@Entity('experiences')
export class Experience {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 160 })
  role: string;

  @Column({ length: 160 })
  company: string;

  @Column({ name: 'company_url', type: 'text', nullable: true })
  companyUrl: string | null;

  @Column({ length: 140, default: 'Madagascar' })
  location: string;

  @Column({ name: 'employment_type', length: 80, default: 'Temps plein' })
  employmentType: string;

  @Column({ name: 'start_date', length: 30 })
  startDate: string;

  @Column({ name: 'end_date', type: 'varchar', length: 30, nullable: true })
  endDate: string | null;

  @Column({ name: 'is_current', default: false })
  isCurrent: boolean;

  @Column({ type: 'text' })
  summary: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  highlights: string[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  technologies: string[];

  @Column({ type: 'enum', enum: ContentStatus, default: ContentStatus.PUBLISHED })
  status: ContentStatus;

  @Column({ name: 'display_order', type: 'int', default: 0 })
  displayOrder: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
