import type { PaymentResult } from './payment-confirmation.service';

export abstract class PaymentProvider {
  abstract initialize(input: { reference: string; amountMinor: number; currency: string; email: string; callbackUrl: string }): Promise<string>;
  abstract verify(reference: string): Promise<PaymentResult>;
  abstract refund(reference: string, amountMinor: number, refundReference: string): Promise<{ id: string; processed: boolean }>;
  abstract refundStatus(id: string): Promise<{ processed: boolean; failed: boolean }>;
}
