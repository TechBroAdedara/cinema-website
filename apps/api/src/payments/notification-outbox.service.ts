import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service';
import { EmailService } from '../notifications/email.service';
import {
  bookingConfirmationEmail,
  type ConfirmationBooking,
  type ConfirmationTicket,
} from '../notifications/email-templates';
import { TicketTokenService } from '../tickets/ticket-token.service';

@Injectable()
export class NotificationOutboxService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly email: EmailService,
    private readonly tokens: TicketTokenService,
  ) {}

  onModuleInit() {
    if (this.config.get<string>('notifications.emailApiKey') && this.config.get<string>('notifications.emailFrom')) {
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
        const booking = await this.prisma.booking.findUniqueOrThrow({
          where: { id: event.aggregateId },
          include: {
            seats: true,
            tickets: { orderBy: { createdAt: 'asc' } },
            lines: true,
            concessionPickup: true,
            showtime: { include: { movie: true, location: true, screen: true } },
          },
        });
        if (booking.status !== 'CONFIRMED' || booking.concessionPickup?.status === 'CANCELLED') {
          await this.prisma.outboxEvent.update({ where: { id: event.id }, data: {
            status: 'PUBLISHED', publishedAt: new Date(), nextAttemptAt: null,
          } });
          return;
        }
        const appUrl = this.config.getOrThrow<string>('app.url');
        const showtime = booking.showtime;
        const confirmationBooking: ConfirmationBooking = {
          reference: booking.reference,
          firstName: booking.firstName,
          quantity: booking.quantity,
          totalMinor: booking.totalMinor,
          currency: booking.currency,
          movieTitle: showtime.movie.title,
          locationName: showtime.location.name,
          locationTimezone: showtime.location.timezone,
          screenName: showtime.screen.name,
          startsAt: showtime.startsAt,
          pickupReference: booking.concessionPickup?.reference,
          concessions: booking.lines.filter((line) => line.kind === 'CONCESSION')
            .map((line) => ({ name: line.name, quantity: line.quantity })),
        };
        const confirmationTickets: ConfirmationTicket[] = booking.tickets.map((ticket, index) => {
          const seat = booking.seats[index];
          return {
            reference: ticket.reference,
            qrToken: ticket.tokenNonce ? this.tokens.issue(ticket.tokenNonce) : null,
            seat: seat
              ? { rowLabel: seat.rowLabel, seatNumber: seat.seatNumber, category: seat.category }
              : null,
          };
        });
        const content = bookingConfirmationEmail({
          booking: confirmationBooking,
          tickets: confirmationTickets,
          ticketsUrl: `${appUrl}/tickets?booking=${encodeURIComponent(booking.reference)}`,
          siteUrl: appUrl,
        });
        const receipt = await this.email.send({
          to: booking.email,
          subject: content.subject,
          html: content.html,
          text: content.text,
          attachments: content.attachments,
          idempotencyKey: event.id,
        });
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
