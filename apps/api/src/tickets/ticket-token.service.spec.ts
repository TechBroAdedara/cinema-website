import { ConfigService } from '@nestjs/config';
import { TicketTokenService } from './ticket-token.service';

describe('TicketTokenService', () => {
  const secret = 'ticket-secret-for-tests-1234567890';
  const service = new TicketTokenService({ get: () => undefined, getOrThrow: () => secret } as unknown as ConfigService);

  it('issues compact signed tokens with no PII or payment reference', () => {
    const nonce = service.newNonce();
    const token = service.issue(nonce);
    expect(token).toMatch(/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{11}$/);
    expect(token.length).toBeLessThanOrEqual(32);
    expect(token).not.toContain('HT-');
    expect(service.verify(token)).toBe(nonce);
  });

  it('rejects a tampered MAC and a plain reference', () => {
    const token = service.issue(service.newNonce());
    const [nonce, mac] = token.split('.');
    const flipped = mac[0] === 'A' ? 'B' : 'A';
    expect(service.verify(`${nonce}.${flipped}${mac.slice(1)}`)).toBeNull();
    expect(service.verify('HT-ABCDEF123456')).toBeNull();
    expect(service.isSignedTokenFormat(`${nonce}.${flipped}${mac.slice(1)}`)).toBe(true);
  });
});
