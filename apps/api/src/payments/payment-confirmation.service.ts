import { randomBytes } from 'node:crypto';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { TicketTokenService } from '../tickets/ticket-token.service';

export interface PaymentResult {
  reference: string;
  amountMinor: number;
  currency: string;
  status: 'SUCCESS' | 'FAILED' | 'PENDING';
}

@Injectable()
export class PaymentConfirmationService {
  constructor(private readonly prisma: PrismaService, private readonly tokens: TicketTokenService) {}

  // Accepts results obtained by the server from the payment provider.
  async apply(result: PaymentResult) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { reference: result.reference } });
      if (!payment) throw new NotFoundException('Payment not found');
      await tx.$queryRaw`SELECT s."id" FROM "Showtime" s JOIN "Booking" b ON b."showtimeId" = s."id" WHERE b."id" = ${payment.bookingId}::uuid FOR UPDATE OF s`;
      await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${payment.bookingId}::uuid FOR UPDATE`;
      const current = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
      if (current.amountMinor !== result.amountMinor || current.currency !== result.currency) {
        throw new ConflictException('Payment amount or currency does not match');
      }
      await tx.paymentEvent.upsert({
        where: { eventKey: `${current.reference}:${result.status}` },
        create: { paymentId: current.id, eventKey: `${current.reference}:${result.status}`,
          eventType: `verification.${result.status.toLowerCase()}`,
          status: current.status === 'SUCCESS' || current.status === 'REFUNDED' ? 'IGNORED' : 'PROCESSED',
          processedAt: new Date() },
        update: {},
      });
      if (current.status === 'SUCCESS') {
        const booking = await tx.booking.findUniqueOrThrow({ where: { id: current.bookingId }, select: { status: true } });
        const review = await tx.outboxEvent.findFirst({ where: { aggregateId: current.id, eventType: 'payment.review_required' } });
        return { status: current.status, confirmation: booking.status === 'CONFIRMED' && !review ? 'CONFIRMED' : 'REVIEW_REQUIRED' };
      }
      if (current.status === 'REFUNDED' || result.status === 'PENDING') {
        return { status: current.status };
      }
      if (result.status === 'FAILED') {
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
        return { status: 'FAILED' as const };
      }
      const booking = await tx.booking.findUniqueOrThrow({
        where: { id: payment.bookingId }, include: { hold: true, seats: true },
      });
      if (booking.status === 'CONFIRMED' || booking.status !== 'PENDING_PAYMENT' || booking.expiresAt <= new Date()) {
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'SUCCESS', paidAt: new Date() } });
        await tx.outboxEvent.create({ data: {
          aggregateType: 'Payment', aggregateId: payment.id, eventType: 'payment.review_required',
          payload: { paymentId: payment.id, bookingId: booking.id },
        } });
        return { status: 'SUCCESS' as const, confirmation: 'REVIEW_REQUIRED' as const };
      }
      const now = new Date();
      if (!booking.holdId) {
        if (booking.cartId) {
          await tx.concessionReservation.updateMany({ where: { bookingId: booking.id, status: 'HELD' }, data: { status: 'SOLD' } });
        }
        for (let i = 0; i < booking.quantity; i++) {
          await tx.ticket.create({ data: { bookingId: booking.id, reference: `HT-${randomBytes(12).toString('hex').toUpperCase()}`, tokenNonce: this.tokens.newNonce() } });
        }
        if (await tx.bookingLine.count({ where: { bookingId: booking.id, kind: 'CONCESSION' } })) {
          await tx.concessionPickup.create({ data: {
            bookingId: booking.id, reference: `HP-${randomBytes(10).toString('hex').toUpperCase()}`,
          } });
        }
        await tx.booking.update({ where: { id: booking.id }, data: { status: 'CONFIRMED' } });
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'SUCCESS', paidAt: now } });
        await tx.outboxEvent.create({ data: {
          aggregateType: 'Booking', aggregateId: booking.id, eventType: 'booking.confirmed', payload: { bookingId: booking.id },
        } });
        return { status: 'SUCCESS' as const, confirmation: 'CONFIRMED' as const };
      }
      if (!booking.hold) throw new ConflictException('Missing legacy seat hold');
      const sold = await tx.screeningSeat.updateMany({
        where: { id: { in: booking.hold.seatIds }, activeHoldId: booking.holdId, state: 'HELD' },
        data: { state: 'SOLD', activeHoldId: null, soldAt: now },
      });
      if (!booking.seats.length || sold.count !== booking.seats.length) throw new ConflictException('Reserved seats are no longer available');
      await tx.bookingSeat.updateMany({ where: { bookingId: booking.id }, data: { confirmedAt: now } });
      for (const seat of booking.seats) {
        await tx.ticket.create({ data: { bookingId: booking.id, bookingSeatId: seat.id, reference: `HT-${randomBytes(12).toString('hex').toUpperCase()}`, tokenNonce: this.tokens.newNonce() } });
      }
      await tx.booking.update({ where: { id: booking.id }, data: { status: 'CONFIRMED' } });
      await tx.payment.update({ where: { id: payment.id }, data: { status: 'SUCCESS', paidAt: now } });
      await tx.outboxEvent.create({ data: {
        aggregateType: 'Booking', aggregateId: booking.id, eventType: 'booking.confirmed',
        payload: { bookingId: booking.id },
      } });
      return { status: 'SUCCESS' as const, confirmation: 'CONFIRMED' as const };
    });
  }
}
