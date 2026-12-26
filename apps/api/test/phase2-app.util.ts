import cookie from '@fastify/cookie';
import type { FastifyCookieOptions } from '@fastify/cookie';
import type { FastifyPluginAsync } from 'fastify';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../src/database/prisma.service';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/all-exceptions.filter';
import { ApiResponseInterceptor } from '../src/common/api-response.interceptor';

export async function createTestApp(): Promise<{
  app: NestFastifyApplication;
  prisma: PrismaService;
}> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), { rawBody: true });

  await app.register(cookie as unknown as FastifyPluginAsync<FastifyCookieOptions>, {
    secret: process.env.COOKIE_SECRET,
  });
  app.setGlobalPrefix('api/v1', { exclude: ['health', 'health/ready'] });
  app.useGlobalInterceptors(new ApiResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();
  await app.getHttpAdapter().getInstance().ready();

  return { app, prisma: app.get(PrismaService) };
}
