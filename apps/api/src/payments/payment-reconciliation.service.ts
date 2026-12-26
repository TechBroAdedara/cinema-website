import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PaymentProvider } from './payment-provider';
import { PaymentConfirmationService } from './payment-confirmation.service';

@Injectable()
export class PaymentReconciliationService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  constructor(private readonly prisma: PrismaService, private readonly provider: PaymentProvider,
    private readonly confirmation: PaymentConfirmationService) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.runOnce(), 60_000);
    this.timer.unref?.();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  async runOnce() {
    if (this.running) return;
    this.running = true;
    try {
      const payments = await this.prisma.payment.findMany({
        where: { provider: 'PAYSTACK', status: { in: ['PENDING', 'FAILED'] }, checkoutUrl: { not: null },
          createdAt: { gt: new Date(Date.now() - 86_400_000) } },
        orderBy: { updatedAt: 'asc' }, take: 100,
      });
      for (const payment of payments) {
        try { await this.confirmation.apply(await this.provider.verify(payment.reference)); }
        catch { /* Retry on the next pass. */ }
        await this.prisma.payment.update({ where: { id: payment.id }, data: { updatedAt: new Date() } });
      }
    } catch (error) { console.error('Payment reconciliation failed', error); }
    finally { this.running = false; }
  }
}
