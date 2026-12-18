import { randomUUID } from 'node:crypto';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { PrismaService } from '../src/database/prisma.service';
import request from 'supertest';
import { createTestApp } from './phase2-app.util';

jest.setTimeout(180_000);

interface LocationRecord {
  id: string;
  branchCode: string;
  status: string;
}

interface ScreenRecord {
  id: string;
  locationId: string;
  name: string;
  number: number;
  status: string;
}

interface LayoutRecord {
  id: string;
  version: number;
  isActive: boolean;
}

interface SeatRecord {
  id: string;
  identifier: string;
  status: string;
  isBlocked: boolean;
}

interface ErrorBody {
  success: false;
  error: { code: string };
}

const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@heritage.test';
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMeStrongPassword123!';
const managerEmail = process.env.SEED_MANAGER_EMAIL ?? 'manager.lagos@heritage.test';
const staffPassword = process.env.SEED_STAFF_PASSWORD ?? adminPassword;

function locationPayload(branchCode: string) {
  return {
    name: `Test Cinema ${branchCode}`,
    branchCode,
    streetAddress: '1 Test Road',
    city: 'Test City',
    state: 'Test State',
    phone: '+2348010000099',
    email: `${branchCode.toLowerCase()}@example.test`,
    operatingHours: {},
  };
}

function seatPayload() {
  const seats = [];
  for (const rowLabel of ['A', 'B']) {
    for (let seatNumber = 1; seatNumber <= 3; seatNumber += 1) {
      seats.push({
        rowLabel,
        seatNumber: String(seatNumber),
        category: rowLabel === 'A' ? 'VIP' : 'STANDARD',
        isWheelchair: false,
        isBlocked: false,
        positionX: seatNumber,
        positionY: rowLabel === 'A' ? 1 : 2,
      });
    }
  }
  return seats;
}

describe('phase 2 locations, screens, seats, and authorization', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let adminAgent: ReturnType<typeof request.agent>;
  let managerAgent: ReturnType<typeof request.agent>;
  let lagos: LocationRecord;
  let abuja: LocationRecord;
  let createdLocationId: string | undefined;
  let createdScreenId: string | undefined;
  let createdAbujaScreenId: string | undefined;
  const overrideIds: string[] = [];
  const branchCode = randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();

  async function login(email: string, password: string): Promise<ReturnType<typeof request.agent>> {
    const agent = request.agent(app.getHttpServer());
    const response = await agent.post('/api/v1/auth/login').send({ email, password });
    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    return agent;
  }

  beforeAll(async () => {
    const testApp = await createTestApp();
    app = testApp.app;
    prisma = testApp.prisma;
    lagos = (await prisma.location.findUniqueOrThrow({ where: { branchCode: 'LAGOS001' } })) as LocationRecord;
    abuja = (await prisma.location.findUniqueOrThrow({ where: { branchCode: 'ABUJA001' } })) as LocationRecord;
    adminAgent = await login(adminEmail, adminPassword);
    managerAgent = await login(managerEmail, staffPassword);
  });

  afterAll(async () => {
    if (prisma) {
      if (overrideIds.length) {
        await prisma.permissionOverride.deleteMany({ where: { id: { in: overrideIds } } });
      }
      const screenIds = [createdScreenId, createdAbujaScreenId].filter(
        (id): id is string => Boolean(id),
      );
      if (screenIds.length) {
        await prisma.screen.deleteMany({ where: { id: { in: screenIds } } });
      }
      if (createdLocationId) {
        await prisma.location.deleteMany({ where: { id: createdLocationId } });
      }
    }
    if (app) {
      await app.close();
    }
  });

  it('seeds two locations and creates a third without code changes', async () => {
    const list = await adminAgent.get('/api/v1/locations').expect(200);
    const codes = (list.body.data as LocationRecord[]).map((location) => location.branchCode);
    expect(codes).toEqual(expect.arrayContaining(['LAGOS001', 'ABUJA001']));

    const create = await adminAgent.post('/api/v1/locations').send(locationPayload(branchCode)).expect(201);
    const created = create.body.data as LocationRecord;
    createdLocationId = created.id;
    expect(created.branchCode).toBe(branchCode);
    expect(created.status).toBe('ACTIVE');

    const duplicate = await adminAgent.post('/api/v1/locations').send(locationPayload(branchCode)).expect(409);
    expect((duplicate.body as ErrorBody).error.code).toBe('LOCATION_BRANCH_CODE_IN_USE');

    const invalid = await adminAgent
      .post('/api/v1/locations')
      .send({ ...locationPayload('bad-code'), city: 'Test City' })
      .expect(400);
    expect((invalid.body as ErrorBody).error.code).toBe('VALIDATION_ERROR');
  });

  it('manages screens with location-scoped uniqueness', async () => {
    const create = await adminAgent
      .post(`/api/v1/locations/${createdLocationId}/screens`)
      .send({ name: 'Screen 2', number: 2, capacity: 6 })
      .expect(201);
    const screen = create.body.data as ScreenRecord;
    createdScreenId = screen.id;
    expect(screen.locationId).toBe(createdLocationId);

    const duplicate = await adminAgent
      .post(`/api/v1/locations/${createdLocationId}/screens`)
      .send({ name: 'Screen 2', number: 3, capacity: 6 })
      .expect(409);
    expect((duplicate.body as ErrorBody).error.code).toBe('SCREEN_CONFLICT');

    const sameNameElsewhere = await adminAgent
      .post(`/api/v1/locations/${abuja.id}/screens`)
      .send({ name: 'Screen 2', number: 2, capacity: 6 })
      .expect(201);
    createdAbujaScreenId = (sameNameElsewhere.body.data as ScreenRecord).id;

    const status = await adminAgent
      .patch(`/api/v1/screens/${createdScreenId}/status`)
      .send({ status: 'MAINTENANCE' })
      .expect(200);
    expect((status.body.data as ScreenRecord).status).toBe('MAINTENANCE');

    await adminAgent
      .patch(`/api/v1/screens/${createdScreenId}/status`)
      .send({ status: 'ACTIVE' })
      .expect(200);
  });

  it('versions layouts and manages seat state', async () => {
    const first = await adminAgent
      .post(`/api/v1/screens/${createdScreenId}/layouts`)
      .send({ seats: seatPayload(), activate: true })
      .expect(201);
    const layout = first.body.data as LayoutRecord;
    expect(layout.version).toBe(1);
    expect(layout.isActive).toBe(true);

    const seats = await adminAgent.get(`/api/v1/screens/${createdScreenId}/seats`).expect(200);
    const seatList = seats.body.data as SeatRecord[];
    expect(seatList).toHaveLength(6);

    const blocked = await adminAgent
      .patch(`/api/v1/seats/${seatList[0].id}/status`)
      .send({ status: 'BLOCKED' })
      .expect(200);
    expect((blocked.body.data as SeatRecord).isBlocked).toBe(true);

    const second = await adminAgent
      .post(`/api/v1/screens/${createdScreenId}/layouts`)
      .send({
        seats: [
          {
            rowLabel: 'A',
            seatNumber: '1',
            category: 'VIP',
            isWheelchair: false,
            isBlocked: false,
          },
        ],
        activate: false,
      })
      .expect(201);
    expect((second.body.data as LayoutRecord).version).toBe(2);

    const layouts = await adminAgent.get(`/api/v1/screens/${createdScreenId}/layouts`).expect(200);
    const versions = (layouts.body.data as LayoutRecord[]).map((item) => item.version);
    expect(versions).toEqual(expect.arrayContaining([1, 2]));
  });

  it('blocks cross-branch access for assigned staff and allows super admin everywhere', async () => {
    await managerAgent.get(`/api/v1/locations/${lagos.id}`).expect(200);

    const crossBranch = await managerAgent.get(`/api/v1/locations/${abuja.id}`).expect(403);
    expect((crossBranch.body as ErrorBody).error.code).toBe('LOCATION_FORBIDDEN');

    const crossBranchScreens = await managerAgent
      .get(`/api/v1/screens?locationId=${abuja.id}`)
      .expect(403);
    expect((crossBranchScreens.body as ErrorBody).error.code).toBe('LOCATION_FORBIDDEN');

    await managerAgent.get(`/api/v1/screens?locationId=${lagos.id}`).expect(200);
    await adminAgent.get(`/api/v1/locations/${createdLocationId}`).expect(200);
    await managerAgent.get(`/api/v1/locations/${createdLocationId}`).expect(403);
  });

  it('applies location-scoped permission grants and denials', async () => {
    const manager = await prisma.user.findUniqueOrThrow({ where: { email: managerEmail } });
    const readPermission = await prisma.permission.findUniqueOrThrow({ where: { key: 'locations.read' } });
    const updatePermission = await prisma.permission.findUniqueOrThrow({ where: { key: 'locations.update' } });

    const grant = await adminAgent
      .post(`/api/v1/admin/users/${manager.id}/permissions`)
      .send({
        userId: manager.id,
        permissionId: readPermission.id,
        locationId: abuja.id,
        effect: 'GRANT',
      })
      .expect(201);
    overrideIds.push((grant.body.data as { id: string }).id);
    managerAgent = await login(managerEmail, staffPassword);
    await managerAgent.get(`/api/v1/locations/${abuja.id}`).expect(200);

    const deny = await adminAgent
      .post(`/api/v1/admin/users/${manager.id}/permissions`)
      .send({
        userId: manager.id,
        permissionId: updatePermission.id,
        locationId: lagos.id,
        effect: 'DENY',
      })
      .expect(201);
    overrideIds.push((deny.body.data as { id: string }).id);
    managerAgent = await login(managerEmail, staffPassword);

    const denied = await managerAgent
      .patch(`/api/v1/locations/${lagos.id}`)
      .send({ description: 'should be denied' })
      .expect(403);
    expect((denied.body as ErrorBody).error.code).toBe('FORBIDDEN');
  });
});
