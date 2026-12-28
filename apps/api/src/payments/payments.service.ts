import type { AuthenticatedUser } from '@cinema/shared-types';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
import { BookingsService } from '../bookings/bookings.service';
import { PrismaService } from '../database/prisma.service';
import { TicketsService } from '../tickets/tickets.service';
import { PaymentProvider } from './payment-provider';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookings: BookingsService,
    private readonly provider: PaymentProvider,
    private readonly config: ConfigService,
    private readonly ticketService: TicketsService,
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
    const booking = await this.ownedBooking(reference, guestToken, user);
    const payment = await this.prisma.payment.findFirst({
      where: { bookingId: booking.id }, orderBy: { createdAt: 'desc' }, select: { status: true },
    });
    const pickup = booking.status === 'CONFIRMED' ? await this.prisma.concessionPickup.findUnique({
      where: { bookingId: booking.id }, select: { reference: true, status: true },
    }) : null;
    return {
      bookingReference: booking.reference,
      bookingStatus: booking.status,
      pickup,
      status: payment?.status ?? 'PENDING',
      confirmation: booking.status === 'CONFIRMED' ? 'CONFIRMED' :
        payment?.status === 'SUCCESS' ? 'REVIEW_REQUIRED' : 'PENDING',
    };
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
