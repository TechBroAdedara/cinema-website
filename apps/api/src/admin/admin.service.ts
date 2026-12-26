import { Prisma } from '@cinema/database';
import type {
  AuthenticatedUser,
  AssignUserLocationInput,
  GrantRoleInput,
  PermissionOverrideInput,
} from '@cinema/shared-types';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { AdminBookingQueryInput, AuditQueryInput, DashboardQueryInput, ReportQueryInput, UpdateSettingInput } from '@cinema/validation';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(principal: AuthenticatedUser) {
    return this.prisma.user.findMany({
      where: { deletedAt: null, ...this.userScopeFilter(principal) },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        status: true,
        createdAt: true,
        roles: { select: { role: { select: { name: true } }, locationId: true } },
        locationAssignments: { select: { locationId: true, status: true } },
      },
      orderBy: { email: 'asc' },
    });
  }

  async listRoles() {
    return this.prisma.role.findMany({
      select: {
        id: true,
        name: true,
        description: true,
        isSystem: true,
        permissions: { select: { permission: { select: { key: true } } } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async listPermissions() {
    return this.prisma.permission.findMany({
      select: { id: true, key: true, description: true },
      orderBy: { key: 'asc' },
    });
  }

  async assignUserLocation(input: AssignUserLocationInput, principal: AuthenticatedUser) {
    await this.ensureUser(input.userId);
    await this.ensureLocation(input.locationId);
    await this.ensureRole(input.primaryRoleId);

    return this.prisma.userLocation.upsert({
      where: { userId_locationId: { userId: input.userId, locationId: input.locationId } },
      update: { primaryRoleId: input.primaryRoleId, status: 'ACTIVE' },
      create: {
        userId: input.userId,
        locationId: input.locationId,
        primaryRoleId: input.primaryRoleId,
        status: 'ACTIVE',
        assignedById: principal.id,
      },
    });
  }

  async listUserLocations(userId: string, principal: AuthenticatedUser) {
    return this.prisma.userLocation.findMany({
      where: {
        userId,
        ...(principal.isSuperAdmin ? {} : { locationId: { in: principal.locationIds } }),
      },
      include: { location: { select: { id: true, name: true, branchCode: true } }, primaryRole: { select: { name: true } } },
    });
  }

  async grantRole(input: GrantRoleInput, principal: AuthenticatedUser) {
    await this.ensureUser(input.userId);
    await this.ensureRole(input.roleId);
    if (input.locationId) {
      await this.ensureLocation(input.locationId);
    }

    const locationId = input.locationId ?? null;
    if (locationId) {
      return this.prisma.userRole.upsert({
        where: {
          userId_roleId_locationId: { userId: input.userId, roleId: input.roleId, locationId },
        },
        update: { grantedById: principal.id },
        create: {
          userId: input.userId,
          roleId: input.roleId,
          locationId,
          grantedById: principal.id,
        },
      });
    }

    const existing = await this.prisma.userRole.findFirst({
      where: { userId: input.userId, roleId: input.roleId, locationId: null },
      select: { id: true },
    });
    if (existing) {
      return this.prisma.userRole.update({
        where: { id: existing.id },
        data: { grantedById: principal.id },
      });
    }
    return this.prisma.userRole.create({
      data: {
        userId: input.userId,
        roleId: input.roleId,
        grantedById: principal.id,
      },
    });
  }

  async setPermissionOverride(input: PermissionOverrideInput, principal: AuthenticatedUser) {
    await this.ensureUser(input.userId);
    await this.ensurePermission(input.permissionId);
    if (input.locationId) {
      await this.ensureLocation(input.locationId);
    }

    const locationId = input.locationId ?? null;
    const data = {
      effect: input.effect,
      reason: input.reason,
      createdById: principal.id,
    };

    if (locationId) {
      return this.prisma.permissionOverride.upsert({
        where: {
          userId_permissionId_locationId: {
            userId: input.userId,
            permissionId: input.permissionId,
            locationId,
          },
        },
        update: data,
        create: {
          userId: input.userId,
          permissionId: input.permissionId,
          locationId,
          ...data,
        },
      });
    }

    const existing = await this.prisma.permissionOverride.findFirst({
      where: { userId: input.userId, permissionId: input.permissionId, locationId: null },
      select: { id: true },
    });
    if (existing) {
      return this.prisma.permissionOverride.update({ where: { id: existing.id }, data });
    }
    return this.prisma.permissionOverride.create({
      data: {
        userId: input.userId,
        permissionId: input.permissionId,
        ...data,
      },
    });
  }

  async listUserPermissions(userId: string) {
    await this.ensureUser(userId);
    const [assignments, rolePermissions, overrides] = await Promise.all([
      this.prisma.userRole.findMany({
        where: { userId },
        select: { role: { select: { name: true } }, locationId: true },
      }),
      this.prisma.rolePermission.findMany({
        where: { role: { users: { some: { userId } } } },
        select: { permission: { select: { key: true } } },
      }),
      this.prisma.permissionOverride.findMany({
        where: { userId },
        select: {
          effect: true,
          locationId: true,
          permission: { select: { key: true } },
        },
      }),
    ]);

    return {
      roles: [...new Set(assignments.map((assignment) => assignment.role.name))],
      permissions: [...new Set(rolePermissions.map((item) => item.permission.key))],
      overrides,
    };
  }

  private userScopeFilter(principal: AuthenticatedUser): Prisma.UserWhereInput {
    return principal.isSuperAdmin
      ? {}
      : {
          OR: [
            { locationAssignments: { some: { locationId: { in: principal.locationIds } } } },
            { roles: { some: { locationId: { in: principal.locationIds } } } },
          ],
        };
  }

  private async ensureUser(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found' });
    }
  }

  private async ensureRole(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id }, select: { id: true } });
    if (!role) {
      throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: 'Role not found' });
    }
  }

  private async ensurePermission(id: string) {
    const permission = await this.prisma.permission.findUnique({ where: { id }, select: { id: true } });
    if (!permission) {
      throw new NotFoundException({ code: 'PERMISSION_NOT_FOUND', message: 'Permission not found' });
    }
  }

  private async ensureLocation(id: string) {
    const location = await this.prisma.location.findUnique({ where: { id }, select: { id: true } });
    if (!location) {
      throw new NotFoundException({ code: 'LOCATION_NOT_FOUND', message: 'Location not found' });
    }
  }

  async dashboard(principal: AuthenticatedUser, query: DashboardQueryInput) {
    const where = this.bookingWhere(principal, query);
    const paymentWhere = this.paymentWhere(principal, query);
    const [bookings, payments, refunds, activeHolds, ticketsUsed] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        select: {
          id: true, status: true, totalMinor: true, discountMinor: true, currency: true, createdAt: true,
          showtime: { select: { locationId: true, location: { select: { name: true } } } },
        },
      }),
      this.prisma.payment.findMany({
        where: paymentWhere,
        select: { amountMinor: true, status: true, currency: true, booking: { select: { showtime: { select: { locationId: true, location: { select: { name: true } } } } } } },
      }),
      this.prisma.refund.findMany({
        where: { status: 'PROCESSED', processedAt: this.dateRange(query), ...(principal.isSuperAdmin ? {} : { payment: { booking: { showtime: { locationId: { in: principal.locationIds } } } } }) , ...(query.locationId ? { payment: { booking: { showtime: { locationId: query.locationId } } } } : {}) },
        select: { amountMinor: true, currency: true, payment: { select: { booking: { select: { showtime: { select: { locationId: true, location: { select: { name: true } } } } } } } } },
      }),
      this.prisma.booking.count({ where: { ...where, status: 'PENDING_PAYMENT', expiresAt: { gt: new Date() } } }),
      this.prisma.ticket.count({ where: { status: 'USED', usedAt: this.dateRange(query), ...(principal.isSuperAdmin ? {} : { booking: { showtime: { locationId: { in: principal.locationIds } } } }), ...(query.locationId ? { booking: { showtime: { locationId: query.locationId } } } : {}) } }),
    ]);

    const confirmed = bookings.filter((b) => b.status === 'CONFIRMED');
    const grossMinor = confirmed.reduce((s, b) => s + b.totalMinor + b.discountMinor, 0);
    const discountMinor = confirmed.reduce((s, b) => s + b.discountMinor, 0);
    const refundMinor = refunds.reduce((s, r) => s + r.amountMinor, 0);
    const netMinor = grossMinor - discountMinor - refundMinor;
    const byLocation = new Map<string, { locationId: string; name: string; bookings: number; grossMinor: number; discountMinor: number; refundMinor: number; netMinor: number }>();
    for (const b of confirmed) {
      const loc = b.showtime.location;
      const row = byLocation.get(loc.name) ?? { locationId: b.showtime.locationId, name: loc.name, bookings: 0, grossMinor: 0, discountMinor: 0, refundMinor: 0, netMinor: 0 };
      row.bookings += 1; row.grossMinor += b.totalMinor + b.discountMinor; row.discountMinor += b.discountMinor; row.netMinor += b.totalMinor;
      byLocation.set(loc.name, row);
    }
    for (const r of refunds) {
      const name = r.payment.booking.showtime.location.name;
      const row = byLocation.get(name);
      if (row) { row.refundMinor += r.amountMinor; row.netMinor -= r.amountMinor; }
    }
    return {
      scope: { isSuperAdmin: principal.isSuperAdmin, locationId: query.locationId ?? null },
      range: { from: query.from ?? null, to: query.to ?? null },
      metrics: {
        bookings: bookings.length,
        confirmedBookings: confirmed.length,
        grossMinor,
        discountMinor,
        refundMinor,
        netMinor,
        successfulPayments: payments.filter((p) => p.status === 'SUCCESS').length,
        activeHolds,
        ticketsUsed,
        currency: bookings[0]?.currency ?? payments[0]?.currency ?? 'NGN',
      },
      locations: [...byLocation.values()].sort((a,b) => b.netMinor - a.netMinor),
      recentBookings: bookings.sort((a,b)=> b.createdAt.getTime()-a.createdAt.getTime()).slice(0, 8).map((b) => ({ id: b.id, status: b.status, totalMinor: b.totalMinor, currency: b.currency, createdAt: b.createdAt, location: b.showtime.location.name })),
    };
  }

  async listBookings(principal: AuthenticatedUser, query: AdminBookingQueryInput) {
    const where: Prisma.BookingWhereInput = {
      ...this.bookingWhere(principal, query),
      ...(query.status ? { status: query.status } : {}),
      ...(query.q ? {
        OR: [
          { reference: { contains: query.q, mode: 'insensitive' } },
          { email: { contains: query.q, mode: 'insensitive' } },
          { firstName: { contains: query.q, mode: 'insensitive' } },
          { lastName: { contains: query.q, mode: 'insensitive' } },
        ],
      } : {}),
    };
    const [total, items] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        include: {
          showtime: { select: { startsAt: true, movie: { select: { title: true } }, location: { select: { id: true, name: true } }, screen: { select: { name: true } } } },
          payments: { select: { id: true, status: true, reference: true, amountMinor: true, currency: true }, orderBy: { createdAt: 'desc' }, take: 1 },
          _count: { select: { seats: true, tickets: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);
    return { items, meta: { page: query.page, limit: query.limit, total } };
  }

  async getBooking(principal: AuthenticatedUser, id: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        showtime: { include: { movie: { select: { title: true } }, location: { select: { id: true, name: true } }, screen: { select: { name: true } } } },
        seats: { orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }] },
        payments: { orderBy: { createdAt: 'desc' } },
        tickets: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!booking) throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found' });
    this.assertLocationAccess(principal, booking.showtime.locationId);
    return booking;
  }

  async auditLogs(principal: AuthenticatedUser, query: AuditQueryInput) {
    if (query.locationId) this.assertLocationAccess(principal, query.locationId);
    const where: Prisma.AuditLogWhereInput = {
      ...(query.action ? { action: { contains: query.action, mode: 'insensitive' } } : {}),
      ...(principal.isSuperAdmin
        ? (query.locationId ? { locationId: query.locationId } : {})
        : { locationId: query.locationId ?? { in: principal.locationIds } }),
    };
    const [total, items] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        include: { actor: { select: { id: true, email: true, firstName: true, lastName: true } }, location: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);
    return { items, meta: { page: query.page, limit: query.limit, total } };
  }

  async report(principal: AuthenticatedUser, query: ReportQueryInput) {
    const dashboard = await this.dashboard(principal, query);
    const bookings = await this.prisma.booking.findMany({
      where: { ...this.bookingWhere(principal, query), status: 'CONFIRMED' },
      select: {
        reference: true, status: true, totalMinor: true, discountMinor: true, currency: true, createdAt: true,
        showtime: { select: { startsAt: true, movie: { select: { title: true } }, location: { select: { name: true } }, screen: { select: { name: true, capacity: true } } } },
          quantity: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    const rows = bookings.map((b) => {
      const grossMinor = b.totalMinor + b.discountMinor;
      const netMinor = b.totalMinor; // refunds applied separately in totals; row-level net pre-refund
      return {
        reference: b.reference,
        createdAt: b.createdAt.toISOString(),
        location: b.showtime.location.name,
        movie: b.showtime.movie.title,
        screen: b.showtime.screen.name,
        startsAt: b.showtime.startsAt.toISOString(),
          seats: b.quantity,
        capacity: b.showtime.screen.capacity,
        grossMinor,
        discountMinor: b.discountMinor,
        netMinor,
        currency: b.currency,
        status: b.status,
      };
    });
    return { ...dashboard, rows };
  }

  async transactions(principal: AuthenticatedUser, query: ReportQueryInput) {
    const where = this.paymentWhere(principal, query);
    const [total, items] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.payment.findMany({
        where,
        include: {
          booking: { select: { reference: true, email: true, showtime: { select: { location: { select: { name: true } } } } } },
          refunds: { select: { id: true, reference: true, amountMinor: true, status: true, reason: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);
    return { items, meta: { total } };
  }

  async listSettings(principal: AuthenticatedUser) {
    if (!principal.isSuperAdmin && !principal.permissions.includes('settings.manage')) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Missing permission settings.manage' });
    }
    const settings = await this.prisma.systemSetting.findMany({ orderBy: { key: 'asc' } });
    return settings.map((s) => ({
      key: s.key,
      value: s.isSecret ? null : s.value,
      isSecret: s.isSecret,
      masked: s.isSecret,
      updatedAt: s.updatedAt,
    }));
  }

  async updateSetting(input: UpdateSettingInput, principal: AuthenticatedUser) {
    if (!principal.isSuperAdmin && !principal.permissions.includes('settings.manage')) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Missing permission settings.manage' });
    }
    const existing = await this.prisma.systemSetting.findUnique({ where: { key: input.key } });
    if (!existing) throw new NotFoundException({ code: 'SETTING_NOT_FOUND', message: 'Setting not found' });
    const updated = await this.prisma.systemSetting.update({
      where: { key: input.key },
      data: { value: input.value as Prisma.InputJsonValue, updatedById: principal.id },
    });
    await this.prisma.auditLog.create({
      data: {
        actorUserId: principal.id,
        action: 'settings.update',
        entityType: 'SystemSetting',
        entityId: updated.id,
        before: existing.value as Prisma.InputJsonValue,
        after: updated.value as Prisma.InputJsonValue,
      },
    });
    return { key: updated.key, value: updated.isSecret ? null : updated.value, isSecret: updated.isSecret, updatedAt: updated.updatedAt };
  }

  private bookingWhere(principal: AuthenticatedUser, query: { from?: Date; to?: Date; locationId?: string }): Prisma.BookingWhereInput {
    if (query.locationId) this.assertLocationAccess(principal, query.locationId);
    return {
      createdAt: this.dateRange(query),
      ...(principal.isSuperAdmin
        ? (query.locationId ? { showtime: { locationId: query.locationId } } : {})
        : { showtime: { locationId: query.locationId ?? { in: principal.locationIds } } }),
    };
  }

  private paymentWhere(principal: AuthenticatedUser, query: { from?: Date; to?: Date; locationId?: string }): Prisma.PaymentWhereInput {
    if (query.locationId) this.assertLocationAccess(principal, query.locationId);
    return {
      createdAt: this.dateRange(query),
      ...(principal.isSuperAdmin
        ? (query.locationId ? { booking: { showtime: { locationId: query.locationId } } } : {})
        : { booking: { showtime: { locationId: query.locationId ?? { in: principal.locationIds } } } }),
    };
  }

  private showtimeLocationFilter(principal: AuthenticatedUser, locationId?: string): Prisma.SeatHoldWhereInput {
    if (locationId) this.assertLocationAccess(principal, locationId);
    return principal.isSuperAdmin
      ? (locationId ? { showtime: { locationId } } : {})
      : { showtime: { locationId: locationId ?? { in: principal.locationIds } } };
  }

  private dateRange(query: { from?: Date; to?: Date }): Prisma.DateTimeFilter | undefined {
    if (!query.from && !query.to) return undefined;
    return { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) };
  }

  private assertLocationAccess(principal: AuthenticatedUser, locationId: string) {
    if (principal.isSuperAdmin) return;
    if (!principal.locationIds.includes(locationId)) {
      throw new ForbiddenException({ code: 'LOCATION_FORBIDDEN', message: 'Location is outside your assigned scope' });
    }
  }
}
