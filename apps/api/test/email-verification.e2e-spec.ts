import { createHash, randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { PrismaService } from '../src/database/prisma.service';
import request from 'supertest';
import { createTestApp } from './phase2-app.util';

jest.setTimeout(180_000);

describe('verified email and guest ticket linking', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  const email = `link-${randomUUID()}@example.test`;
  const password = 'StrongPassword123!';
  const guestToken = 'phase-guest-token-value-long-enough-12345';
  let showtimeId: string;
  const bookingIds: string[] = [];

  beforeAll(async () => {
    const created = await createTestApp();
    app = created.app;
    prisma = created.prisma;

    const lagosId = (await prisma.location.findUniqueOrThrow({ where: { branchCode: 'LAGOS001' } })).id;
    const source = await prisma.showtime.findFirstOrThrow({
      where: { locationId: lagosId },
      include: { screeningSeats: { take: 2 } },
    });
    const startsAt = new Date(Date.now() + 420 * 86_400_000);
    const showtime = await prisma.showtime.create({ data: {
      movieId: source.movieId, locationId: lagosId, screenId: source.screenId,
      layoutVersionId: source.layoutVersionId, startsAt, endsAt: new Date(startsAt.getTime() + 7_200_000),
    } });
    showtimeId = showtime.id;

    for (const [index, screeningSeat] of source.screeningSeats.entries()) {
      const createdSeat = await prisma.screeningSeat.create({ data: {
        showtimeId, seatId: screeningSeat.seatId, layoutVersionId: screeningSeat.layoutVersionId, state: 'SOLD',
      } });
      const customer = await prisma.customer.create({ data: {
        email, firstName: 'Guest', lastName: 'Buyer',
      } });
      const reference = `LINK${randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const booking = await prisma.booking.create({ data: {
        reference,
        idempotencyKey: randomUUID(),
        showtimeId,
        customerId: customer.id,
        guestTokenHash: createHash('sha256').update(guestToken).digest('hex'),
        email,
        firstName: 'Guest',
        lastName: 'Buyer',
        currency: 'NGN',
        subtotalMinor: 40_000,
        totalMinor: 40_000,
        status: 'CONFIRMED',
        expiresAt: startsAt,
        seats: { create: {
          screeningSeatId: createdSeat.id,
          seatId: screeningSeat.seatId,
          rowLabel: 'A',
          seatNumber: String(index + 1),
          category: 'STANDARD',
          unitAmountMinor: 40_000,
          currency: 'NGN',
        } },
      }, include: { seats: true } });
      bookingIds.push(booking.id);
      await prisma.ticket.create({ data: {
        bookingId: booking.id,
        bookingSeatId: booking.seats[0].id,
        reference: `TKT-${reference}`,
      } });
    }
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.ticket.deleteMany({ where: { booking: { id: { in: bookingIds } } } });
    await prisma.bookingSeat.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    await prisma.customer.deleteMany({ where: { email } });
    await prisma.emailVerificationToken.deleteMany({ where: { email } });
    await prisma.user.deleteMany({ where: { email } });
    if (showtimeId) {
      await prisma.screeningSeat.deleteMany({ where: { showtimeId } });
      await prisma.showtime.deleteMany({ where: { id: showtimeId } });
    }
    await app.close();
  });

  it('links existing guest bookings and returns their tickets after verified registration', async () => {
    const verification = await request(app.getHttpServer())
      .post('/api/v1/auth/email-verification/request')
      .send({ email });
    expect(verification.status).toBe(201);
    expect(verification.body.data.devCode).toMatch(/^\d{6}$/);

    const register = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email,
        password,
        firstName: 'Verified',
        lastName: 'Buyer',
        verificationCode: verification.body.data.devCode,
      });
    expect(register.status).toBe(201);
    const userId: string = register.body.data.id;

    const linkedBookings = await prisma.booking.findMany({
      where: { id: { in: bookingIds } },
      select: { userId: true, customerId: true },
    });
    expect(linkedBookings).toHaveLength(2);
    const userCustomer = await prisma.customer.findUniqueOrThrow({ where: { userId } });
    expect(linkedBookings.every((booking) => booking.userId === userId)).toBe(true);
    expect(linkedBookings.every((booking) => booking.customerId === userCustomer.id)).toBe(true);
    expect(await prisma.customer.count({ where: { email, userId: null } })).toBe(0);

    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password });
    expect(login.status).toBe(201);
    const accessToken: string = login.body.data.accessToken;

    const myTickets = await request(app.getHttpServer())
      .get('/api/v1/public/me/tickets')
      .set('authorization', `Bearer ${accessToken}`);
    expect(myTickets.status).toBe(200);
    expect(myTickets.body.data).toHaveLength(2);

    const bookingReference = (await prisma.booking.findUniqueOrThrow({
      where: { id: bookingIds[0] }, select: { reference: true },
    })).reference;
    const guestBookingTickets = await request(app.getHttpServer())
      .get(`/api/v1/public/bookings/${bookingReference}/tickets`)
      .set('authorization', `Bearer ${accessToken}`);
    expect(guestBookingTickets.status).toBe(200);
    expect(guestBookingTickets.body.data).toHaveLength(1);

    const reusedToken = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `another-${email}`,
        password,
        firstName: 'Replay',
        lastName: 'Attempt',
        verificationCode: verification.body.data.devCode,
      });
    expect(reusedToken.status).toBe(401);
    expect(reusedToken.body.error.code).toBe('EMAIL_VERIFICATION_REQUIRED');
  });
});
