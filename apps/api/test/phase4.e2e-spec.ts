import { randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { PrismaService } from '../src/database/prisma.service';
import request from 'supertest';
import { createTestApp } from './phase2-app.util';

jest.setTimeout(180_000);

interface ApiRecord {
  id: string;
}

const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@heritage.test';
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMeStrongPassword123!';

function addMinutes(value: Date, minutes: number): Date {
  return new Date(value.getTime() + minutes * 60_000);
}

describe('phase 4 showtimes, conflicts, pricing, and cancellation', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let adminAgent: ReturnType<typeof request.agent>;
  let locationId: string;
  let screenId: string;
  let layoutVersionId: string;
  let movieId: string;
  const movieIds: string[] = [];
  const showtimeIds: string[] = [];
  const screenIds: string[] = [];
  const suffix = randomUUID().replace(/-/g, '').slice(0, 10);
  const startsAt = new Date(Date.now() + 10 * 86_400_000);
  const durationMinutes = 100;

  async function createMovie(title: string): Promise<string> {
    const created = await adminAgent.post('/api/v1/movies').send({
      title,
      slug: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${suffix}`,
      synopsis: 'Phase 4 verification movie.',
      durationMinutes,
      status: 'NOW_SHOWING',
    });
    expect(created.status).toBe(201);
    const id = (created.body.data as ApiRecord).id;
    movieIds.push(id);
    return id;
  }

  async function createShowtime(payload: Record<string, unknown>): Promise<request.Response> {
    const response = await adminAgent.post('/api/v1/showtimes').send({
      movieId,
      locationId,
      screenId,
      layoutVersionId,
      startsAt: payload.startsAt,
      ...(payload.bufferBeforeMinutes === undefined ? {} : { bufferBeforeMinutes: payload.bufferBeforeMinutes }),
      ...(payload.bufferAfterMinutes === undefined ? {} : { bufferAfterMinutes: payload.bufferAfterMinutes }),
      ...(payload.prices === undefined ? {} : { prices: payload.prices }),
    });
    if (response.status === 201) {
      showtimeIds.push((response.body.data as ApiRecord).id);
    }
    return response;
  }

  beforeAll(async () => {
    const testApp = await createTestApp();
    app = testApp.app;
    prisma = testApp.prisma;
    const location = await prisma.location.findUniqueOrThrow({ where: { branchCode: 'LAGOS001' } });
    const screen = await prisma.screen.findFirstOrThrow({
      where: { locationId: location.id, name: 'Screen 1' },
    });
    locationId = location.id;
    screenId = screen.id;
    layoutVersionId = screen.activeLayoutVersionId!;

    adminAgent = request.agent(app.getHttpServer());
    const login = await adminAgent.post('/api/v1/auth/login').send({ email: adminEmail, password: adminPassword });
    expect(login.status).toBe(201);
    movieId = await createMovie(`Phase 4 Feature ${suffix}`);
  });

  afterAll(async () => {
    if (prisma) {
      if (showtimeIds.length) {
        await prisma.showtime.deleteMany({ where: { id: { in: showtimeIds } } });
      }
      if (movieIds.length) {
        await prisma.movie.deleteMany({ where: { id: { in: movieIds } } });
      }
      if (screenIds.length) {
        await prisma.screen.deleteMany({ where: { id: { in: screenIds } } });
      }
    }
    if (app) {
      await app.close();
    }
  });

  it('creates showtimes with pinned layout, screening seats, and derived end time', async () => {
    const response = await createShowtime({ startsAt: startsAt.toISOString() });

    expect(response.status).toBe(201);
    expect(new Date(response.body.data.endsAt).getTime()).toBe(addMinutes(startsAt, durationMinutes).getTime());
    expect(response.body.data.layoutVersionId).toBe(layoutVersionId);
    expect(response.body.data.status).toBe('SCHEDULED');

    const screeningSeats = await prisma.screeningSeat.count({ where: { showtimeId: response.body.data.id } });
    expect(screeningSeats).toBe(6);

    const priceResponse = await adminAgent.get(`/api/v1/showtimes/${response.body.data.id}/prices`);
    expect(priceResponse.status).toBe(200);
    expect(priceResponse.body.data.map((price: { seatCategory: string }) => price.seatCategory).sort()).toEqual([
      'STANDARD',
      'VIP',
    ]);
  });

  it('rejects overlapping and buffer-infringing showtimes on the same screen', async () => {
    const overlapping = await createShowtime({ startsAt: addMinutes(startsAt, 30).toISOString() });
    expect(overlapping.status).toBe(409);
    expect(overlapping.body.error.code).toBe('SHOWTIME_CONFLICT');

    const buffered = await createShowtime({ startsAt: addMinutes(startsAt, durationMinutes + 10).toISOString() });
    expect(buffered.status).toBe(409);
    expect(buffered.body.error.code).toBe('SHOWTIME_CONFLICT');

    const clear = await createShowtime({ startsAt: addMinutes(startsAt, durationMinutes + 31).toISOString() });
    expect(clear.status).toBe(201);
  });

  it('rejects inactive screens at selected locations', async () => {
    const inactiveScreen = await prisma.screen.create({
      data: {
        locationId,
        name: `Inactive ${suffix}`,
        number: 900 + Number.parseInt(suffix.slice(-2), 16),
        type: 'STANDARD',
        capacity: 6,
        status: 'INACTIVE',
      },
    });
    screenIds.push(inactiveScreen.id);

    const response = await adminAgent.post('/api/v1/showtimes').send({
      movieId,
      locationId,
      screenId: inactiveScreen.id,
      layoutVersionId,
      startsAt: startsAt.toISOString(),
    });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('SCREEN_NOT_ACTIVE');
  });

  it('applies location defaults and per-showtime price overrides', async () => {
    const response = await createShowtime({
      startsAt: addMinutes(startsAt, durationMinutes + 162).toISOString(),
      prices: [
        { seatCategory: 'STANDARD', amountMinor: 650000 },
        { seatCategory: 'VIP', amountMinor: 850000 },
      ],
    });
    expect(response.status).toBe(201);

    const prices = await adminAgent.get(`/api/v1/showtimes/${response.body.data.id}/prices`);
    expect(prices.status).toBe(200);
    const standard = prices.body.data.find((price: { seatCategory: string }) => price.seatCategory === 'STANDARD');
    const vip = prices.body.data.find((price: { seatCategory: string }) => price.seatCategory === 'VIP');
    expect(standard.amountMinor).toBe(650000);
    expect(standard.isOverride).toBe(true);
    expect(vip.amountMinor).toBe(850000);
  });

  it('publishes available showtimes and calendar entries only', async () => {
    const firstShowtimeId = showtimeIds[0];
    const from = new Date(Date.now() + 60_000).toISOString();
    const to = addMinutes(startsAt, durationMinutes + 120).toISOString();

    const publicResponse = await request(app.getHttpServer())
      .get('/api/v1/public/showtimes')
      .query({ locationId, from, to });
    expect(publicResponse.status).toBe(200);
    const published = publicResponse.body.data.find((showtime: ApiRecord) => showtime.id === firstShowtimeId);
    expect(published).toBeDefined();
    expect(published.availableSeats).toBe(6);
    expect(published.movie.id).toBe(movieId);

    const calendar = await request(app.getHttpServer())
      .get('/api/v1/public/showtimes/calendar')
      .query({ locationId, from, to });
    expect(calendar.status).toBe(200);
    expect(calendar.body.data.some((day: { date: string }) => day.date === startsAt.toISOString().slice(0, 10))).toBe(true);
  });

  it('cancels showtimes while preserving seat and price history', async () => {
    const targetId = showtimeIds[0];
    const cancellation = await adminAgent
      .post(`/api/v1/showtimes/${targetId}/cancel`)
      .send({ reason: 'Projector maintenance' });
    expect(cancellation.status).toBe(201);
    expect(cancellation.body.data.status).toBe('CANCELLED');
    expect(cancellation.body.data.cancellationReason).toBe('Projector maintenance');
    expect(cancellation.body.data.cancelledAt).toBeTruthy();

    const screeningSeats = await prisma.screeningSeat.count({ where: { showtimeId: targetId } });
    const prices = await prisma.showtimePrice.count({ where: { showtimeId: targetId } });
    expect(screeningSeats).toBe(6);
    expect(prices).toBeGreaterThan(0);

    const recurring = await createShowtime({ startsAt: startsAt.toISOString() });
    expect(recurring.status).toBe(201);

    const publicResponse = await request(app.getHttpServer())
      .get('/api/v1/public/showtimes')
      .query({ locationId, from: new Date(Date.now() + 60_000).toISOString(), to: addMinutes(startsAt, 300).toISOString() });
    expect(publicResponse.body.data.map((showtime: ApiRecord) => showtime.id)).not.toContain(targetId);
  });
});
