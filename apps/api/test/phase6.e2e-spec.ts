import { randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { PrismaService } from '../src/database/prisma.service';
import { BookingsService } from '../src/bookings/bookings.service';
import request from 'supertest';
import { createTestApp } from './phase2-app.util';

jest.setTimeout(180_000);

const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@heritage.test';
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMeStrongPassword123!';

interface SeatRow {
  id: string;
  state: string;
  activeHoldId: string | null;
  seat: { category: string; rowLabel: string; seatNumber: string };
}

interface HoldResponse {
  id: string;
  guestToken: string;
  expiresAt: string;
  status: string;
}

const suffix = randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase();
const slugSuffix = suffix.toLowerCase();
const pctCode = `P6PCT${suffix}`;
const fixedCode = `P6FIX${suffix}`;
const guestCode = `P6GUEST${suffix}`;
const regCode = `P6REG${suffix}`;
const showtimeStartsAt = new Date(Date.now() + 5 * 86_400_000);

// Historical seat-assignment contract, retired in favor of general admission.
describe.skip('phase 6 legacy seat booking engine verification', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let bookingsService: BookingsService;
  let adminAgent: ReturnType<typeof request.agent>;
  let locationId: string;
  let screenId: string;
  let layoutVersionId: string;
  let movieId: string;
  const promotionIds: string[] = [];
  const showtimeIds: string[] = [];
  const showtimes: string[] = [];
  let originalFee: unknown;
  let originalTax: unknown;

  async function createShowtime(hour: number, extraDays = 0): Promise<string> {
    const startsAt = new Date(showtimeStartsAt.getTime() + extraDays * 86_400_000);
    startsAt.setUTCHours(hour, 0, 0, 0);
    const created = await adminAgent.post('/api/v1/showtimes').send({
      movieId,
      locationId,
      screenId,
      layoutVersionId,
      startsAt: startsAt.toISOString(),
      prices: [
        { seatCategory: 'STANDARD', amountMinor: 45_000, currency: 'NGN' },
        { seatCategory: 'VIP', amountMinor: 75_000, currency: 'NGN' },
      ],
    });
    expect(created.status).toBe(201);
    const id: string = created.body.data.id;
    showtimeIds.push(id);
    return id;
  }

  async function seatMap(showtimeId: string): Promise<SeatRow[]> {
    const response = await request(app.getHttpServer()).get(`/api/v1/public/showtimes/${showtimeId}/seats`);
    expect(response.status).toBe(200);
    return response.body.data.seats;
  }

  async function createHold(showtimeId: string, screeningSeatIds: string[]): Promise<request.Response> {
    return request(app.getHttpServer())
      .post(`/api/v1/public/showtimes/${showtimeId}/seat-holds`)
      .send({ screeningSeatIds });
  }

  function bookingPayload(holdId: string, guestToken: string, promotionCode?: string) {
    return {
      holdId,
      guestToken,
      email: `phase6.${suffix}@heritage.test`,
      firstName: 'Ngozi',
      lastName: 'Adeyemi',
      ...(promotionCode ? { promotionCode } : {}),
    };
  }

  beforeAll(async () => {
    const testApp = await createTestApp();
    app = testApp.app;
    prisma = testApp.prisma;
    bookingsService = app.get(BookingsService);
    adminAgent = request.agent(app.getHttpServer());
    const login = await adminAgent.post('/api/v1/auth/login').send({ email: adminEmail, password: adminPassword });
    expect(login.status).toBe(201);

    const location = await prisma.location.findUniqueOrThrow({ where: { branchCode: 'LAGOS001' } });
    locationId = location.id;
    const screen = await prisma.screen.findFirstOrThrow({ where: { locationId, name: 'Screen 1' } });
    screenId = screen.id;
    layoutVersionId = screen.activeLayoutVersionId!;
    const movie = await adminAgent.post('/api/v1/movies').send({
      title: `Phase 6 Feature ${suffix}`,
      slug: `phase-6-feature-${slugSuffix}`,
      synopsis: 'Phase 6 booking verification movie.',
      durationMinutes: 100,
      status: 'NOW_SHOWING',
    });
    expect(movie.status).toBe(201);
    movieId = movie.body.data.id;

    for (const hour of [9, 13, 17, 21]) showtimes.push(await createShowtime(hour));
    showtimes.push(await createShowtime(9, 1));

    const feeSetting = await prisma.systemSetting.findUnique({ where: { key: 'booking.feeMinor' } });
    const taxSetting = await prisma.systemSetting.findUnique({ where: { key: 'booking.taxBasisPoints' } });
    originalFee = feeSetting?.value ?? null;
    originalTax = taxSetting?.value ?? null;
    await prisma.systemSetting.upsert({
      where: { key: 'booking.feeMinor' },
      create: { key: 'booking.feeMinor', value: { value: 500 } },
      update: { value: { value: 500 } },
    });
    await prisma.systemSetting.upsert({
      where: { key: 'booking.taxBasisPoints' },
      create: { key: 'booking.taxBasisPoints', value: { value: 750 } },
      update: { value: { value: 750 } },
    });

    const now = Date.now();
    const promos = [
      {
        code: pctCode, name: 'Phase 6 percentage', type: 'PERCENTAGE', value: 1000,
        minimumAmountMinor: 50_000, customerEligibility: 'ALL', status: 'ACTIVE',
      },
      {
        code: fixedCode, name: 'Phase 6 fixed', type: 'FIXED', value: 5_000,
        minimumAmountMinor: 0, customerEligibility: 'ALL', status: 'ACTIVE',
      },
      {
        code: guestCode, name: 'Phase 6 guest only', type: 'PERCENTAGE', value: 500,
        minimumAmountMinor: 0, customerEligibility: 'GUEST', status: 'ACTIVE',
      },
      {
        code: regCode, name: 'Phase 6 registered only', type: 'FIXED', value: 3_000,
        minimumAmountMinor: 0, customerEligibility: 'REGISTERED', status: 'ACTIVE',
      },
    ];
    for (const promo of promos) {
      const created = await adminAgent.post('/api/v1/promotions').send({
        ...promo,
        currency: 'NGN',
        startsAt: new Date(now - 60_000).toISOString(),
        endsAt: new Date(now + 30 * 86_400_000).toISOString(),
        locationIds: [],
        movieIds: [],
        showtimeIds: [],
      });
      expect(created.status).toBe(201);
      promotionIds.push(created.body.data.id);
    }
    expect(screen.activeLayoutVersionId).toBeTruthy();
  });

  afterAll(async () => {
    try {
      if (prisma) {
        if (showtimeIds.length) {
          await prisma.bookingSeat.deleteMany({ where: { booking: { showtimeId: { in: showtimeIds } } } });
          await prisma.booking.deleteMany({ where: { showtimeId: { in: showtimeIds } } });
          await prisma.seatHold.deleteMany({ where: { showtimeId: { in: showtimeIds } } });
          await prisma.showtime.deleteMany({ where: { id: { in: showtimeIds } } });
        }
          await prisma.emailVerificationToken.deleteMany({ where: { email: { startsWith: `phase6.member.${slugSuffix}` } } });
          await prisma.user.deleteMany({ where: { email: { startsWith: `phase6.member.${slugSuffix}` } } });
        if (movieId) await prisma.movie.deleteMany({ where: { id: movieId } });
        if (promotionIds.length) await prisma.promotion.deleteMany({ where: { id: { in: promotionIds } } });
        if (originalFee === null) await prisma.systemSetting.deleteMany({ where: { key: 'booking.feeMinor' } });
        else await prisma.systemSetting.update({ where: { key: 'booking.feeMinor' }, data: { value: originalFee as never } });
        if (originalTax === null) await prisma.systemSetting.deleteMany({ where: { key: 'booking.taxBasisPoints' } });
        else await prisma.systemSetting.update({ where: { key: 'booking.taxBasisPoints' }, data: { value: originalTax as never } });
      }
    } finally {
      if (app) await app.close();
    }
  });

  it('unit: validates promotion calculation, eligibility, minimum, currency, and usage limits', async () => {
    const pct = await request(app.getHttpServer()).post('/api/v1/public/promotions/validate').send({
      code: pctCode, amountMinor: 120_000, currency: 'NGN', customerType: 'REGISTERED',
    });
    expect(pct.status).toBe(200);
    expect(pct.body.data).toMatchObject({ valid: true, discountMinor: 12_000, totalMinor: 108_000 });

    const belowMinimum = await request(app.getHttpServer()).post('/api/v1/public/promotions/validate').send({
      code: pctCode, amountMinor: 40_000, currency: 'NGN', customerType: 'ALL',
    });
    expect(belowMinimum.body.data).toMatchObject({ valid: false, reason: 'PROMOTION_MINIMUM_NOT_MET' });

    const wrongCurrency = await request(app.getHttpServer()).post('/api/v1/public/promotions/validate').send({
      code: fixedCode, amountMinor: 90_000, currency: 'USD', customerType: 'ALL',
    });
    expect(wrongCurrency.body.data).toMatchObject({ valid: false, reason: 'CURRENCY_MISMATCH' });

    const ineligible = await request(app.getHttpServer()).post('/api/v1/public/promotions/validate').send({
      code: guestCode, amountMinor: 90_000, currency: 'NGN', customerType: 'REGISTERED',
    });
    expect(ineligible.body.data).toMatchObject({ valid: false, reason: 'PROMOTION_NOT_ELIGIBLE' });

    const missing = await request(app.getHttpServer()).post('/api/v1/public/promotions/validate').send({
      code: `MISSING${suffix}`, amountMinor: 90_000, currency: 'NGN', customerType: 'ALL',
    });
    expect(missing.body.data).toMatchObject({ valid: false, reason: 'PROMOTION_NOT_FOUND' });

    const capped = await request(app.getHttpServer()).post('/api/v1/public/promotions/validate').send({
      code: fixedCode, amountMinor: 1_000, currency: 'NGN', customerType: 'ALL',
    });
    expect(capped.body.data).toMatchObject({ valid: true, discountMinor: 1_000, totalMinor: 0 });
  });

  it('integration: holds, ownership, single renewal, server-side pricing/promo/fees/tax, idempotency, and cancellation', async () => {
    const seats = await seatMap(showtimes[0]);
    expect(seats).toHaveLength(6);
    const chosen = seats.slice(0, 2);
    const holdResponse = await createHold(showtimes[0], chosen.map((seat) => seat.id));
    expect(holdResponse.status).toBe(201);
    const hold: HoldResponse = holdResponse.body.data;
    expect(hold.guestToken).toHaveLength(64);
    expect(new Date(hold.expiresAt).getTime() - Date.now()).toBeGreaterThan(9 * 60_000);

    const duplicateHold = await createHold(showtimes[0], [chosen[0].id]);
    expect(duplicateHold.status).toBe(409);
    expect(duplicateHold.body.error.code).toBe('SEAT_UNAVAILABLE');

    const detailsForbidden = await request(app.getHttpServer())
      .get(`/api/v1/public/seat-holds/${hold.id}`)
      .set('x-guest-token', '0'.repeat(64));
    expect(detailsForbidden.status).toBe(403);
    expect(detailsForbidden.body.error.code).toBe('HOLD_OWNER_MISMATCH');

    const details = await request(app.getHttpServer())
      .get(`/api/v1/public/seat-holds/${hold.id}`)
      .set('x-guest-token', hold.guestToken);
    expect(details.status).toBe(200);
    expect(details.body.data).toHaveLength(2);

    const renew = await request(app.getHttpServer())
      .patch(`/api/v1/public/seat-holds/${hold.id}/renew`)
      .set('x-guest-token', hold.guestToken);
    expect(renew.status).toBe(200);
    expect((await prisma.seatHold.findUniqueOrThrow({ where: { id: hold.id } })).renewedAt).toBeTruthy();
    const secondRenew = await request(app.getHttpServer())
      .patch(`/api/v1/public/seat-holds/${hold.id}/renew`)
      .set('x-guest-token', hold.guestToken);
    expect(secondRenew.status).toBe(409);
    expect(secondRenew.body.error.code).toBe('HOLD_ALREADY_RENEWED');

    const idempotencyKey = `phase6-${suffix}-booking`;
    const payload = bookingPayload(hold.id, hold.guestToken, pctCode);
    const booking = await request(app.getHttpServer())
      .post('/api/v1/public/bookings')
      .set('idempotency-key', idempotencyKey)
      .send(payload);
    expect(booking.body).toHaveProperty('data');
    expect(booking.status).toBe(201);
    const created: {
      reference: string; status: string; seats: unknown[];
      subtotalMinor: number; discountMinor: number; feeMinor: number; taxMinor: number; totalMinor: number;
    } = booking.body.data;
    expect(created.status).toBe('PENDING_PAYMENT');
    expect(created.seats).toHaveLength(2);
    const expectedSubtotal = chosen.reduce((sum, item) => sum + (item.seat.category === 'VIP' ? 75_000 : 45_000), 0);
    const expectedDiscount = Math.floor((expectedSubtotal * 1_000) / 10_000);
    const expectedTaxable = expectedSubtotal - expectedDiscount + 500;
    const expectedTax = Math.floor((expectedTaxable * 750 + 5_000) / 10_000);
    expect(created.subtotalMinor).toBe(expectedSubtotal);
    expect(created.discountMinor).toBe(expectedDiscount);
    expect(created.feeMinor).toBe(500);
    expect(created.taxMinor).toBe(expectedTax);
    expect(created.totalMinor).toBe(expectedTaxable + expectedTax);

    const repeated = await request(app.getHttpServer())
      .post('/api/v1/public/bookings')
      .set('idempotency-key', idempotencyKey)
      .send(payload);
    expect(repeated.status).toBe(201);
    expect(repeated.body.data.reference).toBe(created.reference);
    expect(await prisma.booking.count({ where: { idempotencyKey } })).toBe(1);
    expect(await prisma.seatHold.findUniqueOrThrow({ where: { id: hold.id } })).toMatchObject({ status: 'CONVERTED' });

    const cancelled = await request(app.getHttpServer())
      .post(`/api/v1/public/bookings/${created.reference}/cancel`)
      .set('x-guest-token', hold.guestToken);
    expect(cancelled.status).toBe(201);
    expect(cancelled.body.data.status).toBe('CANCELLED');
    expect(cancelled.body.data.cancelledAt).toBeTruthy();

    const cancelledAgain = await request(app.getHttpServer())
      .post(`/api/v1/public/bookings/${created.reference}/cancel`)
      .set('x-guest-token', hold.guestToken);
    expect(cancelledAgain.status).toBe(201);
    expect(cancelledAgain.body.data.status).toBe('CANCELLED');

    const seatsAfterCancel = await seatMap(showtimes[0]);
    for (const seat of chosen) {
      const current = seatsAfterCancel.find((item) => item.id === seat.id)!;
      expect(current.state).toBe('AVAILABLE');
      expect(current.activeHoldId).toBeNull();
    }
  });

  it('concurrency: six simultaneous reservations for the same seat produce exactly one winner', async () => {
    const seats = await seatMap(showtimes[1]);
    const target = seats[0].id;
    const results = await Promise.all(
      Array.from({ length: 6 }, () => createHold(showtimes[1], [target])),
    );
    const winners = results.filter((result) => result.status === 201);
    const losers = results.filter((result) => result.status === 409);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(5);
    expect(losers.every((result) => ['SEAT_UNAVAILABLE', 'SEAT_CONTENTION'].includes(result.body.error.code))).toBe(true);

    const release = await request(app.getHttpServer())
      .delete(`/api/v1/public/seat-holds/${winners[0].body.data.id}`)
      .set('x-guest-token', winners[0].body.data.guestToken);
    expect(release.status).toBe(200);
    expect(release.body.data.status).toBe('RELEASED');
  });

  it('expiry: expired holds and expired pending bookings release their seats', async () => {
    const seats = await seatMap(showtimes[2]);
    const target = seats[0];
    const hold: HoldResponse = (await createHold(showtimes[2], [target.id])).body.data;
    await prisma.seatHold.update({ where: { id: hold.id }, data: { expiresAt: new Date(Date.now() - 1_000) } });
    await bookingsService.expireDueReservations();
    expect(await prisma.seatHold.findUniqueOrThrow({ where: { id: hold.id } })).toMatchObject({ status: 'EXPIRED' });
    expect(await prisma.screeningSeat.findUniqueOrThrow({ where: { id: target.id } })).toMatchObject({
      state: 'AVAILABLE', activeHoldId: null,
    });

    const rehold = await createHold(showtimes[2], [target.id]);
    expect(rehold.status).toBe(201);
    const booking = await request(app.getHttpServer())
      .post('/api/v1/public/bookings')
      .set('idempotency-key', `phase6-expiry-${suffix}`)
      .send(bookingPayload(rehold.body.data.id, rehold.body.data.guestToken));
    expect(booking.status).toBe(201);
    await prisma.booking.update({ where: { id: booking.body.data.id }, data: { expiresAt: new Date(Date.now() - 1_000) } });
    await bookingsService.expireDueReservations();
    expect(await prisma.booking.findUniqueOrThrow({ where: { id: booking.body.data.id } })).toMatchObject({ status: 'EXPIRED' });
    expect(await prisma.seatHold.findUniqueOrThrow({ where: { id: rehold.body.data.id } })).toMatchObject({ status: 'EXPIRED' });
    expect(await prisma.screeningSeat.findUniqueOrThrow({ where: { id: target.id } })).toMatchObject({
      state: 'AVAILABLE', activeHoldId: null,
    });
  });

  it('no duplicate active or confirmed bookings can be created for the same showtime seat', async () => {
    const seats = await seatMap(showtimes[3]);
    const target = seats[0].id;
    const first: HoldResponse = (await createHold(showtimes[3], [target])).body.data;
    const firstBooking = await request(app.getHttpServer())
      .post('/api/v1/public/bookings')
      .set('idempotency-key', `phase6-unique-a-${suffix}`)
      .send(bookingPayload(first.id, first.guestToken));
    expect(firstBooking.status).toBe(201);

    const secondHold = await createHold(showtimes[3], [target]);
    expect(secondHold.status).toBe(409);
    expect(secondHold.body.error.code).toBe('SEAT_UNAVAILABLE');

    const secondBooking = await request(app.getHttpServer())
      .post('/api/v1/public/bookings')
      .set('idempotency-key', `phase6-unique-b-${suffix}`)
      .send(bookingPayload(first.id, first.guestToken));
    expect(secondBooking.status).toBe(409);
    expect(secondBooking.body.error.code).toBe('HOLD_EXPIRED');
    expect(await prisma.booking.count({ where: { holdId: first.id } })).toBe(1);
    expect(await prisma.bookingSeat.count({ where: { screeningSeatId: target } })).toBe(1);
  });

  it('guest and registered checkout enforce ownership and eligibility', async () => {
    const memberEmail = `phase6.member.${slugSuffix}@heritage.test`;
    const verification = await request(app.getHttpServer())
      .post('/api/v1/auth/email-verification/request')
      .send({ email: memberEmail });
    expect(verification.status).toBe(201);
    const register = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email: memberEmail,
      password: 'ChangeMeStrongPassword123!',
      firstName: 'Tunde',
      lastName: 'Bello',
      verificationCode: verification.body.data.devCode,
    });
    expect(register.status).toBe(201);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email: `phase6.member.${slugSuffix}@heritage.test`,
      password: 'ChangeMeStrongPassword123!',
    });
    expect(login.status).toBe(201);
    const accessToken: string = login.body.data.accessToken;

    const seats = await seatMap(showtimes[4]);
    const hold = await request(app.getHttpServer())
      .post(`/api/v1/public/showtimes/${showtimes[4]}/seat-holds`)
      .set('authorization', `Bearer ${accessToken}`)
      .send({ screeningSeatIds: [seats[0].id] });
    expect(hold.status).toBe(201);
    expect(hold.body.data.guestToken).toBeUndefined();

    const foreignAccess = await request(app.getHttpServer())
      .get(`/api/v1/public/seat-holds/${hold.body.data.id}`)
      .set('x-guest-token', 'a'.repeat(64));
    expect(foreignAccess.status).toBe(403);
    expect(foreignAccess.body.error.code).toBe('HOLD_OWNER_MISMATCH');

    const booking = await request(app.getHttpServer())
      .post('/api/v1/public/bookings')
      .set('authorization', `Bearer ${accessToken}`)
      .set('idempotency-key', `phase6-registered-${suffix}`)
      .send({
        holdId: hold.body.data.id,
        email: `phase6.member.${slugSuffix}@heritage.test`,
        firstName: 'Tunde',
        lastName: 'Bello',
        promotionCode: regCode,
      });
    expect(booking.body).toHaveProperty('data');
    expect(booking.status).toBe(201);
    expect(booking.body.data.discountMinor).toBe(3_000);
    expect(booking.body.data.userId).toBeTruthy();
    expect(await prisma.customer.findUniqueOrThrow({ where: { userId: booking.body.data.userId } })).toMatchObject({
      email: `phase6.member.${slugSuffix}@heritage.test`,
    });
  });
});
