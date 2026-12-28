import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  COOKIE_SECRET: z.string().min(32),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  COOKIE_SECURE: z.preprocess(
    (value) => (value === '' || value === undefined ? undefined : value),
    z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  ),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  APP_URL: z.string().url(),
  API_URL: z.string().url(),
  DEFAULT_CURRENCY: z.string().length(3).default('NGN'),
  DEFAULT_TIMEZONE: z.string().min(1).default('Africa/Lagos'),
  PAYSTACK_SECRET_KEY: z.string().min(1),
  PAYSTACK_PUBLIC_KEY: z.string().min(1),
  PAYSTACK_WEBHOOK_SECRET: z.string().min(1).optional(),
  TICKET_QR_SECRET: z.string().min(1).optional(),
  FLUTTERWAVE_SECRET_KEY: z.string().min(1).optional(),
  CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().min(1).optional(),
  EMAIL_PROVIDER_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().email().optional(),
  SMS_PROVIDER_API_KEY: z.string().min(1).optional(),
}).superRefine((env, ctx) => {
  if (env.COOKIE_SAMESITE === 'none' && env.COOKIE_SECURE === false) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['COOKIE_SECURE'],
      message: 'COOKIE_SECURE must be true when COOKIE_SAMESITE is none',
    });
  }
});

export function envFilePaths(): string[] {
  const primary = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';
  return [primary, '../../.env.test', '../../.env']
    .map((path) => resolve(process.cwd(), path))
    .filter((path) => existsSync(path));
}

export function configuration() {
  const env = envSchema.parse(process.env);

  return {
    app: {
      nodeEnv: env.NODE_ENV,
      url: env.APP_URL,
      apiUrl: env.API_URL,
      port: Number(process.env.PORT ?? 4000),
    },
    database: {
      url: env.DATABASE_URL,
    },
    redis: {
      url: env.REDIS_URL,
    },
    auth: {
      accessSecret: env.JWT_ACCESS_SECRET,
      refreshSecret: env.JWT_REFRESH_SECRET,
      cookieSecret: env.COOKIE_SECRET,
      accessTtl: env.ACCESS_TOKEN_TTL,
      refreshTtlDays: env.REFRESH_TOKEN_TTL_DAYS,
      cookieSameSite: env.COOKIE_SAMESITE,
      cookieSecure: env.COOKIE_SECURE ?? (env.NODE_ENV === 'production' || env.COOKIE_SAMESITE === 'none'),
    },
    billing: {
      currency: env.DEFAULT_CURRENCY,
      timezone: env.DEFAULT_TIMEZONE,
    },
    payments: {
      paystackSecret: env.PAYSTACK_SECRET_KEY,
      paystackPublic: env.PAYSTACK_PUBLIC_KEY,
      paystackWebhookSecret: env.PAYSTACK_WEBHOOK_SECRET,
      flutterwaveSecret: env.FLUTTERWAVE_SECRET_KEY,
    },
    cms: {
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      apiSecret: env.CLOUDINARY_API_SECRET,
    },
    tickets: {
      qrSecret: env.TICKET_QR_SECRET,
    },
    notifications: {
      emailApiKey: env.EMAIL_PROVIDER_API_KEY,
      smsApiKey: env.SMS_PROVIDER_API_KEY,
      emailFrom: env.EMAIL_FROM,
    },
  };
}
