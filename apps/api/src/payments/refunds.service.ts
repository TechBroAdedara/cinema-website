import { randomUUID } from 'node:crypto';
import type { AuthenticatedUser } from '@cinema/shared-types';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PaymentsService } from './payments.service';
import { PaymentProvider } from './payment-provider';

@Injectable()
export class RefundsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly provider: PaymentProvider,
  ) {}

  async request(reference: string, reason: string, token?: string, user?: AuthenticatedUser) {
    const booking = await this.payments.ownedBooking(reference, token, user);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${booking.id}::uuid FOR UPDATE`;
      const payment = await tx.payment.findFirst({ where: { bookingId: booking.id, status: 'SUCCESS' } });
      if (!payment) throw new ConflictException('No successful payment to refund');
      const existing = await tx.refund.findFirst({ where: { paymentId: payment.id, status: { in: ['REQUESTED', 'APPROVED', 'PROCESSED'] } } });
      if (existing) return existing;
      return tx.refund.create({ data: {
        paymentId: payment.id, reference: `refund-${randomUUID()}`, amountMinor: payment.amountMinor,
        currency: payment.currency, reason, requestedById: user?.id,
      } });
    });
  }

  list(locationId: string) {
    return this.prisma.refund.findMany({
      where: { payment: { booking: { showtime: { locationId } } } },
      include: { payment: { select: { reference: true, booking: { select: { reference: true } } } } },
      orderBy: { createdAt: 'desc' }, take: 100,
    });
  }

  async review(id: string, locationId: string, reviewerId: string, approve: boolean) {
    const refund = await this.prisma.$transaction(async (tx) => {
      const row = await tx.refund.findFirst({
        where: { id, payment: { booking: { showtime: { locationId } } } },
        include: { payment: { include: { booking: { include: { seats: true } } } } },
      });
      if (!row) throw new NotFoundException('Refund not found');
      await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${row.payment.booking.id}::uuid FOR UPDATE`;
      const claimed = await tx.refund.updateMany({
        where: { id, status: 'REQUESTED' }, data: { status: approve ? 'APPROVED' : 'REJECTED', reviewedById: reviewerId },
      });
      if (!claimed.count) throw new ConflictException('Refund has already been reviewed');
      if (approve) {
        const bookingId = row.payment.booking.id;
        const pickup = await tx.concessionPickup.findUnique({ where: { bookingId } });
        if (pickup?.status === 'COLLECTED') throw new ConflictException('Collected concessions require manual refund review');
        const used = await tx.ticket.count({ where: { bookingId, status: 'USED' } });
        if (used) throw new ConflictException('Used tickets cannot be refunded');
        await tx.ticket.updateMany({ where: { bookingId, status: 'VALID' }, data: { status: 'CANCELLED' } });
        const usedAfter = await tx.ticket.count({ where: { bookingId, status: 'USED' } });
        if (usedAfter) throw new ConflictException('Used tickets cannot be refunded');
        if (pickup?.status === 'PENDING') {
          await tx.concessionPickup.update({ where: { id: pickup.id }, data: { status: 'CANCELLED' } });
        }
      }
      return row;
    });
    if (!approve) return { status: 'REJECTED' };
    // An uncertain provider response stays approved for manual reconciliation.
    const submitted = await this.provider.refund(refund.payment.reference, refund.amountMinor, refund.reference);
    await this.prisma.refund.update({ where: { id }, data: { providerReference: submitted.id } });
    if (submitted.processed) await this.complete(id);
    return { status: submitted.processed ? 'PROCESSED' : 'APPROVED' };
  }

  async refresh(id: string, locationId: string) {
    const refund = await this.prisma.refund.findFirst({ where: { id, payment: { booking: { showtime: { locationId } } } } });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status !== 'APPROVED' || !refund.providerReference) return { status: refund.status };
    const result = await this.provider.refundStatus(refund.providerReference);
    if (result.processed) await this.complete(id);
    return { status: result.processed ? 'PROCESSED' : refund.status };
  }

  private async complete(id: string) {
    await this.prisma.$transaction(async (tx) => {
      const refund = await tx.refund.findUniqueOrThrow({ where: { id }, include: { payment: { include: { booking: { include: { seats: true } } } } } });
      const claimed = await tx.refund.updateMany({ where: { id, status: 'APPROVED' }, data: { status: 'PROCESSED', processedAt: new Date() } });
      if (!claimed.count) return;
      await tx.payment.update({ where: { id: refund.paymentId }, data: { status: 'REFUNDED' } });
      await tx.ticket.updateMany({ where: { bookingId: refund.payment.booking.id }, data: { status: 'REFUNDED' } });
      await tx.concessionReservation.updateMany({
        where: { bookingId: refund.payment.booking.id, status: 'SOLD' }, data: { status: 'RELEASED' },
      });
      await tx.booking.update({ where: { id: refund.payment.booking.id }, data: {
        status: 'CANCELLED', cancelledAt: new Date(), cancellationReason: 'Full payment refunded',
      } });
    });
  }
}
