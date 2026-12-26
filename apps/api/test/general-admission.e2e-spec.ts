import { randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { PrismaService } from '../src/database/prisma.service';
import { AdmissionBookingsService } from '../src/bookings/admission-bookings.service';
import { PaymentConfirmationService } from '../src/payments/payment-confirmation.service';
import { TicketsService } from '../src/tickets/tickets.service';
import { ShowtimesService } from '../src/showtimes/showtimes.service';
import type { AuthenticatedUser } from '@cinema/shared-types';
import { createTestApp } from './phase2-app.util';

jest.setTimeout(180_000);

describe('general admission', () => {
  let app: NestFastifyApplication;
  let db: PrismaService;
  let service: AdmissionBookingsService;
  let showtimeId: string;
  let capacity: number;
  let locationId: string;

  beforeAll(async () => {
    const test = await createTestApp();
    app = test.app;
    db = test.prisma;
    service = app.get(AdmissionBookingsService);
    const source = await db.showtime.findFirstOrThrow({ include: { screen: true, location: true } });
    capacity = source.screen.capacity;
    locationId = source.locationId;
    const startsAt = new Date(Date.now() + 900 * 86_400_000);
    const show = await db.showtime.create({ data: {
      movieId: source.movieId, screenId: source.screenId, locationId,
      layoutVersionId: source.layoutVersionId, startsAt, endsAt: new Date(startsAt.getTime() + 7_200_000),
    } });
    showtimeId = show.id;
    await db.showtimePrice.create({ data: { showtimeId, seatCategory: 'STANDARD', amountMinor: 5000, currency: source.location.currency } });
  });

  afterAll(async () => {
    if (!db || !showtimeId) return;
    const bookings = await db.booking.findMany({ where: { showtimeId }, select: { id: true } });
    const ids = bookings.map((b) => b.id);
    const payments = await db.payment.findMany({ where: { bookingId: { in: ids } }, select: { id: true } });
    const paymentIds = payments.map((p) => p.id);
    await db.outboxEvent.deleteMany({ where: { aggregateId: { in: [...ids, ...paymentIds] } } });
    await db.paymentEvent.deleteMany({ where: { paymentId: { in: paymentIds } } });
    await db.ticket.deleteMany({ where: { bookingId: { in: ids } } });
    await db.payment.deleteMany({ where: { id: { in: paymentIds } } });
    await db.booking.deleteMany({ where: { id: { in: ids } } });
    await db.showtimePrice.deleteMany({ where: { showtimeId } });
    await db.showtime.delete({ where: { id: showtimeId } });
    await app.close();
  });

  it('issues one room-only ticket per admission without seat holds', async () => {
    const token = randomUUID() + randomUUID();
    const booking = await service.create({ showtimeId, quantity: 2, guestToken: token,
      email: 'admission@example.com', firstName: 'Test', lastName: 'Guest' }, randomUUID());
    expect(booking.holdId).toBeNull();
    const payment = await db.payment.create({ data: { bookingId: booking.id, reference: `pay-${randomUUID()}`,
      provider: 'PAYSTACK', amountMinor: booking.totalMinor, currency: booking.currency } });
    const result = { reference: payment.reference, amountMinor: payment.amountMinor, currency: payment.currency, status: 'SUCCESS' as const };
    const confirmation = app.get(PaymentConfirmationService);
    await Promise.all([confirmation.apply(result), confirmation.apply(result)]);
    const tickets = await db.ticket.findMany({ where: { bookingId: booking.id } });
    expect(tickets).toHaveLength(2);
    expect(tickets.every((ticket) => ticket.bookingSeatId === null)).toBe(true);
    const scanner = app.get(TicketsService);
    const scans = await Promise.allSettled([scanner.use(tickets[0].reference, locationId), scanner.use(tickets[0].reference, locationId)]);
    expect(scans.filter((scan) => scan.status === 'fulfilled')).toHaveLength(1);
  });

  it('does not oversell the remaining capacity under concurrent requests', async () => {
    const allocated = await db.booking.aggregate({ where: { showtimeId, status: 'CONFIRMED' }, _sum: { quantity: true } });
    const remaining = capacity - (allocated._sum.quantity ?? 0);
    expect(remaining).toBeGreaterThan(0);
    if (remaining > 1) await db.booking.create({ data: {
      reference: `HC-${randomUUID().replace(/-/g, '').slice(0, 16)}`, idempotencyKey: randomUUID(), showtimeId,
      quantity: remaining - 1, status: 'CONFIRMED', email: 'fixture@example.com', firstName: 'Test', lastName: 'Guest',
      currency: 'NGN', subtotalMinor: 1, totalMinor: 1, expiresAt: new Date(),
    } });
    const attempts = await Promise.allSettled(Array.from({ length: 4 }, () => service.create({
      showtimeId, quantity: 1, guestToken: randomUUID() + randomUUID(),
      email: 'admission@example.com', firstName: 'Test', lastName: 'Guest',
    }, randomUUID())));
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1);
  });

  it('creates a showtime for a room without a seat layout', async () => {
    const source = await db.showtime.findUniqueOrThrow({ where: { id: showtimeId } });
    const room = await db.screen.create({ data: {
      locationId, name: `Admission room ${randomUUID().slice(0, 8)}`, number: 999999,
      capacity: 80,
    } });
    try {
      const principal = { id: (await db.user.findFirstOrThrow()).id, isSuperAdmin: true } as AuthenticatedUser;
      const show = await app.get(ShowtimesService).create({
        movieId: source.movieId, locationId, screenId: room.id,
        startsAt: new Date(Date.now() + 950 * 86_400_000).toISOString(),
        prices: [{ seatCategory: 'STANDARD', amountMinor: 5000, currency: 'NGN', isOverride: true }],
      }, principal);
      expect(show.layoutVersionId).toBeNull();
      expect(await db.screeningSeat.count({ where: { showtimeId: show.id } })).toBe(0);
      await db.showtime.delete({ where: { id: show.id } });
    } finally {
      await db.screen.delete({ where: { id: room.id } });
    }
  });
});
