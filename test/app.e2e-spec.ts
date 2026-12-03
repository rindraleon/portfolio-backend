import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import type { Server } from 'http';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { API_PREFIX } from '../src/common/constants/api.constants';
import { ContentStatus } from '../src/common/enums/domain.enums';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';

describe('Portfolio API (E2E)', () => {
  let app: INestApplication;
  let httpServer: Server;
  let accessToken = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix(API_PREFIX);
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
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
    await app.init();
    httpServer = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health retourne un statut ok avec PostgreSQL up', async () => {
    const res = await request(httpServer).get('/api/v1/health').expect(200);
    const body = res.body as { data: { status: string; services: { database: string } } };
    expect(body.data.status).toBe('ok');
    expect(body.data.services.database).toBe('up');
  });

  it('bloque les routes protégées sans jeton JWT (401)', async () => {
    await request(httpServer).get('/api/v1/dashboard/overview').expect(401);
  });

  it('authentifie l’administrateur et rafraîchit la session', async () => {
    const loginRes = await request(httpServer)
      .post('/api/v1/auth/login')
      .send({
        email: process.env.SEED_ADMIN_EMAIL || 'admin@rindraleon.dev',
        password: process.env.SEED_ADMIN_PASSWORD || 'AdminPortfolio!2026',
      })
      .expect(200);

    const loginBody = loginRes.body as {
      data: { accessToken: string; user: { email: string; role: string } };
    };
    expect(loginBody.data.accessToken).toBeTruthy();
    expect(loginBody.data.user.role).toBe('ADMIN');
    accessToken = loginBody.data.accessToken;

    const cookies = loginRes.headers['set-cookie'];
    expect(cookies).toBeDefined();

    const refreshRes = await request(httpServer)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies)
      .expect(200);

    const refreshBody = refreshRes.body as { data: { accessToken: string } };
    expect(refreshBody.data.accessToken).toBeTruthy();
    accessToken = refreshBody.data.accessToken;
  });

  it('exécute le cycle CRUD + workflow DRAFT → PUBLISHED → DELETE sur un projet', async () => {
    const slug = `projet-test-e2e-${Date.now()}`;
    const createRes = await request(httpServer)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        title: 'Projet Test E2E',
        slug,
        shortDescription: 'Projet créé durant les tests E2E automatisés',
        role: 'Développeur Full-stack',
        year: '2026',
        status: ContentStatus.DRAFT,
        features: ['CRUD complet', 'Workflow publication'],
      })
      .expect(201);

    const created = (createRes.body as { data: { id: string; status: string } }).data;
    expect(created.status).toBe(ContentStatus.DRAFT);

    // Un brouillon ne doit pas être accessible publiquement
    await request(httpServer).get(`/api/v1/projects/${slug}`).expect(404);

    // Publication du projet
    await request(httpServer)
      .patch(`/api/v1/projects/${created.id}/status`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ status: ContentStatus.PUBLISHED })
      .expect(200);

    // Maintenant accessible publiquement
    const publicRes = await request(httpServer).get(`/api/v1/projects/${slug}`).expect(200);
    expect((publicRes.body as { data: { slug: string } }).data.slug).toBe(slug);

    // Suppression propre
    await request(httpServer)
      .delete(`/api/v1/projects/${created.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
  });

  it('téléverse une image PNG, la convertit en WebP, puis la supprime', async () => {
    const pngBuffer = await sharp({
      create: { width: 120, height: 80, channels: 3, background: { r: 34, g: 197, b: 94 } },
    })
      .png()
      .toBuffer();

    const uploadRes = await request(httpServer)
      .post('/api/v1/media/upload')
      .set('Authorization', `Bearer ${accessToken}`)
      .field('folder', 'projects')
      .field('altText', 'Image de test E2E')
      .attach('file', pngBuffer, { filename: 'sample.png', contentType: 'image/png' })
      .expect(201);

    const media = (uploadRes.body as { data: { id: string; mimeType: string; key: string } }).data;
    expect(media.mimeType).toBe('image/webp');

    await request(httpServer).get(`/api/v1/media/files/${media.key}`).expect(200);

    await request(httpServer)
      .delete(`/api/v1/media/${media.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
  });

  it('soumet un message de contact, bloque le honeypot, puis nettoie le message en admin', async () => {
    await request(httpServer)
      .post('/api/v1/contact')
      .send({
        name: 'Spam Bot',
        email: 'bot@example.com',
        subject: 'Spam',
        message: 'Contenu automatique indésirable',
        website: 'http://spam.invalid',
      })
      .expect(400);

    const submitRes = await request(httpServer)
      .post('/api/v1/contact')
      .send({
        name: 'Client E2E',
        email: 'client.e2e@example.com',
        subject: 'Demande de devis',
        message: 'Bonjour Rindra, nous souhaitons collaborer sur un projet web.',
      })
      .expect(201);

    const submitted = (submitRes.body as { data: { id: string; received: boolean } }).data;
    expect(submitted.received).toBe(true);

    await request(httpServer)
      .patch(`/api/v1/contact/${submitted.id}/status`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ status: 'READ' })
      .expect(200);

    await request(httpServer)
      .delete(`/api/v1/contact/${submitted.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
  });

  it('retourne les indicateurs du dashboard et le journal d’activité', async () => {
    const dashRes = await request(httpServer)
      .get('/api/v1/dashboard/overview')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const dash = (dashRes.body as { data: { stats: { projects: { total: number } } } }).data;
    expect(dash.stats.projects.total).toBeGreaterThanOrEqual(1);

    const logsRes = await request(httpServer)
      .get('/api/v1/activity-logs')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(Array.isArray((logsRes.body as { data: unknown[] }).data)).toBe(true);
  });
});
