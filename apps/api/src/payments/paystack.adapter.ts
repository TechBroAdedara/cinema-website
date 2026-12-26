import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PaymentResult } from './payment-confirmation.service';
import { PaymentProvider } from './payment-provider';

@Injectable()
export class PaystackAdapter implements PaymentProvider {
  constructor(private readonly config: ConfigService) {}

  private async request(path: string, body?: object): Promise<Record<string, unknown>> {
    const response = await fetch(`https://api.paystack.co${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${this.config.getOrThrow<string>('payments.paystackSecret')}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    }).catch(() => { throw new ServiceUnavailableException('Payment provider unavailable'); });
    const payload = await response.json() as { status?: boolean; data?: Record<string, unknown> };
    if (!response.ok || !payload.status || !payload.data) throw new ServiceUnavailableException('Payment provider request failed');
    return payload.data;
  }

  async initialize(input: { reference: string; amountMinor: number; currency: string; email: string; callbackUrl: string }) {
    const data = await this.request('/transaction/initialize', {
      reference: input.reference, amount: input.amountMinor, currency: input.currency,
      email: input.email, callback_url: input.callbackUrl,
    });
    if (typeof data.authorization_url !== 'string') throw new ServiceUnavailableException('Missing checkout URL');
    return data.authorization_url;
  }

  async verify(reference: string): Promise<PaymentResult> {
    const data = await this.request(`/transaction/verify/${encodeURIComponent(reference)}`);
    if (data.reference !== reference || typeof data.amount !== 'number' || typeof data.currency !== 'string') {
      throw new ServiceUnavailableException('Invalid payment response');
    }
    return {
      reference, amountMinor: data.amount, currency: data.currency,
      status: data.status === 'success' ? 'SUCCESS' : data.status === 'failed' || data.status === 'abandoned' ? 'FAILED' : 'PENDING',
    };
  }

  async refund(reference: string, amountMinor: number, refundReference: string) {
    const data = await this.request('/refund', { transaction: reference, amount: amountMinor, reference: refundReference });
    if (typeof data.id !== 'number' && typeof data.id !== 'string') throw new ServiceUnavailableException('Missing refund ID');
    return { id: String(data.id), processed: data.status === 'processed' };
  }

  async refundStatus(id: string) {
    const data = await this.request(`/refund/${encodeURIComponent(id)}`);
    return { processed: data.status === 'processed', failed: data.status === 'failed' };
  }
}
