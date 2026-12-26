import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const NONCE_PATTERN = /^[A-Za-z0-9_-]{16}$/;
const MAC_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{11}$/;

@Injectable()
export class TicketTokenService {
  constructor(private readonly config: ConfigService) {}

  newNonce(): string {
    return randomBytes(12).toString('base64url');
  }

  issue(nonce: string): string {
    if (!NONCE_PATTERN.test(nonce)) throw new Error('Invalid ticket nonce');
    return `${nonce}.${this.mac(nonce)}`;
  }

  isSignedTokenFormat(value: string): boolean {
    return TOKEN_PATTERN.test(value);
  }

  verify(value: string): string | null {
    if (!TOKEN_PATTERN.test(value)) return null;
    const [nonce, mac] = value.split('.');
    if (!NONCE_PATTERN.test(nonce) || !MAC_PATTERN.test(mac)) return null;
    const expected = Buffer.from(this.mac(nonce));
    const received = Buffer.from(mac);
    return expected.length === received.length && timingSafeEqual(expected, received) ? nonce : null;
  }

  private mac(nonce: string): string {
    const secret = this.config.get<string>('tickets.qrSecret') ?? this.config.getOrThrow<string>('auth.cookieSecret');
    return createHmac('sha256', secret).update(`ticket:${nonce}`).digest().subarray(0, 8).toString('base64url');
  }
}
