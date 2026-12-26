import { randomUUID } from 'node:crypto';
import cookie from '@fastify/cookie';
import type { FastifyCookieOptions } from '@fastify/cookie';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import type { FastifyPluginAsync } from 'fastify';
import { Test } from '@nestjs/testing';
import type { AuthTokens } from '@cinema/shared-types';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/all-exceptions.filter';
import { ApiResponseInterceptor } from '../src/common/api-response.interceptor';
import { PrismaService } from '../src/database/prisma.service';
import { hashToken } from '../src/auth/token.util';

jest.setTimeout(60_000);

describe('authentication API', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let httpAgent: ReturnType<typeof request.agent>;
  const email = `auth-${randomUUID()}@example.test`;
  const password = 'StrongPassword123!';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.register(cookie as unknown as FastifyPluginAsync<FastifyCookieOptions>, {
      secret: process.env.COOKIE_SECRET,
    });
    app.setGlobalPrefix('api/v1', { exclude: ['health', 'health/ready'] });
    app.useGlobalInterceptors(new ApiResponseInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    prisma = app.get(PrismaService);
    httpAgent = request.agent(app.getHttpServer());
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.emailVerificationToken.deleteMany({ where: { email } });
      await prisma.customer.deleteMany({ where: { email } });
      await prisma.user.deleteMany({ where: { email } });
    }
    if (app) {
      await app.close();
    }
  });

  it('reports readiness with postgres and redis', async () => {
    const response = await request(app.getHttpServer()).get('/health/ready');
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ready');
  });

  it('requires email verification before registration', async () => {
    const unverified = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email,
      password,
      firstName: 'Test',
      lastName: 'Customer',
      verificationCode: '000000',
    });
    expect(unverified.status).toBe(401);
    expect(unverified.body.error.code).toBe('EMAIL_VERIFICATION_REQUIRED');

    const verification = await request(app.getHttpServer())
      .post('/api/v1/auth/email-verification/request')
      .send({ email });
    expect(verification.status).toBe(201);
    expect(verification.body.data.devCode).toMatch(/^\d{6}$/);

    const wrongCode = String((Number(verification.body.data.devCode) + 1) % 1_000_000).padStart(6, '0');
    const wrongToken = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email,
      password,
      firstName: 'Test',
      lastName: 'Customer',
      verificationCode: wrongCode,
    });
    expect(wrongToken.status).toBe(401);
    expect(wrongToken.body.error.code).toBe('EMAIL_VERIFICATION_REQUIRED');

    const response = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email,
      password,
      firstName: 'Test',
      lastName: 'Customer',
      verificationCode: verification.body.data.devCode,
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.email).toBe(email);
    expect(response.body.data.roles).toContain('CUSTOMER');
    const user = await prisma.user.findUniqueOrThrow({ where: { email }, select: { emailVerifiedAt: true } });
    expect(user.emailVerifiedAt).not.toBeNull();
  });

  it('rejects duplicate registration', async () => {
    const code = '123456';
    await prisma.emailVerificationToken.create({
      data: { email, tokenHash: hashToken(`${email}:${code}`), expiresAt: new Date(Date.now() + 60_000) },
    });
    const response = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email,
      password,
      firstName: 'Test',
      lastName: 'Customer',
      verificationCode: code,
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_IN_USE');
  });

  it('logs in and sets http-only cookies', async () => {
    const response = await httpAgent.post('/api/v1/auth/login').send({ email, password });
    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.accessToken).toBeDefined();
    const cookies = response.headers['set-cookie'];
    expect(cookies).toEqual(expect.arrayContaining([expect.stringContaining('hc_access=')]));
    expect(cookies).toEqual(expect.arrayContaining([expect.stringContaining('HttpOnly')]));
  });

  it('returns the authenticated principal', async () => {
    const response = await httpAgent.get('/api/v1/auth/me');
    expect(response.status).toBe(200);
    expect(response.body.data.email).toBe(email);
    expect(response.body.data.permissions).toContain('bookings.create');
  });

  it('rotates the refresh token', async () => {
    const before = await httpAgent.post('/api/v1/auth/refresh');
    expect(before.status).toBe(201);
    const first = before.body.data as AuthTokens;

    const after = await httpAgent.post('/api/v1/auth/refresh');
    expect(after.status).toBe(201);
    const second = after.body.data as AuthTokens;
    expect(second.refreshToken).not.toBe(first.refreshToken);
  });

  it('rejects invalid credentials', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'wrong-password' });
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('logs out and blocks protected access', async () => {
    const logout = await httpAgent.post('/api/v1/auth/logout');
    expect(logout.status).toBe(201);
    const me = await httpAgent.get('/api/v1/auth/me');
    expect(me.status).toBe(401);
  });
});
