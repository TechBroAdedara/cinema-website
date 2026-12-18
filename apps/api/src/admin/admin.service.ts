import { Prisma } from '@cinema/database';
import type {
  AuthenticatedUser,
  AssignUserLocationInput,
  GrantRoleInput,
  PermissionOverrideInput,
} from '@cinema/shared-types';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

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
}
