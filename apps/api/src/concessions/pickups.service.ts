import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class PickupsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(locationId: string, status: 'PENDING' | 'COLLECTED' | 'CANCELLED', reference?: string) {
    const rows = await this.prisma.concessionPickup.findMany({
      where: { booking: { showtime: { locationId } }, ...(reference ? { reference } : { status }) },
      include: { booking: { include: {
        showtime: { include: { movie: { select: { title: true } } } },
        lines: { where: { kind: 'CONCESSION' } },
        payments: { include: { refunds: { where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSED'] } } } } },
      } } },
      orderBy: { booking: { createdAt: 'desc' } }, take: 100,
    });
    return rows.map((row) => ({
      reference: row.reference, status: row.status, collectedAt: row.collectedAt,
      bookingReference: row.booking.reference, bookingStatus: row.booking.status,
      movieTitle: row.booking.showtime.movie.title, startsAt: row.booking.showtime.startsAt,
      lines: row.booking.lines.map(({ name, quantity }) => ({ name, quantity })),
      refundReview: row.booking.payments.some((payment) => payment.refunds.length > 0),
    }));
  }

  async collect(locationId: string, reference: string, actorId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT b."id" FROM "Booking" b JOIN "ConcessionPickup" p ON p."bookingId" = b."id"
        JOIN "Showtime" s ON s."id" = b."showtimeId"
        WHERE p."reference" = ${reference} AND s."locationId" = ${locationId}::uuid FOR UPDATE OF b`;
      const pickup = await tx.concessionPickup.findFirst({
        where: { reference, booking: { showtime: { locationId } } },
        include: { booking: { include: { payments: { include: { refunds: {
          where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSED'] } },
        } } } } } },
      });
      const reason = !pickup ? 'NOT_FOUND' : pickup.status === 'COLLECTED' ? 'ALREADY_COLLECTED' :
        pickup.status !== 'PENDING' || pickup.booking.status !== 'CONFIRMED' ? 'CANCELLED' :
        pickup.booking.payments.some((payment) => payment.refunds.length) ? 'REFUND_REVIEW' : null;
      if (reason) {
        await tx.outboxEvent.create({ data: { aggregateType: 'Location', aggregateId: locationId,
          eventType: 'pickup.exception', payload: { reference, reason, actorId } } });
        return { reason };
      }
      const changed = await tx.concessionPickup.updateMany({
        where: { id: pickup!.id, status: 'PENDING' },
        data: { status: 'COLLECTED', collectedAt: new Date(), collectedById: actorId },
      });
      if (!changed.count) throw new ConflictException('Pickup status changed');
      return { reference, status: 'COLLECTED' };
    });
    if ('reason' in result) {
      if (result.reason === 'NOT_FOUND') throw new NotFoundException('Pickup reference not found at this cinema');
      throw new ConflictException(result.reason === 'ALREADY_COLLECTED' ? 'This order was already collected.' :
        result.reason === 'REFUND_REVIEW' ? 'This order is under refund review.' : 'This pickup is cancelled.');
    }
    return result;
  }

  async metrics(locationId: string) {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const checkouts = await this.prisma.booking.count({ where: { cartId: { not: null }, createdAt: { gte: since }, showtime: { locationId } } });
    const confirmed = await this.prisma.booking.count({ where: { cartId: { not: null }, createdAt: { gte: since }, status: 'CONFIRMED', showtime: { locationId } } });
    const pendingPickups = await this.prisma.concessionPickup.count({ where: { status: 'PENDING', booking: { showtime: { locationId } } } });
    const collected = await this.prisma.concessionPickup.count({ where: { status: 'COLLECTED', collectedAt: { gte: since }, booking: { showtime: { locationId } } } });
    const exceptions = await this.prisma.outboxEvent.count({ where: { aggregateType: 'Location', aggregateId: locationId, eventType: 'pickup.exception', createdAt: { gte: since } } });
    const reviews = await this.prisma.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*) AS count FROM "OutboxEvent" e
        JOIN "Payment" p ON p."id"::text = e."aggregateId" JOIN "Booking" b ON b."id" = p."bookingId"
        JOIN "Showtime" s ON s."id" = b."showtimeId" WHERE s."locationId" = ${locationId}::uuid
        AND e."eventType" = 'payment.review_required' AND e."createdAt" >= ${since}`;
    return { since, checkouts, confirmed, pendingPickups, collected, exceptions, paymentReviews: Number(reviews[0]?.count ?? 0) };
  }
}
