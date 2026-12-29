import { randomBytes, randomUUID } from 'node:crypto';
import { PrismaClient } from '@cinema/database';
import type { PrismaService } from '../src/database/prisma.service';
import { CartsService } from '../src/carts/carts.service';
import { PromotionsService } from '../src/promotions/promotions.service';
import { AdmissionBookingsService } from '../src/bookings/admission-bookings.service';
import { BookingsService } from '../src/bookings/bookings.service';
import type { RedisService } from '../src/redis/redis.service';
import { PaymentConfirmationService } from '../src/payments/payment-confirmation.service';
import { PickupsService } from '../src/concessions/pickups.service';
import { RefundsService } from '../src/payments/refunds.service';
import type { PaymentsService } from '../src/payments/payments.service';
import type { PaymentProvider } from '../src/payments/payment-provider';
import type { TicketTokenService } from '../src/tickets/ticket-token.service';

// Opt in with a disposable, migrated PostgreSQL database.
const suite = process.env.PHASE3_DATABASE_URL ? describe : describe.skip;
suite('Cart checkout integration', () => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.PHASE3_DATABASE_URL ?? 'postgresql://localhost/unused' } } });
  const prisma = db as unknown as PrismaService;
  const promotions = new PromotionsService(prisma);
  const carts = new CartsService(prisma, promotions);
  const admissions = new AdmissionBookingsService(prisma, promotions);
  const payments = new PaymentConfirmationService(prisma, { newNonce: () => randomBytes(12).toString('base64url') } as unknown as TicketTokenService);
  const pickups = new PickupsService(prisma);
  const refunds = new RefundsService(prisma, {} as PaymentsService, {
    refund: jest.fn().mockResolvedValue({ id: 'test-refund', processed: true }),
  } as unknown as PaymentProvider);
  let locationId: string | undefined;
  let screenId: string | undefined;
  const showIds: string[] = [];
  let itemId: string | undefined;
  const cartIds: string[] = [];

  afterAll(async () => {
    try {
      if (showIds.length) {
        const bookings = await db.booking.findMany({ where: { showtimeId: { in: showIds } }, select: { id: true } });
        const ids = bookings.map((b) => b.id);
        const payments = await db.payment.findMany({ where: { bookingId: { in: ids } }, select: { id: true } });
        const paymentIds = payments.map((p) => p.id);
        await db.outboxEvent.deleteMany({ where: { aggregateId: { in: [...ids, ...paymentIds] } } });
        await db.paymentEvent.deleteMany({ where: { paymentId: { in: paymentIds } } });
        await db.refund.deleteMany({ where: { paymentId: { in: paymentIds } } });
        await db.payment.deleteMany({ where: { bookingId: { in: ids } } });
        await db.ticket.deleteMany({ where: { bookingId: { in: ids } } });
        await db.concessionPickup.deleteMany({ where: { bookingId: { in: ids } } });
        await db.concessionReservation.deleteMany({ where: { bookingId: { in: ids } } });
        await db.bookingLine.deleteMany({ where: { bookingId: { in: ids } } });
        await db.booking.deleteMany({ where: { id: { in: ids } } });
      }
      await db.cart.deleteMany({ where: { id: { in: cartIds } } });
      if (itemId) await db.concessionItem.delete({ where: { id: itemId } });
      if (showIds.length) await db.showtime.deleteMany({ where: { id: { in: showIds } } });
      if (screenId) await db.screen.delete({ where: { id: screenId } });
      if (locationId) {
        await db.outboxEvent.deleteMany({ where: { aggregateType: 'Location', aggregateId: locationId } });
        await db.location.delete({ where: { id: locationId } });
      }
    } finally { await db.$disconnect(); }
  }, 30_000);

  it('serializes capacity, releases cancellation, and confirms a paid cart once', async () => {
    const location = await db.location.create({ data: { name: 'Pickup test', branchCode: randomBytes(8).toString('hex').toUpperCase(),
      streetAddress: 'Test address', city: 'Lagos', state: 'Lagos', phone: '08010000000', email: 'test@example.com',
      concessionOrderingEnabled: true } });
    locationId = location.id;
    const movie = await db.movie.findFirstOrThrow();
    const screen = await db.screen.create({ data: { locationId: location.id, name: randomUUID(),
      number: Math.floor(1_000_000 + Math.random() * 1_000_000), capacity: 1 } });
    screenId = screen.id;
    const startsAt = new Date(Date.now() + 86_400_000);
    const show = await db.showtime.create({ data: { locationId: location.id, movieId: movie.id, screenId,
      startsAt, endsAt: new Date(startsAt.getTime() + 7_200_000),
      prices: { create: { seatCategory: 'STANDARD', amountMinor: 5000, currency: location.currency } } } });
    showIds.push(show.id);
    const secondShow = await db.showtime.create({ data: { locationId: location.id, movieId: movie.id, screenId,
      startsAt: new Date(startsAt.getTime() + 10_800_000), endsAt: new Date(startsAt.getTime() + 18_000_000),
      prices: { create: { seatCategory: 'STANDARD', amountMinor: 5000, currency: location.currency } } } });
    showIds.push(secondShow.id);
    const item = await db.concessionItem.create({ data: { locationId: location.id, sku: randomUUID(),
      name: 'Test popcorn', category: 'POPCORN', amountMinor: 2000, currency: location.currency, isAvailable: true, stockLimit: 2 } });
    itemId = item.id;
    const drafts = await Promise.all(showIds.map((showtimeId) => carts.create({ showtimeId, quantity: 1 })));
    cartIds.push(...drafts.map((d) => d.cart.id));
    const quotes = await Promise.all(drafts.map((d) => carts.update(d.cart.id,
      { version: d.cart.version, items: [{ itemId: item.id, quantity: 2 }] }, d.guestToken)));
    const contact = { firstName: 'Test', lastName: 'Customer', email: 'test@example.com' };
    const keys = drafts.map(() => randomUUID());
    const attempts = await Promise.allSettled(quotes.map((q, i) => carts.checkout(q.id,
      { ...contact, version: q.version, quoteKey: q.quoteKey }, keys[i], drafts[i].guestToken)));
    expect(attempts.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const winner = attempts.findIndex((r) => r.status === 'fulfilled');
    const first = await carts.checkout(quotes[winner].id, { ...contact, version: quotes[winner].version,
      quoteKey: quotes[winner].quoteKey }, keys[winner], drafts[winner].guestToken);
    const firstRecord = await db.booking.findUniqueOrThrow({ where: { reference: first.reference } });
    const capacityDraft = await carts.create({ showtimeId: showIds[winner], quantity: 1 });
    cartIds.push(capacityDraft.cart.id);
    await expect(carts.checkout(capacityDraft.cart.id, { ...contact, version: capacityDraft.cart.version,
      quoteKey: capacityDraft.cart.quoteKey }, randomUUID(), capacityDraft.guestToken)).rejects.toThrow();
    const late = await db.payment.create({ data: { bookingId: firstRecord.id, reference: `test-${randomUUID()}`,
      provider: 'PAYSTACK', amountMinor: firstRecord.totalMinor, currency: firstRecord.currency } });
    await admissions.cancel(first.reference, drafts[winner].guestToken);
    expect(await payments.apply({ reference: late.reference, amountMinor: late.amountMinor,
      currency: late.currency, status: 'SUCCESS' })).toMatchObject({ confirmation: 'REVIEW_REQUIRED' });
    expect(await db.ticket.count({ where: { bookingId: firstRecord.id } })).toBe(0);
    const loser = 1 - winner;
    const next = await carts.get(quotes[loser].id, drafts[loser].guestToken);
    const booking = await carts.checkout(next.id, { ...contact, version: next.version, quoteKey: next.quoteKey },
      keys[loser], drafts[loser].guestToken);
    const record = await db.booking.findUniqueOrThrow({ where: { reference: booking.reference } });
    const payment = await db.payment.create({ data: { bookingId: record.id, reference: `test-${randomUUID()}`,
      provider: 'PAYSTACK', amountMinor: record.totalMinor, currency: record.currency } });
    const result = { reference: payment.reference, amountMinor: payment.amountMinor, currency: payment.currency, status: 'SUCCESS' as const };
    await payments.apply(result);
    await payments.apply(result);
    expect(await db.ticket.count({ where: { bookingId: record.id } })).toBe(1);
    expect(await db.concessionPickup.count({ where: { bookingId: record.id } })).toBe(1);
    expect(await db.bookingLine.count({ where: { bookingId: record.id } })).toBe(2);
    expect(await db.concessionReservation.findUniqueOrThrow({
      where: { bookingId_concessionItemId: { bookingId: record.id, concessionItemId: item.id } },
    })).toMatchObject({ status: 'SOLD', quantity: 2 });

    await db.concessionItem.update({ where: { id: item.id }, data: { stockLimit: 4 } });
    const draft = await carts.create({ showtimeId: showIds[winner], quantity: 1 });
    cartIds.push(draft.cart.id);
    const held = await carts.update(draft.cart.id, { version: draft.cart.version,
      items: [{ itemId: item.id, quantity: 2 }] }, draft.guestToken);
    const expiring = await carts.checkout(held.id, { ...contact, version: held.version, quoteKey: held.quoteKey },
      randomUUID(), draft.guestToken);
    const expiredRecord = await db.booking.update({ where: { reference: expiring.reference },
      data: { expiresAt: new Date(Date.now() - 1000) } });
    const lifecycle = new BookingsService(prisma, {} as RedisService, promotions) as unknown as {
      expireBooking(id: string, holdId: string | null, now: Date): Promise<void>;
    };
    await lifecycle.expireBooking(expiredRecord.id, null, new Date());
    expect(await db.concessionReservation.findUniqueOrThrow({
      where: { bookingId_concessionItemId: { bookingId: expiredRecord.id, concessionItemId: item.id } },
    })).toMatchObject({ status: 'RELEASED' });

    const pickup = await db.concessionPickup.findUniqueOrThrow({ where: { bookingId: record.id } });
    const refund = await db.refund.create({ data: { paymentId: payment.id, reference: randomUUID(),
      amountMinor: payment.amountMinor, currency: payment.currency, reason: 'Test review' } });
    const actor = randomUUID();
    await expect(pickups.collect(location.id, pickup.reference, actor)).rejects.toThrow('refund review');
    await refunds.review(refund.id, location.id, actor, false);
    const collections = await Promise.allSettled([
      pickups.collect(location.id, pickup.reference, actor), pickups.collect(location.id, pickup.reference, actor),
    ]);
    expect(collections.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const afterCollection = await db.refund.create({ data: { paymentId: payment.id, reference: randomUUID(),
      amountMinor: payment.amountMinor, currency: payment.currency, reason: 'Test collected refund' } });
    await expect(refunds.review(afterCollection.id, location.id, actor, true)).rejects.toThrow('manual refund review');
    expect(await pickups.metrics(location.id)).toMatchObject({ confirmed: 1, collected: 1, exceptions: 2, paymentReviews: 1 });

    const retryDraft = await carts.create({ showtimeId: showIds[winner], quantity: 1 });
    cartIds.push(retryDraft.cart.id);
    const retryQuote = await carts.update(retryDraft.cart.id, { version: retryDraft.cart.version,
      items: [{ itemId: item.id, quantity: 2 }] }, retryDraft.guestToken);
    const retryBooking = await carts.checkout(retryQuote.id, { ...contact, version: retryQuote.version,
      quoteKey: retryQuote.quoteKey }, randomUUID(), retryDraft.guestToken);
    const retryRecord = await db.booking.findUniqueOrThrow({ where: { reference: retryBooking.reference } });
    const retryPayment = await db.payment.create({ data: { bookingId: retryRecord.id, reference: `test-${randomUUID()}`,
      provider: 'PAYSTACK', amountMinor: retryRecord.totalMinor, currency: retryRecord.currency } });
    await payments.apply({ reference: retryPayment.reference, amountMinor: retryPayment.amountMinor,
      currency: retryPayment.currency, status: 'SUCCESS' });
    const retryRefund = await db.refund.create({ data: { paymentId: retryPayment.id, reference: randomUUID(),
      amountMinor: retryPayment.amountMinor, currency: retryPayment.currency, reason: 'Test approved refund' } });
    await refunds.review(retryRefund.id, location.id, actor, true);
    expect(await db.concessionPickup.findUniqueOrThrow({ where: { bookingId: retryRecord.id } })).toMatchObject({ status: 'CANCELLED' });
    expect(await db.concessionReservation.findUniqueOrThrow({
      where: { bookingId_concessionItemId: { bookingId: retryRecord.id, concessionItemId: item.id } },
    })).toMatchObject({ status: 'RELEASED' });
  }, 60_000);
});
