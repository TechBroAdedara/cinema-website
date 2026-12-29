import type { AuthenticatedUser } from '@cinema/shared-types';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
import { BookingsService } from '../bookings/bookings.service';
import { PrismaService } from '../database/prisma.service';
import { TicketsService } from '../tickets/tickets.service';
import { PaymentProvider } from './payment-provider';
import { PaymentConfirmationService } from './payment-confirmation.service';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookings: BookingsService,
    private readonly provider: PaymentProvider,
    private readonly config: ConfigService,
    private readonly ticketService: TicketsService,
    private readonly confirmation: PaymentConfirmationService,
  ) {}

  async ownedBooking(reference: string, guestToken?: string, user?: AuthenticatedUser) {
    const booking = await this.prisma.booking.findUnique({ where: { reference } });
    if (!booking) throw new NotFoundException('Booking not found');
    const emailOwner = Boolean(
      user && booking.email.trim().toLowerCase() === user.email.trim().toLowerCase(),
    );
    if (!emailOwner) {
      if (booking.holdId) {
        await this.bookings.holdDetails(booking.holdId, guestToken, user);
      } else if (booking.userId ? booking.userId !== user?.id :
        !guestToken || !booking.guestTokenHash || createHash('sha256').update(guestToken).digest('hex') !== booking.guestTokenHash) {
        throw new ForbiddenException('Booking belongs to another customer');
      }
    }
    return booking;
  }

  async initialize(reference: string, guestToken?: string, user?: AuthenticatedUser) {
    const booking = await this.ownedBooking(reference, guestToken, user);
    if (booking.status !== 'PENDING_PAYMENT' || booking.expiresAt <= new Date()) {
      throw new ConflictException('Booking is no longer payable');
    }
    const payment = await this.prisma.payment.upsert({
      where: { reference: `pay-${booking.id}` },
      create: {
        bookingId: booking.id, reference: `pay-${booking.id}`, provider: 'PAYSTACK',
        amountMinor: booking.totalMinor, currency: booking.currency,
      },
      update: {},
    });
    if (payment.checkoutUrl) return { reference: payment.reference, checkoutUrl: payment.checkoutUrl };
    const appUrl = this.config.getOrThrow<string>('app.url');
    const checkoutUrl = await this.provider.initialize({
      reference: payment.reference, amountMinor: payment.amountMinor, currency: payment.currency,
      email: booking.email, callbackUrl: `${appUrl}/payment/return?booking=${encodeURIComponent(reference)}`,
    });
    await this.prisma.payment.update({ where: { id: payment.id }, data: { checkoutUrl } });
    return { reference: payment.reference, checkoutUrl };
  }

  async status(reference: string, guestToken?: string, user?: AuthenticatedUser) {
    const owned = await this.ownedBooking(reference, guestToken, user);
    // Read a consistent snapshot while confirmation may be committing concurrently.
    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUniqueOrThrow({ where: { id: owned.id } });
      const payment = await tx.payment.findFirst({
        where: { bookingId: booking.id }, orderBy: { createdAt: 'desc' }, select: { status: true },
      });
      const pickup = booking.status === 'CONFIRMED' ? await tx.concessionPickup.findUnique({
        where: { bookingId: booking.id }, select: { reference: true, status: true },
      }) : null;
      return {
        bookingReference: booking.reference, bookingStatus: booking.status, pickup,
        status: payment?.status ?? 'PENDING',
        confirmation: booking.status === 'CONFIRMED' && payment?.status !== 'REFUNDED' ? 'CONFIRMED' :
          payment?.status === 'SUCCESS' ? 'REVIEW_REQUIRED' : 'PENDING',
      };
    }, { isolationLevel: 'RepeatableRead' });
  }

  async confirmReturn(reference: string, guestToken?: string, user?: AuthenticatedUser) {
    const booking = await this.ownedBooking(reference, guestToken, user);
    const payment = await this.prisma.payment.findFirst({
      where: { bookingId: booking.id }, orderBy: { createdAt: 'desc' },
    });
    if (payment?.checkoutUrl && payment.status !== 'SUCCESS' && payment.status !== 'REFUNDED') {
      const result = await this.provider.verify(payment.reference);
      if (result.status !== 'PENDING') await this.confirmation.apply(result);
      else if (payment.status === 'FAILED') {
        const snapshot = await this.status(reference, guestToken, user);
        if (snapshot.status === 'FAILED') return { ...snapshot, status: 'PENDING' };
        return snapshot;
      }
    }
    return this.status(reference, guestToken, user);
  }

  async tickets(reference: string, guestToken?: string, user?: AuthenticatedUser) {
    const booking = await this.ownedBooking(reference, guestToken, user);
    const tickets = await this.prisma.ticket.findMany({
      where: { bookingId: booking.id },
      include: { bookingSeat: true, booking: {
        select: { reference: true, showtime: { include: { movie: true, location: true, screen: true } } },
      } },
    });
    return tickets.map((ticket) => this.ticketService.decorate(ticket));
  }

  async receipt(reference: string, guestToken?: string, user?: AuthenticatedUser) {
    const booking = await this.ownedBooking(reference, guestToken, user);
    const details = await this.prisma.booking.findUniqueOrThrow({ where: { id: booking.id }, include: {
      lines: true, concessionPickup: true,
      showtime: { include: { movie: true, location: true } },
    } });
    return {
      reference: details.reference, status: details.status, currency: details.currency,
      quantity: details.quantity, subtotalMinor: details.subtotalMinor, discountMinor: details.discountMinor,
      feeMinor: details.feeMinor, taxMinor: details.taxMinor, totalMinor: details.totalMinor,
      movieTitle: details.showtime.movie.title, cinemaName: details.showtime.location.name,
      startsAt: details.showtime.startsAt, timezone: details.showtime.location.timezone,
      lines: details.lines.map(({ kind, name, quantity, unitAmountMinor, totalMinor }) => ({ kind, name, quantity, unitAmountMinor, totalMinor })),
      pickup: details.concessionPickup ? { reference: details.concessionPickup.reference, status: details.concessionPickup.status } : null,
    };
  }

  async myTickets(user: AuthenticatedUser) {
    const email = user.email.trim().toLowerCase();
    const tickets = await this.prisma.ticket.findMany({
      where: { booking: { OR: [{ userId: user.id }, { email }] } },
      include: { bookingSeat: true, booking: {
        select: { reference: true, showtime: { include: { movie: true, location: true, screen: true } } },
      } },
      orderBy: { createdAt: 'desc' },
    });
    return tickets.map((ticket) => this.ticketService.decorate(ticket));
  }
}
