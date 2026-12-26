import { createHmac, randomUUID } from 'node:crypto';
import cookie from '@fastify/cookie';
import type { FastifyCookieOptions } from '@fastify/cookie';
import type { FastifyPluginAsync } from 'fastify';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/all-exceptions.filter';
import { ApiResponseInterceptor } from '../src/common/api-response.interceptor';
import { PrismaService } from '../src/database/prisma.service';
import { PaymentProvider } from '../src/payments/payment-provider';
import { TicketTokenService } from '../src/tickets/ticket-token.service';
import { TicketsService } from '../src/tickets/tickets.service';

jest.setTimeout(180_000);

describe('Paystack webhook endpoint', () => {
  let app: NestFastifyApplication;
  let db: PrismaService;
  let verify: jest.Mock;
  let showtimeId: string;
  let locationId: string;
  const createdShowtimes: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PaymentProvider)
      .useValue({
        initialize: jest.fn(),
        verify: (verify = jest.fn()),
        refund: jest.fn(),
        refundStatus: jest.fn(),
      })
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), { rawBody: true });
    await app.register(cookie as unknown as FastifyPluginAsync<FastifyCookieOptions>, { secret: process.env.COOKIE_SECRET });
    app.setGlobalPrefix('api/v1', { exclude: ['health', 'health/ready'] });
    app.useGlobalInterceptors(new ApiResponseInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    db = app.get(PrismaService);

    const source = await db.showtime.findFirstOrThrow({ where: { screeningSeats: { some: {} } }, include: { screeningSeats: { take: 1 } } });
    locationId = source.locationId;
    const startsAt = new Date(Date.now() + 950 * 86_400_000);
    const show = await db.showtime.create({ data: {
      movieId: source.movieId, screenId: source.screenId, locationId,
      layoutVersionId: source.layoutVersionId, startsAt, endsAt: new Date(startsAt.getTime() + 7_200_000),
    } });
    showtimeId = show.id;
    createdShowtimes.push(showtimeId);
    await db.showtimePrice.create({ data: { showtimeId, seatCategory: 'STANDARD', amountMinor: 5000, currency: 'NGN' } });
  });

  afterAll(async () => {
    if (db) {
      const bookings = await db.booking.findMany({ where: { showtimeId: { in: createdShowtimes } }, select: { id: true } });
      const ids = bookings.map((b) => b.id);
      const payments = await db.payment.findMany({ where: { bookingId: { in: ids } }, select: { id: true } });
      const paymentIds = payments.map((p) => p.id);
      await db.outboxEvent.deleteMany({ where: { aggregateId: { in: [...ids, ...paymentIds] } } });
      await db.paymentEvent.deleteMany({ where: { paymentId: { in: paymentIds } } });
      await db.ticket.deleteMany({ where: { bookingId: { in: ids } } });
      await db.payment.deleteMany({ where: { id: { in: paymentIds } } });
      await db.booking.deleteMany({ where: { id: { in: ids } } });
      await db.showtimePrice.deleteMany({ where: { showtimeId: { in: createdShowtimes } } });
      await db.showtime.deleteMany({ where: { id: { in: createdShowtimes } } });
    }
    await app.close();
  });

  async function sendWebhook(payload: Record<string, unknown>, signature?: string) {
    const body = JSON.stringify(payload);
    const sig = signature ?? createHmac('sha512', process.env.PAYSTACK_SECRET_KEY!).update(body).digest('hex');
    return request(app.getHttpServer())
      .post('/api/v1/webhooks/paystack')
      .set('content-type', 'application/json')
      .set('x-paystack-signature', sig)
      .send(body);
  }

  async function bookingFixture(quantity = 1) {
    const booking = await db.booking.create({ data: {
      reference: `HC-${randomUUID().replace(/-/g, '').slice(0, 16)}`,
      idempotencyKey: randomUUID(), showtimeId, quantity,
      email: 'webhook@example.com', firstName: 'Test', lastName: 'Guest', currency: 'NGN',
      subtotalMinor: 5000 * quantity, totalMinor: 5000 * quantity, expiresAt: new Date(Date.now() + 600_000),
    } });
    const payment = await db.payment.create({ data: {
      bookingId: booking.id, reference: `pay-${randomUUID()}`, provider: 'PAYSTACK',
      amountMinor: booking.totalMinor, currency: 'NGN',
    } });
    return { booking, payment };
  }

  it('rejects an invalid signature', async () => {
    const { payment } = await bookingFixture();
    const response = await sendWebhook({ id: 1, event: 'charge.success', data: { reference: payment.reference } }, '0'.repeat(128));
    expect(response.statusCode).toBe(401);
  });

  it('confirms once for duplicate and out-of-order events and issues signed QR tokens', async () => {
    const { booking, payment } = await bookingFixture(2);
    verify.mockResolvedValue({ reference: payment.reference, amountMinor: payment.amountMinor, currency: 'NGN', status: 'SUCCESS' });

    const payload = { event: 'charge.success', data: { id: 555, reference: payment.reference } };
    expect((await sendWebhook({ ...payload, id: 100 })).statusCode).toBe(200);
    expect(verify).toHaveBeenCalledTimes(1);

    const [duplicate, replay, lateFailure] = await Promise.all([
      sendWebhook({ ...payload, id: 101 }),
      sendWebhook({ ...payload, id: 100 }),
      sendWebhook({ event: 'charge.failed', data: { reference: payment.reference }, id: 99 }),
    ]);
    expect([duplicate.statusCode, replay.statusCode, lateFailure.statusCode]).toEqual([200, 200, 200]);
    expect(verify).toHaveBeenCalledTimes(1);

    const tickets = await db.ticket.findMany({ where: { bookingId: booking.id } });
    expect(tickets).toHaveLength(2);
    expect(tickets.every((ticket) => Boolean(ticket.tokenNonce))).toBe(true);
    const events = await db.paymentEvent.findMany({ where: { paymentId: payment.id } });
    expect(events.map((event) => event.status).sort()).toEqual(['PROCESSED', 'PROCESSED']);

    const tokens = app.get(TicketTokenService);
    const scanner = app.get(TicketsService);
    const token = tokens.issue(tickets[0].tokenNonce!);
    expect(token.length).toBeLessThanOrEqual(32);
    await expect(scanner.use(token, locationId)).resolves.toMatchObject({ status: 'USED' });
    await expect(scanner.use(token, locationId)).rejects.toMatchObject({ status: 409 });
  });

  it('queues review for a late payment after booking expiry', async () => {
    const { booking, payment } = await bookingFixture();
    await db.booking.update({ where: { id: booking.id }, data: { expiresAt: new Date(Date.now() - 60_000) } });
    verify.mockResolvedValue({ reference: payment.reference, amountMinor: payment.amountMinor, currency: 'NGN', status: 'SUCCESS' });

    const response = await sendWebhook({ id: 200, event: 'charge.success', data: { reference: payment.reference } });
    expect(response.statusCode).toBe(200);
    expect(await db.ticket.count({ where: { bookingId: booking.id } })).toBe(0);
    expect(await db.outboxEvent.count({ where: { aggregateId: payment.id, eventType: 'payment.review_required' } })).toBe(1);
  });
});
