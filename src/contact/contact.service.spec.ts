import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { ContactMessageStatus, EmailDeliveryStatus } from '../common/enums/domain.enums';
import { MailService } from '../mail/mail.service';
import { ContactService } from './contact.service';
import { ContactMessage } from './entities/contact-message.entity';

describe('ContactService', () => {
  let service: ContactService;
  let repo: { create: jest.Mock; save: jest.Mock };
  let mailService: jest.Mocked<Partial<MailService>>;
  let activityLogs: jest.Mocked<Partial<ActivityLogsService>>;

  beforeEach(() => {
    repo = {
      create: jest.fn(
        (data: Partial<ContactMessage>) => ({ id: 'msg-1', ...data }) as ContactMessage,
      ),
      save: jest.fn((entity: ContactMessage) => Promise.resolve(entity)),
    };
    mailService = {
      buildAdminNotification: jest.fn().mockReturnValue({
        to: 'rindra.leon@gmail.com',
        subject: 'Test',
        html: '<p>Test</p>',
        text: 'Test',
      }),
      buildVisitorConfirmation: jest.fn().mockReturnValue({
        to: 'client@example.com',
        subject: 'Confirm',
        html: '<p>Confirm</p>',
        text: 'Confirm',
      }),
      sendWithRetry: jest.fn().mockResolvedValue({ success: true, attempts: 1 }),
    };
    activityLogs = {
      log: jest.fn().mockResolvedValue(undefined),
    };

    service = new ContactService(
      repo as unknown as Repository<ContactMessage>,
      mailService as unknown as MailService,
      activityLogs as unknown as ActivityLogsService,
    );
  });

  it('rejette les soumissions contenant le champ honeypot anti-spam', async () => {
    await expect(
      service.submit(
        {
          name: 'Bot',
          email: 'bot@spam.test',
          subject: 'Spam',
          message: 'Message de spam automatique',
          website: 'https://spam.example',
        },
        {},
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('enregistre le message et envoie les notifications admin et visiteur', async () => {
    const result = await service.submit(
      {
        name: 'Jean Rakoto',
        email: 'jean@example.com',
        subject: 'Nouveau projet web',
        message: 'Bonjour Rindra, nous souhaitons développer une plateforme.',
      },
      { ipAddress: '127.0.0.1' },
    );

    expect(result.received).toBe(true);
    expect(result.emailNotificationStatus).toBe(EmailDeliveryStatus.SENT);
    expect(mailService.sendWithRetry).toHaveBeenCalledTimes(2);
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ status: ContactMessageStatus.NEW }),
    );
  });
});
