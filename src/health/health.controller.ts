import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { Public } from '../common/decorators/common.decorators';
import { StorageService } from '../common/storage/storage.service';
import { MailService } from '../mail/mail.service';

@ApiTags('Health')
@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(
    private readonly dataSource: DataSource,
    private readonly storageService: StorageService,
    private readonly mailService: MailService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Vérifier l’état de santé de l’API, PostgreSQL et du stockage' })
  async check() {
    let database: 'up' | 'down' = 'down';
    try {
      await this.dataSource.query('SELECT 1');
      database = 'up';
    } catch {
      database = 'down';
    }

    const storage = await this.storageService.checkHealth();

    return {
      status: database === 'up' ? 'ok' : 'degraded',
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      services: {
        database,
        storage,
        smtpConfigured: this.mailService.isConfigured(),
      },
    };
  }
}
