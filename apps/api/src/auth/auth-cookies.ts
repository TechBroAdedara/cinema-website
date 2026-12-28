import { ConfigService } from '@nestjs/config';
import type { FastifyReply } from 'fastify';
import type { AuthTokens } from '@cinema/shared-types';
import { ACCESS_COOKIE, REFRESH_COOKIE } from './jwt-auth.guard';

type CookieSameSite = 'lax' | 'strict' | 'none';

function secondsFromTtl(ttl: string): number {
  const match = /^(\d+)([smhd])$/.exec(ttl);
  if (!match) {
    return 900;
  }
  const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86_400 };
  return Number(match[1]) * multipliers[match[2]];
}

export function setAuthCookies(reply: FastifyReply, tokens: AuthTokens, config: ConfigService): void {
  const secure = config.getOrThrow<boolean>('auth.cookieSecure');
  const sameSite = config.getOrThrow<CookieSameSite>('auth.cookieSameSite');
  const accessMaxAge = secondsFromTtl(config.getOrThrow<string>('auth.accessTtl'));
  const refreshMaxAge = config.getOrThrow<number>('auth.refreshTtlDays') * 86_400;

  reply.setCookie(ACCESS_COOKIE, tokens.accessToken, {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
    maxAge: accessMaxAge,
  });
  reply.setCookie(REFRESH_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    secure,
    sameSite,
    path: '/api/v1/auth',
    maxAge: refreshMaxAge,
  });
}

export function clearAuthCookies(reply: FastifyReply, config: ConfigService): void {
  const secure = config.getOrThrow<boolean>('auth.cookieSecure');
  const sameSite = config.getOrThrow<CookieSameSite>('auth.cookieSameSite');
  reply.clearCookie(ACCESS_COOKIE, { path: '/', secure, sameSite, httpOnly: true });
  reply.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth', secure, sameSite, httpOnly: true });
}
