import { ConfigService } from '@nestjs/config';
import type { FastifyReply } from 'fastify';
import type { AuthTokens } from '@cinema/shared-types';
import { configuration } from '../src/config/configuration';
import { clearAuthCookies, setAuthCookies } from '../src/auth/auth-cookies';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '../src/auth/jwt-auth.guard';

describe('auth cookie configuration', () => {
  const originalEnv = process.env;

  afterEach(() => {
    process.env = originalEnv;
  });

  function configWith(overrides: Record<string, string | undefined>) {
    const env: Record<string, string | undefined> = { ...originalEnv, ...overrides };
    delete env.COOKIE_SAMESITE;
    delete env.COOKIE_SECURE;
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) delete env[key];
      else env[key] = value;
    }
    process.env = env as NodeJS.ProcessEnv;
    return configuration().auth;
  }

  it('defaults to lax and secure only in production or when explicitly enabled', () => {
    expect(configWith({ NODE_ENV: 'test' })).toMatchObject({ cookieSameSite: 'lax', cookieSecure: false });
    expect(configWith({ NODE_ENV: 'development' })).toMatchObject({ cookieSameSite: 'lax', cookieSecure: false });
    expect(configWith({ NODE_ENV: 'production' })).toMatchObject({ cookieSameSite: 'lax', cookieSecure: true });
  });

  it('treats empty COOKIE_SECURE as unset and supports explicit overrides', () => {
    expect(configWith({ NODE_ENV: 'production', COOKIE_SECURE: '' })).toMatchObject({ cookieSecure: true });
    expect(configWith({ NODE_ENV: 'production', COOKIE_SECURE: 'false' })).toMatchObject({ cookieSecure: false });
    expect(configWith({ NODE_ENV: 'development', COOKIE_SECURE: 'true' })).toMatchObject({ cookieSecure: true });
  });

  it('supports SameSite=None and enforces Secure for cross-site cookies', () => {
    expect(configWith({ NODE_ENV: 'development', COOKIE_SAMESITE: 'none' })).toMatchObject({
      cookieSameSite: 'none',
      cookieSecure: true,
    });
    expect(configWith({ NODE_ENV: 'production', COOKIE_SAMESITE: 'strict' })).toMatchObject({
      cookieSameSite: 'strict',
      cookieSecure: true,
    });
    expect(() =>
      configWith({ NODE_ENV: 'production', COOKIE_SAMESITE: 'none', COOKIE_SECURE: 'false' }),
    ).toThrow();
  });
});

describe('setAuthCookies and clearAuthCookies', () => {
  function createConfig(cookieSameSite: 'lax' | 'strict' | 'none', cookieSecure: boolean) {
    return new ConfigService({
      auth: {
        accessTtl: '15m',
        refreshTtlDays: 7,
        cookieSameSite,
        cookieSecure,
      },
    });
  }

  const tokens = { accessToken: 'access-token', refreshToken: 'refresh-token' } as AuthTokens;

  it('sets matching SameSite and Secure attributes on both auth cookies', () => {
    const setCookie = jest.fn();
    const reply = { setCookie } as unknown as FastifyReply;
    const config = createConfig('none', true);

    setAuthCookies(reply, tokens, config);

    expect(setCookie).toHaveBeenCalledTimes(2);
    expect(setCookie.mock.calls[0]).toEqual([
      ACCESS_COOKIE,
      'access-token',
      expect.objectContaining({ httpOnly: true, secure: true, sameSite: 'none', path: '/', maxAge: 900 }),
    ]);
    expect(setCookie.mock.calls[1]).toEqual([
      REFRESH_COOKIE,
      'refresh-token',
      expect.objectContaining({ httpOnly: true, secure: true, sameSite: 'none', path: '/api/v1/auth', maxAge: 604_800 }),
    ]);
  });

  it('clears cookies with the same path, SameSite and Secure options they were set with', () => {
    const clearCookie = jest.fn();
    const reply = { clearCookie } as unknown as FastifyReply;

    clearAuthCookies(reply, createConfig('none', true));

    expect(clearCookie.mock.calls).toEqual([
      [ACCESS_COOKIE, { path: '/', secure: true, sameSite: 'none', httpOnly: true }],
      [REFRESH_COOKIE, { path: '/api/v1/auth', secure: true, sameSite: 'none', httpOnly: true }],
    ]);
  });
});
