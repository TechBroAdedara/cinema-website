import { randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { PrismaService } from '../src/database/prisma.service';
import { PaymentConfirmationService } from '../src/payments/payment-confirmation.service';
import { TicketsService } from '../src/tickets/tickets.service';
import { createTestApp } from './phase2-app.util';

jest.setTimeout(180_000);

describe('Phase 7 database transactions', () => {
  let app: NestFastifyApplication;
  let db: PrismaService;
  let confirmation: PaymentConfirmationService;
  let tickets: TicketsService;
  const fixtures: { showtimeId: string; bookingId: string; holdId: string; paymentId: string }[] = [];

  beforeAll(async () => {
    const test = await createTestApp();
    app = test.app;
    db = test.prisma;
    confirmation = app.get(PaymentConfirmationService);
    tickets = app.get(TicketsService);
  });

  async function fixture(expired = false) {
    const source = await db.showtime.findFirstOrThrow({ where: { screeningSeats: { some: {} } }, include: { screeningSeats: { take: 1 } } });
    const seat = source.screeningSeats[0];
    if (!seat) throw new Error('Seed a showtime with seats first');
    const startsAt = new Date(Date.now() + (400 + fixtures.length) * 86_400_000);
    const showtime = await db.showtime.create({ data: {
      movieId: source.movieId, locationId: source.locationId, screenId: source.screenId,
      layoutVersionId: source.layoutVersionId, startsAt, endsAt: new Date(startsAt.getTime() + 7_200_000),
    } });
    const screeningSeat = await db.screeningSeat.create({ data: {
      showtimeId: showtime.id, seatId: seat.seatId, layoutVersionId: source.layoutVersionId, state: 'HELD',
    } });
    const hold = await db.seatHold.create({ data: {
      showtimeId: showtime.id, seatIds: [screeningSeat.id], status: 'CONVERTED',
      expiresAt: new Date(Date.now() + (expired ? -60_000 : 600_000)),
    } });
    await db.screeningSeat.update({ where: { id: screeningSeat.id }, data: { activeHoldId: hold.id } });
    const booking = await db.booking.create({ data: {
      reference: `HC-${randomUUID().replace(/-/g, '').slice(0, 16)}`, idempotencyKey: randomUUID(), holdId: hold.id, showtimeId: showtime.id,
      email: 'phase7@example.com', firstName: 'Test', lastName: 'Guest', currency: 'NGN',
      subtotalMinor: 5000, totalMinor: 5000, expiresAt: hold.expiresAt,
      seats: { create: { screeningSeatId: screeningSeat.id, seatId: seat.seatId,
        rowLabel: 'A', seatNumber: '1', category: 'STANDARD', unitAmountMinor: 5000, currency: 'NGN' } },
    } });
    const payment = await db.payment.create({ data: {
      bookingId: booking.id, reference: `pay-${randomUUID()}`, provider: 'PAYSTACK', amountMinor: 5000, currency: 'NGN',
    } });
    fixtures.push({ showtimeId: showtime.id, bookingId: booking.id, holdId: hold.id, paymentId: payment.id });
    return { payment, booking, locationId: source.locationId };
  }

  afterAll(async () => {
    if (!db) return;
    for (const f of fixtures) {
      await db.outboxEvent.deleteMany({ where: { aggregateId: { in: [f.bookingId, f.paymentId] } } });
      await db.paymentEvent.deleteMany({ where: { paymentId: f.paymentId } });
      await db.payment.delete({ where: { id: f.paymentId } });
      await db.ticket.deleteMany({ where: { bookingSeat: { bookingId: f.bookingId } } });
      await db.bookingSeat.deleteMany({ where: { bookingId: f.bookingId } });
      await db.booking.delete({ where: { id: f.bookingId } });
      await db.seatHold.delete({ where: { id: f.holdId } });
      await db.screeningSeat.deleteMany({ where: { showtimeId: f.showtimeId } });
      await db.showtime.delete({ where: { id: f.showtimeId } });
    }
    await app.close();
  });

  it('confirms once and permits only one simultaneous scan', async () => {
    const { payment, booking, locationId } = await fixture();
    const result = { reference: payment.reference, amountMinor: 5000, currency: 'NGN', status: 'SUCCESS' as const };
    await Promise.all(Array.from({ length: 4 }, () => confirmation.apply(result)));
    await confirmation.apply({ ...result, status: 'FAILED' });
    const issued = await db.ticket.findMany({ where: { bookingSeat: { bookingId: booking.id } } });
    expect(issued).toHaveLength(1);
    expect(await db.outboxEvent.count({ where: { aggregateId: booking.id, eventType: 'booking.confirmed' } })).toBe(1);
    const scans = await Promise.allSettled([tickets.use(issued[0].reference, locationId), tickets.use(issued[0].reference, locationId)]);
    expect(scans.filter((scan) => scan.status === 'fulfilled')).toHaveLength(1);
  });

  it('queues review for payment after expiry', async () => {
    const { payment, booking } = await fixture(true);
    const result = await confirmation.apply({ reference: payment.reference, amountMinor: 5000, currency: 'NGN', status: 'SUCCESS' });
    expect(result).toMatchObject({ confirmation: 'REVIEW_REQUIRED' });
    expect(await db.ticket.count({ where: { bookingSeat: { bookingId: booking.id } } })).toBe(0);
  });
});
