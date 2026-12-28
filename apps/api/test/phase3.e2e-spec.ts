import { randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { PrismaService } from '../src/database/prisma.service';
import request from 'supertest';
import { createTestApp } from './phase2-app.util';

jest.setTimeout(180_000);

interface ApiRecord {
  id: string;
}

const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@heritage.test';
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMeStrongPassword123!';

describe('phase 3 movies, media, banners, cms, and promotions', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let adminAgent: ReturnType<typeof request.agent>;
  const genreIds: string[] = [];
  const movieIds: string[] = [];
  const bannerIds: string[] = [];
  const pageIds: string[] = [];
  const promotionIds: string[] = [];
  const suffix = randomUUID().replace(/-/g, '').slice(0, 10);

  beforeAll(async () => {
    const testApp = await createTestApp();
    app = testApp.app;
    prisma = testApp.prisma;
    adminAgent = request.agent(app.getHttpServer());
    const login = await adminAgent.post('/api/v1/auth/login').send({ email: adminEmail, password: adminPassword });
    expect(login.status).toBe(201);
  });

  afterAll(async () => {
    if (prisma) {
      if (promotionIds.length) {
        await prisma.promotion.deleteMany({ where: { id: { in: promotionIds } } });
      }
      if (movieIds.length) {
        await prisma.movie.deleteMany({ where: { id: { in: movieIds } } });
      }
      if (genreIds.length) {
        await prisma.genre.deleteMany({ where: { id: { in: genreIds } } });
      }
      if (bannerIds.length) {
        await prisma.banner.deleteMany({ where: { id: { in: bannerIds } } });
      }
      if (pageIds.length) {
        await prisma.cmsPage.deleteMany({ where: { id: { in: pageIds } } });
      }
    }
    if (app) {
      await app.close();
    }
  });

  it('signs Cloudinary uploads without exposing the api secret', async () => {
    const response = await adminAgent.post('/api/v1/media/sign').send({ folder: 'movies', resourceType: 'image' });

    expect(response.status).toBe(200);
    expect(response.body.data.cloudName).toBe(process.env.CLOUDINARY_CLOUD_NAME);
    expect(response.body.data.apiKey).toBe(process.env.CLOUDINARY_API_KEY);
    expect(response.body.data.folder).toBe('heritage-cinema/movies');
    expect(response.body.data.signature).toMatch(/^[a-f0-9]{40}$/);
    expect(response.body.data).not.toHaveProperty('apiSecret');
  });

  it('keeps draft movies hidden and publishes movies with genres', async () => {
    const genre = await adminAgent.post('/api/v1/genres').send({ name: `Drama ${suffix}`, slug: `drama-${suffix}` });
    expect(genre.status).toBe(201);
    genreIds.push((genre.body.data as ApiRecord).id);

    const slug = `phase3-movie-${suffix}`;
    const created = await adminAgent.post('/api/v1/movies').send({
      title: `Phase 3 Movie ${suffix}`,
      slug,
      synopsis: 'A verification movie.',
      durationMinutes: 110,
      genreIds: genreIds,
      status: 'DRAFT',
    });
    expect(created.status).toBe(201);
    const movieId = (created.body.data as ApiRecord).id;
    movieIds.push(movieId);

    const beforePublish = await request(app.getHttpServer()).get('/api/v1/public/movies');
    expect(beforePublish.status).toBe(200);
    expect(beforePublish.body.data.map((movie: ApiRecord) => movie.id)).not.toContain(movieId);

    const published = await adminAgent
      .patch(`/api/v1/movies/${movieId}/status`)
      .send({ status: 'NOW_SHOWING' });
    expect(published.status).toBe(200);

    const afterPublish = await request(app.getHttpServer()).get('/api/v1/public/movies');
    expect(afterPublish.status).toBe(200);
    expect(afterPublish.body.data.map((movie: ApiRecord) => movie.id)).toContain(movieId);

    const detail = await request(app.getHttpServer()).get(`/api/v1/public/movies/${slug}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.genres[0].genre.name).toBe(`Drama ${suffix}`);
  });

  it('returns only active banners inside their date window', async () => {
    const startsAt = new Date(Date.now() - 60_000).toISOString();
    const endsAt = new Date(Date.now() + 86_400_000).toISOString();
    const created = await adminAgent.post('/api/v1/banners').send({
      title: `Phase 3 Banner ${suffix}`,
      desktopImageUrl: 'https://res.cloudinary.com/demo/image/upload/desktop.jpg',
      mobileImageUrl: 'https://res.cloudinary.com/demo/image/upload/mobile.jpg',
      startsAt,
      endsAt,
      isActive: true,
      sortOrder: 1,
    });
    expect(created.status).toBe(201);
    const bannerId = (created.body.data as ApiRecord).id;
    bannerIds.push(bannerId);

    const publicBanners = await request(app.getHttpServer()).get('/api/v1/public/banners');
    expect(publicBanners.status).toBe(200);
    expect(publicBanners.body.data.map((banner: ApiRecord) => banner.id)).toContain(bannerId);

    const invalidWindow = await adminAgent.post('/api/v1/banners').send({
      title: `Invalid Banner ${suffix}`,
      desktopImageUrl: 'https://res.cloudinary.com/demo/image/upload/desktop.jpg',
      startsAt: endsAt,
      endsAt: startsAt,
      isActive: true,
    });
    expect(invalidWindow.status).toBe(400);
    expect(invalidWindow.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('hides draft cms pages and renders published pages publicly', async () => {
    const slug = `phase3-page-${suffix}`;
    const created = await adminAgent.post('/api/v1/cms/pages').send({
      slug,
      title: `Phase 3 Page ${suffix}`,
      body: [{ type: 'paragraph', text: 'Published content.' }],
      seoTitle: `Phase 3 ${suffix}`,
    });
    expect(created.status).toBe(201);
    const pageId = (created.body.data as ApiRecord).id;
    pageIds.push(pageId);

    const hidden = await request(app.getHttpServer()).get(`/api/v1/public/pages/${slug}`);
    expect(hidden.status).toBe(404);
    expect(hidden.body.error.code).toBe('CMS_PAGE_NOT_FOUND');
    const publicListBefore = await request(app.getHttpServer()).get('/api/v1/public/pages');
    expect(publicListBefore.status).toBe(200);
    expect(publicListBefore.body.data.map((page: { slug: string }) => page.slug)).not.toContain(slug);

    const published = await adminAgent
      .patch(`/api/v1/cms/pages/${pageId}/status`)
      .send({ status: 'PUBLISHED' });
    expect(published.status).toBe(200);
    expect(published.body.data.publishedAt).toBeTruthy();

    const visible = await request(app.getHttpServer()).get(`/api/v1/public/pages/${slug}`);
    expect(visible.status).toBe(200);
    expect(visible.body.data.body[0].text).toBe('Published content.');
    const publicListAfter = await request(app.getHttpServer()).get('/api/v1/public/pages');
    expect(publicListAfter.status).toBe(200);
    expect(publicListAfter.body.data.map((page: { slug: string }) => page.slug)).toContain(slug);
  });

  it('validates promotion eligibility, restrictions, limits, and discounts server-side', async () => {
    const startsAt = new Date(Date.now() - 60_000).toISOString();
    const endsAt = new Date(Date.now() + 86_400_000).toISOString();
    const created = await adminAgent.post('/api/v1/promotions').send({
      code: `P3${suffix.toUpperCase()}`,
      name: `Phase 3 Promo ${suffix}`,
      type: 'PERCENTAGE',
      value: 1000,
      currency: 'NGN',
      startsAt,
      endsAt,
      usageLimit: 2,
      minimumAmountMinor: 10_000,
      customerEligibility: 'ALL',
      status: 'ACTIVE',
    });
    expect(created.status).toBe(201);
    promotionIds.push((created.body.data as ApiRecord).id);

    const valid = await request(app.getHttpServer()).post('/api/v1/public/promotions/validate').send({
      code: `P3${suffix.toUpperCase()}`,
      amountMinor: 50_000,
      currency: 'NGN',
      customerType: 'REGISTERED',
    });
    expect(valid.status).toBe(200);
    expect(valid.body.data.valid).toBe(true);
    expect(valid.body.data.discountMinor).toBe(5_000);
    expect(valid.body.data.totalMinor).toBe(45_000);

    const belowMinimum = await request(app.getHttpServer()).post('/api/v1/public/promotions/validate').send({
      code: `P3${suffix.toUpperCase()}`,
      amountMinor: 5_000,
      currency: 'NGN',
    });
    expect(belowMinimum.status).toBe(200);
    expect(belowMinimum.body.data.valid).toBe(false);
    expect(belowMinimum.body.data.reason).toBe('PROMOTION_MINIMUM_NOT_MET');

    const invalidWindow = await adminAgent.post('/api/v1/promotions').send({
      code: `BAD${suffix.toUpperCase()}`,
      name: `Invalid Promo ${suffix}`,
      type: 'FIXED',
      value: 1000,
      startsAt: endsAt,
      endsAt: startsAt,
    });
    expect(invalidWindow.status).toBe(400);
    expect(invalidWindow.body.error.code).toBe('VALIDATION_ERROR');
  });
});
