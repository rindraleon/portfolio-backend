import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DATABASE_MIGRATIONS } from './migrations';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const databaseUrl = configService.get<string>('DATABASE_URL');
        const sslEnabled =
          configService.get<string>('POSTGRES_SSL', 'false') === 'true' || Boolean(databaseUrl);
        const ssl = sslEnabled ? { rejectUnauthorized: false } : false;

        return {
          type: 'postgres' as const,
          ...(databaseUrl
            ? { url: databaseUrl }
            : {
                host: configService.get<string>('POSTGRES_HOST', 'localhost'),
                port: Number(configService.get<string>('POSTGRES_PORT', '5432')),
                username: configService.get<string>('POSTGRES_USER', 'portfolio_user'),
                password: configService.get<string>('POSTGRES_PASSWORD', 'portfolio_secret_dev'),
                database: configService.get<string>('POSTGRES_DB', 'portfolio_db'),
              }),
          ssl,
          autoLoadEntities: true,
          migrations: DATABASE_MIGRATIONS,
          synchronize: false,
          migrationsRun: configService.get<string>('POSTGRES_MIGRATIONS_RUN', 'true') === 'true',
          logging:
            configService.get<string>('NODE_ENV') === 'development' ? ['error', 'warn'] : ['error'],
        };
      },
    }),
  ],
})
export class DatabaseModule {}
