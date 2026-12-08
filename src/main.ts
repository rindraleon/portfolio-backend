import { Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import {
  API_BEARER_AUTH_NAME,
  API_PREFIX,
  API_SIGNATURE,
  API_TITLE,
  API_VERSION,
} from './common/constants/api.constants';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const httpServer = app.getHttpAdapter().getInstance() as {
    disable?: (setting: string) => void;
  };
  httpServer.disable?.('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cookieParser());

  app.setGlobalPrefix(API_PREFIX);
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  const corsOrigins = (configService.get<string>('CORS_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const allowed = new Set([
        'http://localhost:3000',
        'http://localhost:5173',
        'http://localhost:4173',
        ...corsOrigins,
      ]);
      try {
        if (
          allowed.has(origin) ||
          /\.e2b\.app$/.test(new URL(origin).hostname) ||
          /\.vercel\.app$/.test(new URL(origin).hostname)
        ) {
          callback(null, true);
          return;
        }
      } catch {
        callback(new Error(`Origine CORS invalide : ${origin}`), false);
        return;
      }
      callback(new Error(`Origine CORS non autorisée : ${origin}`), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Origin', 'X-Requested-With'],
    exposedHeaders: ['X-Api-Signature', 'X-Api-Version'],
  });

  const appUrl = configService.get<string>('APP_URL', 'http://localhost:4000');
  const swaggerConfig = new DocumentBuilder()
    .setTitle(API_TITLE)
    .setDescription(
      'API REST versionnée (v1) du portfolio professionnel Full-Stack de Rindra Léon. Gère le contenu public, le CMS Back-office, les médias WebP/PDF et les notifications SMTP.',
    )
    .setVersion(API_VERSION)
    .addServer(appUrl, 'Serveur courant')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        in: 'header',
        description: 'Jeton d’accès JWT obtenu via POST /api/v1/auth/login',
      },
      API_BEARER_AUTH_NAME,
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  (document.info as unknown as Record<string, unknown>)['x-api-signature'] = API_SIGNATURE;

  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: `${API_TITLE} — Swagger`,
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      filter: true,
    },
  });

  const port = Number(configService.get<string>('APP_PORT', '4000'));
  await app.listen(port, '0.0.0.0');
  logger.log(`API démarrée sur http://0.0.0.0:${port}/api/v1`);
  logger.log(`Swagger disponible sur http://0.0.0.0:${port}/api/docs`);
}

void bootstrap();
