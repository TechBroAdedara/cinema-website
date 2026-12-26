import { createHmac } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { WebhooksService } from './webhooks.service';

describe('WebhooksService', () => {
  const secretKey = 'legacy-secret';
  const webhookSecret = 'webhook-secret';
  let service: WebhooksService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        WebhooksService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => ({
              'payments.paystackSecret': secretKey,
              'payments.paystackWebhookSecret': webhookSecret,
            })[key],
          },
        },
      ],
    }).compile();
    service = module.get(WebhooksService);
  });

  const body = Buffer.from(JSON.stringify({ event: 'charge.success' }));

  it('verifies a valid legacy signature', () => {
    const signature = createHmac('sha512', secretKey).update(body).digest('hex');
    expect(service.verifySignature(body, undefined, signature)).toBe(true);
  });

  it('rejects an invalid legacy signature', () => {
    expect(service.verifySignature(body, undefined, 'a'.repeat(128))).toBe(false);
  });

  it('verifies a valid timestamped signature with key id', () => {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const digest = createHmac('sha512', webhookSecret).update(`${timestamp}.`).update(body).digest('hex');
    expect(service.verifySignature(body, `t=${timestamp},v1=key1:${digest}`)).toBe(true);
  });

  it('rejects expired timestamps', () => {
    const timestamp = (Math.floor(Date.now() / 1000) - 301).toString();
    const digest = createHmac('sha512', webhookSecret).update(`${timestamp}.`).update(body).digest('hex');
    expect(service.verifySignature(body, `t=${timestamp},v1=${digest}`)).toBe(false);
  });

  it('returns false when no signature header is provided', () => {
    expect(service.verifySignature(body)).toBe(false);
  });
});
