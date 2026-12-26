import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class NotificationOutboxService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  onModuleInit() {
    if (this.config.get<string>('notifications.emailApiKey') && process.env.EMAIL_FROM) {
      this.timer = setInterval(() => void this.runOnce(), 10_000);
      this.timer.unref?.();
    }
  }

  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  async runOnce() {
    if (this.running) return;
    this.running = true;
    try {
      const event = await this.prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "OutboxEvent"
          WHERE "eventType" = 'booking.confirmed' AND "status" IN ('PENDING', 'FAILED', 'PROCESSING')
          AND "attempts" < 8 AND ("nextAttemptAt" IS NULL OR "nextAttemptAt" <= NOW())
          ORDER BY "createdAt" LIMIT 1 FOR UPDATE SKIP LOCKED`;
        if (!rows.length) return null;
        return tx.outboxEvent.update({
          where: { id: rows[0].id },
          data: { status: 'PROCESSING', attempts: { increment: 1 }, nextAttemptAt: new Date(Date.now() + 60_000) },
        });
      });
      if (!event) return;
      try {
        const booking = await this.prisma.booking.findUniqueOrThrow({ where: { id: event.aggregateId }, include: { seats: true } });
        const apiKey = this.config.getOrThrow<string>('notifications.emailApiKey');
        const from = process.env.EMAIL_FROM;
        if (!from) throw new Error('EMAIL_FROM is required');
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': event.id },
          body: JSON.stringify({
            from, to: [booking.email], subject: 'Your cinema booking is confirmed',
            text: `Booking ${booking.reference} is confirmed. View your tickets at ${this.config.getOrThrow<string>('app.url')}/tickets?booking=${encodeURIComponent(booking.reference)}. If you checked out as a guest, return to the browser used to book.`,
          }),
          signal: AbortSignal.timeout(15_000),
        });
        if (!response.ok) throw new Error('Email delivery failed');
        const receipt = await response.json() as { id?: string };
        await this.prisma.$transaction([
          this.prisma.notification.upsert({
            where: { id: event.id },
            create: { id: event.id, email: booking.email, channel: 'EMAIL', type: 'BOOKING_CONFIRMED',
              templateKey: 'booking.confirmed', payload: { bookingReference: booking.reference }, status: 'SENT',
              sentAt: new Date(), providerMessageId: receipt.id },
            update: { status: 'SENT', sentAt: new Date(), providerMessageId: receipt.id },
          }),
          this.prisma.outboxEvent.update({ where: { id: event.id }, data: { status: 'PUBLISHED', publishedAt: new Date(), nextAttemptAt: null } }),
        ]);
      } catch {
        await this.prisma.outboxEvent.update({
          where: { id: event.id }, data: { status: 'FAILED', nextAttemptAt: new Date(Date.now() + Math.min(3600, 2 ** event.attempts * 10) * 1000) },
        });
      }
    } catch (error) {
      console.error('Notification outbox processing failed', error);
    } finally { this.running = false; }
  }
}
