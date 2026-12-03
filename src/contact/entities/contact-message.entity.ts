import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ContactMessageStatus, EmailDeliveryStatus } from '../../common/enums/domain.enums';

@Entity('contact_messages')
export class ContactMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 140 })
  name: string;

  @Column({ length: 180 })
  email: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  company: string | null;

  @Column({ length: 200 })
  subject: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'enum', enum: ContactMessageStatus, default: ContactMessageStatus.NEW })
  status: ContactMessageStatus;

  @Column({
    name: 'admin_notification_status',
    type: 'enum',
    enum: EmailDeliveryStatus,
    default: EmailDeliveryStatus.PENDING,
  })
  adminNotificationStatus: EmailDeliveryStatus;

  @Column({
    name: 'visitor_confirmation_status',
    type: 'enum',
    enum: EmailDeliveryStatus,
    default: EmailDeliveryStatus.PENDING,
  })
  visitorConfirmationStatus: EmailDeliveryStatus;

  @Column({ name: 'email_attempts', type: 'int', default: 0 })
  emailAttempts: number;

  @Column({ name: 'last_email_error', type: 'text', nullable: true })
  lastEmailError: string | null;

  @Column({ name: 'reply_content', type: 'text', nullable: true })
  replyContent: string | null;

  @Column({ name: 'replied_at', type: 'timestamptz', nullable: true })
  repliedAt: Date | null;

  @Column({ name: 'ip_address', type: 'varchar', length: 64, nullable: true })
  ipAddress: string | null;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
