import { hashPassword, hashToken, newOpaqueToken, verifyPassword } from '../src/auth/token.util';

describe('auth token utilities', () => {
  it('hashes and verifies passwords', async () => {
    const passwordHash = await hashPassword('StrongPassword123!');
    expect(passwordHash).not.toContain('StrongPassword123!');
    await expect(verifyPassword('StrongPassword123!', passwordHash)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password', passwordHash)).resolves.toBe(false);
  });

  it('hashes opaque tokens deterministically', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
    expect(hashToken('abc')).toHaveLength(64);
  });

  it('generates unique non-guessable tokens', () => {
    const first = newOpaqueToken();
    const second = newOpaqueToken();
    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThan(50);
  });
});
