import bcrypt from 'bcryptjs';
import { prisma } from '@cinema/database';

const permissions = [
  'locations.create',
  'locations.read',
  'locations.update',
  'locations.delete',
  'screens.create',
  'screens.read',
  'screens.update',
  'screens.delete',
  'seats.create',
  'seats.read',
  'seats.update',
  'movies.create',
  'movies.read',
  'movies.update',
  'movies.delete',
  'genres.manage',
  'showtimes.create',
  'showtimes.read',
  'showtimes.update',
  'showtimes.delete',
  'bookings.create',
  'bookings.read',
  'bookings.cancel',
  'payments.create',
  'payments.read',
  'refunds.create',
  'refunds.read',
  'tickets.read',
  'tickets.validate',
  'tickets.cancel',
  'customers.read',
  'customers.update',
  'promotions.create',
  'promotions.read',
  'promotions.update',
  'promotions.delete',
  'cms.manage',
  'media.sign',
  'reports.read',
  'staff.manage',
  'roles.manage',
  'settings.manage',
  'audit.read',
  'notifications.manage',
];

const rolePermissions: Record<string, string[]> = {
  SUPER_ADMIN: permissions,
  LOCATION_MANAGER: [
    'locations.read',
    'locations.update',
    'screens.create',
    'screens.read',
    'screens.update',
    'seats.create',
    'seats.read',
    'seats.update',
    'movies.create',
    'movies.read',
    'movies.update',
    'movies.delete',
    'genres.manage',
    'showtimes.create',
    'showtimes.read',
    'showtimes.update',
    'showtimes.delete',
    'bookings.create',
    'bookings.read',
    'bookings.cancel',
    'payments.create',
    'payments.read',
    'tickets.read',
    'tickets.validate',
    'customers.read',
    'customers.update',
    'promotions.create',
    'promotions.read',
    'promotions.update',
    'promotions.delete',
    'cms.manage',
    'media.sign',
    'reports.read',
    'staff.manage',
    'audit.read',
  ],
  LOCATION_STAFF: [
    'locations.read',
    'screens.read',
    'seats.read',
    'movies.read',
    'showtimes.read',
    'bookings.create',
    'bookings.read',
    'tickets.read',
    'tickets.validate',
    'customers.read',
  ],
  CASHIER: [
    'locations.read',
    'showtimes.read',
    'bookings.create',
    'bookings.read',
    'bookings.cancel',
    'payments.create',
    'payments.read',
    'tickets.read',
    'customers.read',
    'customers.update',
  ],
  SCANNER: ['locations.read', 'showtimes.read', 'bookings.read', 'tickets.read', 'tickets.validate'],
  CUSTOMER: ['customers.read', 'customers.update', 'bookings.create', 'bookings.read', 'bookings.cancel', 'tickets.read'],
};

const settings = [
  { key: 'company.name', value: { value: 'Heritage Cinema' }, isSecret: false },
  { key: 'company.logoUrl', value: { value: '' }, isSecret: false },
  { key: 'booking.holdDurationMinutes', value: { value: 10 }, isSecret: false },
  { key: 'booking.maxSeatsPerHold', value: { value: 10 }, isSecret: false },
  { key: 'booking.maxHoldRenewals', value: { value: 1 }, isSecret: false },
  { key: 'billing.defaultCurrency', value: { value: 'NGN' }, isSecret: false },
  { key: 'billing.defaultTimezone', value: { value: 'Africa/Lagos' }, isSecret: false },
  { key: 'showtime.bufferBeforeMinutes', value: { value: 15 }, isSecret: false },
  { key: 'showtime.bufferAfterMinutes', value: { value: 15 }, isSecret: false },
  { key: 'ticket.entryCutoffMinutes', value: { value: 30 }, isSecret: false },
  { key: 'payment.provider', value: { value: 'PAYSTACK' }, isSecret: false },
  { key: 'refund.policy', value: { value: { requiresApproval: true, cancellationDoesNotRefund: true } }, isSecret: false },
];

const seedLocations = [
  {
    name: 'Heritage Lagos',
    branchCode: 'LAGOS001',
    description: 'Lagos flagship cinema',
    streetAddress: '1 Heritage Way',
    city: 'Lagos',
    state: 'Lagos',
    country: 'Nigeria',
    phone: '+2348010000001',
    email: 'lagos@heritage.local',
    timezone: 'Africa/Lagos',
    currency: 'NGN',
    operatingHours: { open: '09:00', close: '23:00' },
    latitude: 6.5244,
    longitude: 3.3792,
  },
  {
    name: 'Heritage Abuja',
    branchCode: 'ABUJA001',
    description: 'Abuja cinema',
    streetAddress: '1 Heritage Avenue',
    city: 'Abuja',
    state: 'FCT',
    country: 'Nigeria',
    phone: '+2348010000002',
    email: 'abuja@heritage.local',
    timezone: 'Africa/Lagos',
    currency: 'NGN',
    operatingHours: { open: '09:00', close: '23:00' },
    latitude: 9.0765,
    longitude: 7.3986,
  },
] as const;

const defaultPriceAmounts = [
  { seatCategory: 'STANDARD', amountMinor: 500000 },
  { seatCategory: 'VIP', amountMinor: 750000 },
  { seatCategory: 'PREMIUM', amountMinor: 1000000 },
  { seatCategory: 'COUPLE', amountMinor: 1500000 },
] as const;

const defaultPriceEffectiveFrom = new Date('2020-01-01T00:00:00.000Z');

const seedScreens = [
  {
    branchCode: 'LAGOS001',
    name: 'Screen 1',
    number: 1,
    type: 'STANDARD',
    capacity: 6,
  },
  {
    branchCode: 'ABUJA001',
    name: 'Screen 1',
    number: 1,
    type: 'STANDARD',
    capacity: 6,
  },
] as const;

function buildSeedSeats() {
  const seats: Array<{
    rowLabel: string;
    seatNumber: string;
    category: 'STANDARD' | 'VIP';
    status: 'ACTIVE';
    isWheelchair: boolean;
    isBlocked: boolean;
    positionX: number;
    positionY: number;
  }> = [];

  for (const rowLabel of ['A', 'B']) {
    for (let seatNumber = 1; seatNumber <= 3; seatNumber += 1) {
      seats.push({
        rowLabel,
        seatNumber: String(seatNumber),
        category: rowLabel === 'A' ? 'VIP' : 'STANDARD',
        status: 'ACTIVE',
        isWheelchair: false,
        isBlocked: false,
        positionX: seatNumber,
        positionY: rowLabel === 'A' ? 1 : 2,
      });
    }
  }

  return seats;
}

async function main() {
  const permissionIds = new Map<string, string>();

  for (const key of permissions) {
    const permission = await prisma.permission.upsert({
      where: { key },
      update: { description: key.replaceAll('.', ' ') },
      create: { key, description: key.replaceAll('.', ' ') },
    });
    permissionIds.set(key, permission.id);
  }

  for (const [name, keys] of Object.entries(rolePermissions)) {
    const role = await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name, description: `${name.replaceAll('_', ' ').toLowerCase()} role`, isSystem: true },
    });

    for (const key of keys) {
      const permissionId = permissionIds.get(key);
      if (!permissionId) {
        continue;
      }
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }

  for (const setting of settings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: setting,
      create: setting,
    });
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required for seeding');
  }

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const admin = await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase() },
    update: {},
    create: {
      email: adminEmail.toLowerCase(),
      passwordHash,
      firstName: 'Heritage',
      lastName: 'Administrator',
      status: 'ACTIVE',
    },
  });

  await prisma.customer.upsert({
    where: { userId: admin.id },
    update: {},
    create: {
      userId: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
    },
  });

  const superAdminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'SUPER_ADMIN' } });
  const existingAdminRole = await prisma.userRole.findFirst({
    where: { userId: admin.id, roleId: superAdminRole.id, locationId: null },
  });
  if (!existingAdminRole) {
    await prisma.userRole.create({ data: { userId: admin.id, roleId: superAdminRole.id } });
  }

  const locationIds = new Map<string, string>();
  const seedSeats = buildSeedSeats();

  for (const location of seedLocations) {
    const savedLocation = await prisma.location.upsert({
      where: { branchCode: location.branchCode },
      update: { ...location, operatingHours: location.operatingHours },
      create: { ...location, operatingHours: location.operatingHours },
    });
    locationIds.set(location.branchCode, savedLocation.id);

    for (const price of defaultPriceAmounts) {
      await prisma.defaultPrice.upsert({
        where: {
          locationId_seatCategory_effectiveFrom: {
            locationId: savedLocation.id,
            seatCategory: price.seatCategory,
            effectiveFrom: defaultPriceEffectiveFrom,
          },
        },
        update: {
          amountMinor: price.amountMinor,
          currency: savedLocation.currency,
          effectiveTo: null,
        },
        create: {
          locationId: savedLocation.id,
          seatCategory: price.seatCategory,
          amountMinor: price.amountMinor,
          currency: savedLocation.currency,
          effectiveFrom: defaultPriceEffectiveFrom,
        },
      });
    }

    for (const screen of seedScreens.filter((item) => item.branchCode === location.branchCode)) {
      const savedScreen = await prisma.screen.upsert({
        where: { locationId_name: { locationId: savedLocation.id, name: screen.name } },
        update: {
          number: screen.number,
          type: screen.type,
          capacity: screen.capacity,
          status: 'ACTIVE',
        },
        create: {
          locationId: savedLocation.id,
          name: screen.name,
          number: screen.number,
          type: screen.type,
          capacity: screen.capacity,
          status: 'ACTIVE',
        },
      });

      const layout = await prisma.seatLayoutVersion.upsert({
        where: { screenId_version: { screenId: savedScreen.id, version: 1 } },
        update: {},
        create: {
          screenId: savedScreen.id,
          version: 1,
          rowsCount: new Set(seedSeats.map((seat) => seat.rowLabel)).size,
          seatsCount: seedSeats.length,
          layoutData: seedSeats,
          isActive: true,
          createdById: admin.id,
        },
      });

      for (const seat of seedSeats) {
        const identifier = `${seat.rowLabel}${seat.seatNumber}`;
        await prisma.seat.upsert({
          where: {
            screenId_layoutVersionId_identifier: {
              screenId: savedScreen.id,
              layoutVersionId: layout.id,
              identifier,
            },
          },
          update: {
            category: seat.category,
            status: seat.status,
            isWheelchair: seat.isWheelchair,
            isBlocked: seat.isBlocked,
            positionX: seat.positionX,
            positionY: seat.positionY,
          },
          create: {
            screenId: savedScreen.id,
            layoutVersionId: layout.id,
            rowLabel: seat.rowLabel,
            seatNumber: seat.seatNumber,
            identifier,
            category: seat.category,
            status: seat.status,
            isWheelchair: seat.isWheelchair,
            isBlocked: seat.isBlocked,
            positionX: seat.positionX,
            positionY: seat.positionY,
          },
        });
      }

      await prisma.screen.update({
        where: { id: savedScreen.id },
        data: { activeLayoutVersionId: layout.id },
      });
    }
  }

  const managerRole = await prisma.role.findUniqueOrThrow({ where: { name: 'LOCATION_MANAGER' } });
  const staffRole = await prisma.role.findUniqueOrThrow({ where: { name: 'LOCATION_STAFF' } });
  const staffPassword = process.env.SEED_STAFF_PASSWORD ?? adminPassword;
  const staffPasswordHash = await bcrypt.hash(staffPassword, 12);
  const staffUsers = [
    {
      email: (process.env.SEED_MANAGER_EMAIL ?? 'manager.lagos@heritage.test').toLowerCase(),
      firstName: 'Lagos',
      lastName: 'Manager',
      branchCode: 'LAGOS001',
      role: managerRole,
    },
    {
      email: (process.env.SEED_STAFF_EMAIL ?? 'staff.abuja@heritage.test').toLowerCase(),
      firstName: 'Abuja',
      lastName: 'Staff',
      branchCode: 'ABUJA001',
      role: staffRole,
    },
  ];

  for (const staffUser of staffUsers) {
    const user = await prisma.user.upsert({
      where: { email: staffUser.email },
      update: {},
      create: {
        email: staffUser.email,
        passwordHash: staffPasswordHash,
        firstName: staffUser.firstName,
        lastName: staffUser.lastName,
        status: 'ACTIVE',
      },
    });

    await prisma.customer.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    });

    const locationId = locationIds.get(staffUser.branchCode);
    if (!locationId) {
      continue;
    }

    await prisma.userLocation.upsert({
      where: { userId_locationId: { userId: user.id, locationId } },
      update: { primaryRoleId: staffUser.role.id, status: 'ACTIVE' },
      create: {
        userId: user.id,
        locationId,
        primaryRoleId: staffUser.role.id,
        status: 'ACTIVE',
        assignedById: admin.id,
      },
    });

    await prisma.userRole.upsert({
      where: {
        userId_roleId_locationId: {
          userId: user.id,
          roleId: staffUser.role.id,
          locationId,
        },
      },
      update: {},
      create: {
        userId: user.id,
        roleId: staffUser.role.id,
        locationId,
        grantedById: admin.id,
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
