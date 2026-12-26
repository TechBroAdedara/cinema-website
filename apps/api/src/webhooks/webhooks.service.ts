
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';

@Injectable()
export class WebhooksService {
  constructor(private readonly config: ConfigService) {}

  verifySignature(rawBody: Buffer, paystackSignature?: string, legacySignature?: string): boolean {
    const signingSecret = this.config.get<string>('payments.paystackWebhookSecret');
    if (paystackSignature && signingSecret) {
      return this.verifyNewSignature(rawBody, paystackSignature, signingSecret);
    }

    const secretKey = this.config.get<string>('payments.paystackSecret');
    if (legacySignature && secretKey) {
      const expected = createHmac('sha512', secretKey).update(rawBody).digest();
      return this.safeCompare(expected, legacySignature);
    }
    return false;
  }

  private verifyNewSignature(rawBody: Buffer, header: string, secret: string): boolean {
    const parts = header.split(',').map((part) => part.trim()).filter(Boolean);
    const timestamp = parts.find((part) => part.startsWith('t='))?.slice(2);
    const signatures = parts
      .filter((part) => part.startsWith('v1='))
      .map((part) => part.slice(3))
      .map((value) => value.includes(':') ? value.slice(value.indexOf(':') + 1) : value);
    if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0) return false;

    const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
    if (age > 300) return false;

    const expected = createHmac('sha512', secret).update(`${timestamp}.`).update(rawBody).digest();
    return signatures.some((signature) => this.safeCompare(expected, signature));
  }

  private safeCompare(
    expected: Buffer,
    receivedHex: string,
  ): boolean {
    if (!/^[0-9a-f]{128}$/i.test(receivedHex)) {
      return false;
    }

    const received = Buffer.from(receivedHex, 'hex');

    return (
      expected.length === received.length &&
      timingSafeEqual(expected, received)
    );
  }
}
