import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookie from '@fastify/cookie';
import type { FastifyCookieOptions } from '@fastify/cookie';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { ApiResponseInterceptor } from './common/api-response.interceptor';
import type { RequestWithContext } from './common/request-context';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter(), {rawBody: true});
  const config = app.get(ConfigService);

  app.enableCors({
    origin: [config.getOrThrow<string>('app.url'),],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'Idempotency-Key', 'X-Guest-Token'],
  });

  await app.register(cookie as unknown as FastifyPluginAsync<FastifyCookieOptions>, {
    secret: config.getOrThrow<string>('auth.cookieSecret'),
  });

  app.setGlobalPrefix('api/v1', { exclude: ['health', 'health/ready'] });
  app.useGlobalInterceptors(new ApiResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  const fastify = app.getHttpAdapter().getInstance() as FastifyInstance;
  fastify.addHook('onRequest', async (request, reply) => {
    const incoming = request.headers['x-request-id'];
    const requestId = typeof incoming === 'string' && incoming ? incoming : randomUUID();
    (request as unknown as RequestWithContext).requestId = requestId;
    reply.header('x-request-id', requestId);
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Heritage Cinema Platform API')
    .setDescription('Cinema management and online ticketing API')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  app.enableShutdownHooks();
  await app.listen(config.getOrThrow<number>('app.port'), '0.0.0.0');
}

void bootstrap();
