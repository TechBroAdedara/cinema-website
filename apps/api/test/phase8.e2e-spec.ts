import { randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { PrismaService } from '../src/database/prisma.service';
import request from 'supertest';
import { createTestApp } from './phase2-app.util';

jest.setTimeout(180_000);

const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@heritage.test';
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMeStrongPassword123!';
const managerEmail = process.env.SEED_MANAGER_EMAIL ?? 'manager.lagos@heritage.test';
const staffPassword = process.env.SEED_STAFF_PASSWORD ?? adminPassword;

describe('Phase 8 administration and reporting', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let adminAgent: ReturnType<typeof request.agent>;
  let managerAgent: ReturnType<typeof request.agent>;
  let lagosId: string;
  let abujaId: string;
  let showtimeId: string;
  let bookingId: string;
  let paymentId: string;
  let refundId: string;
  let auditIds: string[] = [];
  let settingKey = '';
  let settingOriginal: unknown;

  async function login(email: string, password: string) {
    const agent = request.agent(app.getHttpServer());
    const response = await agent.post('/api/v1/auth/login').send({ email, password });
    expect(response.status).toBe(201);
    return agent;
  }

  beforeAll(async () => {
    const created = await createTestApp();
    app = created.app;
    prisma = created.prisma;
    lagosId = (await prisma.location.findUniqueOrThrow({ where: { branchCode: 'LAGOS001' } })).id;
    abujaId = (await prisma.location.findUniqueOrThrow({ where: { branchCode: 'ABUJA001' } })).id;
    adminAgent = await login(adminEmail, adminPassword);
    managerAgent = await login(managerEmail, staffPassword);

    const source = await prisma.showtime.findFirstOrThrow({
      where: { locationId: lagosId },
      include: { screeningSeats: { take: 1 } },
    });
    const screeningSeat = source.screeningSeats[0];
    const startsAt = new Date(Date.now() + 420 * 86_400_000);
    const showtime = await prisma.showtime.create({ data: {
      movieId: source.movieId, locationId: lagosId, screenId: source.screenId,
      layoutVersionId: source.layoutVersionId, startsAt, endsAt: new Date(startsAt.getTime() + 7_200_000),
    } });
    showtimeId = showtime.id;
    await prisma.screeningSeat.create({ data: {
      showtimeId, seatId: screeningSeat.seatId, layoutVersionId: source.layoutVersionId, state: 'SOLD',
    } });
    const reference = `P8-${randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const booking = await prisma.booking.create({ data: {
      reference, idempotencyKey: randomUUID(), showtimeId,
      email: 'phase8@example.com', firstName: 'Ada', lastName: 'Okafor', currency: 'NGN',
      subtotalMinor: 40_000, discountMinor: 5_000, totalMinor: 35_000, status: 'CONFIRMED',
      expiresAt: startsAt,
      seats: { create: { screeningSeatId: screeningSeat.id, seatId: screeningSeat.seatId,
        rowLabel: 'A', seatNumber: '1', category: 'STANDARD', unitAmountMinor: 40_000, currency: 'NGN' } },
    } });
    bookingId = booking.id;
    const payment = await prisma.payment.create({ data: {
      bookingId, reference: `pay-${randomUUID()}`, provider: 'PAYSTACK',
      amountMinor: 35_000, currency: 'NGN', status: 'SUCCESS', paidAt: new Date(),
    } });
    paymentId = payment.id;
    const refund = await prisma.refund.create({ data: {
      paymentId, reference: `refund-${randomUUID()}`, amountMinor: 10_000, currency: 'NGN',
      reason: 'Phase 8 test', status: 'PROCESSED', processedAt: new Date(),
    } });
    refundId = refund.id;
    await prisma.auditLog.create({ data: {
      actorUserId: (await prisma.user.findUniqueOrThrow({ where: { email: adminEmail } })).id,
      action: 'phase8.test', entityType: 'Booking', entityId: bookingId, locationId: lagosId,
    } });
  });

  afterAll(async () => {
    if (!prisma) return;
    const logs = await prisma.auditLog.findMany({ where: { action: { in: ['phase8.test', 'settings.update'] } }, select: { id: true } });
    auditIds = [...new Set([...auditIds, ...logs.map((l) => l.id)])];
    await prisma.auditLog.deleteMany({ where: { id: { in: auditIds } } });
    if (settingKey && settingOriginal !== undefined) {
      await prisma.systemSetting.update({ where: { key: settingKey }, data: { value: settingOriginal as object } });
    }
    if (refundId) await prisma.refund.delete({ where: { id: refundId } });
    if (paymentId) await prisma.paymentEvent.deleteMany({ where: { paymentId } });
    if (paymentId) await prisma.payment.delete({ where: { id: paymentId } });
    if (bookingId) {
      await prisma.ticket.deleteMany({ where: { bookingId } });
      await prisma.bookingSeat.deleteMany({ where: { bookingId } });
      await prisma.booking.delete({ where: { id: bookingId } });
    }
    if (showtimeId) {
      await prisma.screeningSeat.deleteMany({ where: { showtimeId } });
      await prisma.showtime.delete({ where: { id: showtimeId } });
    }
    await app.close();
  });

  it('derives dashboard values from DB and restricts location scope', async () => {
    const from = new Date(Date.now() - 86_400_000).toISOString();
    const response = await adminAgent.get('/api/v1/admin/dashboard')
      .query({ from, locationId: lagosId })
      .expect(200);
    const metrics = response.body.data.metrics;
    const dbBookings = await prisma.booking.count({
      where: { createdAt: { gte: new Date(from) }, showtime: { locationId: lagosId } },
    });
    expect(metrics.bookings).toBe(dbBookings);
    const confirmed = await prisma.booking.findMany({
      where: { status: 'CONFIRMED', createdAt: { gte: new Date(from) }, showtime: { locationId: lagosId } },
    });
    expect(metrics.grossMinor).toBe(confirmed.reduce((sum, b) => sum + b.totalMinor + b.discountMinor, 0));
    expect(metrics.discountMinor).toBe(confirmed.reduce((sum, b) => sum + b.discountMinor, 0));
    const refunds = await prisma.refund.findMany({
      where: { status: 'PROCESSED', processedAt: { gte: new Date(from) }, payment: { booking: { showtime: { locationId: lagosId } } } },
    });
    expect(metrics.refundMinor).toBe(refunds.reduce((sum, r) => sum + r.amountMinor, 0));
    expect(metrics.netMinor).toBe(metrics.grossMinor - metrics.discountMinor - metrics.refundMinor);

    const managerAllowed = await managerAgent.get('/api/v1/admin/dashboard').query({ locationId: lagosId }).expect(200);
    expect(managerAllowed.body.data.scope.isSuperAdmin).toBe(false);
    await managerAgent.get('/api/v1/admin/dashboard').query({ locationId: abujaId }).expect(403);
    await managerAgent.get('/api/v1/admin/bookings').query({ locationId: abujaId }).expect(403);
  });

  it('supports booking search, details, reports, and CSV export', async () => {
    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    const list = await adminAgent.get('/api/v1/admin/bookings').query({ q: booking.reference }).expect(200);
    expect(list.body.data.meta.total).toBe(1);
    expect(list.body.data.items[0].id).toBe(bookingId);
    const detail = await adminAgent.get(`/api/v1/admin/bookings/${bookingId}`).expect(200);
    expect(detail.body.data.payments).toHaveLength(1);
    await managerAgent.get(`/api/v1/admin/bookings/${bookingId}`).expect(200);

    const report = await adminAgent.get('/api/v1/admin/reports').query({ locationId: lagosId }).expect(200);
    expect(report.body.data.rows.some((r: { reference: string }) => r.reference === booking.reference)).toBe(true);
    const csv = await adminAgent.get('/api/v1/admin/reports/export.csv').query({ locationId: lagosId }).expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain('grossMinor,discountMinor,netMinor');
    expect(csv.text).toContain(booking.reference);
  });

  it('masks secret settings and records audit logs on update', async () => {
    const setting = await prisma.systemSetting.findFirst({ where: { isSecret: true } });
    const settings = await adminAgent.get('/api/v1/admin/settings').expect(200);
    expect(settings.body.data.every((s: { isSecret: boolean; value: unknown }) => !s.isSecret || s.value === null)).toBe(true);
    await managerAgent.get('/api/v1/admin/settings').expect(403);

    if (setting) {
      settingKey = setting.key;
      settingOriginal = setting.value;
      const updated = await adminAgent.patch('/api/v1/admin/settings')
        .send({ key: setting.key, value: { value: 'phase8-rotated-secret' } })
        .expect(200);
      expect(updated.body.data.value).toBeNull();
      const audit = await adminAgent.get('/api/v1/admin/audit-logs').query({ action: 'settings.update' }).expect(200);
      expect(audit.body.data.items.some((entry: { entityId: string }) => entry.entityId === setting.id)).toBe(true);
    }

    const logs = await adminAgent.get('/api/v1/admin/audit-logs').query({ action: 'phase8.test', locationId: lagosId }).expect(200);
    expect(logs.body.data.items.some((entry: { entityId: string }) => entry.entityId === bookingId)).toBe(true);
    await managerAgent.get('/api/v1/admin/audit-logs').query({ locationId: abujaId }).expect(403);
  });
});
