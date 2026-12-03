import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ContentStatus, EducationType } from '../../common/enums/domain.enums';

@Entity('education')
export class Education {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 180 })
  title: string;

  @Column({ length: 180 })
  institution: string;

  @Column({ type: 'varchar', length: 140, nullable: true })
  location: string | null;

  @Column({ type: 'enum', enum: EducationType, default: EducationType.EDUCATION })
  type: EducationType;

  @Column({ name: 'start_date', length: 30 })
  startDate: string;

  @Column({ name: 'end_date', type: 'varchar', length: 30, nullable: true })
  endDate: string | null;

  @Column({ name: 'is_current', default: false })
  isCurrent: boolean;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'credential_id', type: 'varchar', length: 120, nullable: true })
  credentialId: string | null;

  @Column({ name: 'credential_url', type: 'text', nullable: true })
  credentialUrl: string | null;

  @Column({ type: 'enum', enum: ContentStatus, default: ContentStatus.PUBLISHED })
  status: ContentStatus;

  @Column({ name: 'display_order', type: 'int', default: 0 })
  displayOrder: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
