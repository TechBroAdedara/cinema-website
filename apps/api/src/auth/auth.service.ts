import { Prisma } from '@cinema/database';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthenticatedUser, AuthTokens } from '@cinema/shared-types';
import jwt from 'jsonwebtoken';
import { PrismaService } from '../database/prisma.service';
import { addDays, hashPassword, hashToken, newOpaqueToken, verifyPassword } from './token.util';
import type { RegisterResult, RequestMetadata } from './auth-service.interface';

type UserRecord = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  passwordHash: string;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  deletedAt: Date | null;
};

@Injectable()
export class AuthService {
  private readonly maxFailedAttempts = 5;
  private readonly lockMinutes = 15;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async register(input: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
  }): Promise<RegisterResult> {
    const customerRole = await this.prisma.role.findUnique({ where: { name: 'CUSTOMER' } });
    if (!customerRole) {
      throw new Error('CUSTOMER role is missing; run database seed');
    }

    const passwordHash = await hashPassword(input.password);
    try {
      const user = await this.prisma.user.create({
        data: {
          email: input.email,
          passwordHash,
          firstName: input.firstName,
          lastName: input.lastName,
          phone: input.phone,
          roles: { create: { roleId: customerRole.id } },
          customer: {
            create: {
              email: input.email,
              phone: input.phone,
              firstName: input.firstName,
              lastName: input.lastName,
            },
          },
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
        },
      });
      return { ...user, roles: ['CUSTOMER'] };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ code: 'EMAIL_IN_USE', message: 'Email address is already registered' });
      }
      throw error;
    }
  }

  async login(input: { email: string; password: string }, metadata: RequestMetadata): Promise<AuthTokens> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!this.isLoginEligible(user)) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenException({ code: 'ACCOUNT_LOCKED', message: 'Account is temporarily locked' });
    }

    const validPassword = await verifyPassword(input.password, user.passwordHash);
    if (!validPassword) {
      await this.registerFailedAttempt(user);
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    return this.issueTokens(user, metadata);
  }

  async refresh(rawToken: string, metadata: RequestMetadata): Promise<AuthTokens> {
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: { user: true },
    });

    if (
      !existing ||
      existing.revokedAt ||
      existing.expiresAt <= new Date() ||
      !this.isLoginEligible(existing.user)
    ) {
      throw new UnauthorizedException({ code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token is invalid' });
    }

    const nextRawToken = newOpaqueToken();
    const replacement = await this.prisma.refreshToken.create({
      data: {
        userId: existing.userId,
        tokenHash: hashToken(nextRawToken),
        expiresAt: this.refreshExpiry(),
        rotatedFromId: existing.id,
        userAgent: metadata.userAgent,
        ipAddress: metadata.ipAddress,
      },
    });

    await this.prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), rotatedTo: { connect: { id: replacement.id } } },
    });

    const principal = await this.getPrincipal(existing.user);
    return {
      accessToken: this.signAccessToken(principal),
      refreshToken: nextRawToken,
      expiresIn: this.accessTokenSeconds(),
    };
  }

  async logout(rawToken: string): Promise<void> {
    if (!rawToken) {
      return;
    }
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !this.isLoginEligible(user)) {
      return;
    }

    const token = newOpaqueToken();
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: addDays(new Date(), 1),
      },
    });
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const resetToken = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!resetToken || resetToken.usedAt || resetToken.expiresAt <= new Date()) {
      throw new UnauthorizedException({ code: 'INVALID_RESET_TOKEN', message: 'Reset token is invalid or expired' });
    }

    const passwordHash = await hashPassword(password);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: resetToken.userId }, data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null } }),
      this.prisma.passwordResetToken.update({ where: { id: resetToken.id }, data: { usedAt: new Date() } }),
      this.prisma.refreshToken.updateMany({
        where: { userId: resetToken.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  async getPrincipal(user: Pick<UserRecord, 'id' | 'email' | 'firstName' | 'lastName'>): Promise<AuthenticatedUser> {
    const roleAssignments = await this.prisma.userRole.findMany({
      where: { userId: user.id },
      select: { roleId: true, role: { select: { name: true } }, locationId: true },
    });
    const roleIds = [...new Set(roleAssignments.map((assignment) => assignment.roleId))];
    const roleNames = [...new Set(roleAssignments.map((assignment) => assignment.role.name))];

    const rolePermissions = roleIds.length
      ? await this.prisma.rolePermission.findMany({
          where: { roleId: { in: roleIds } },
          select: { permission: { select: { key: true } } },
        })
      : [];

    const overrides = await this.prisma.permissionOverride.findMany({
      where: { userId: user.id },
      select: { effect: true, locationId: true, permission: { select: { key: true } } },
    });

    const permissions = new Set(rolePermissions.map((item) => item.permission.key));
    const locationPermissions: Record<string, string[]> = {};
    const locationDeniedPermissions: Record<string, string[]> = {};
    const overrideLocationIds = new Set<string>();

    for (const override of overrides) {
      const key = override.permission.key;
      if (!override.locationId) {
        if (override.effect === 'GRANT') {
          permissions.add(key);
        } else {
          permissions.delete(key);
        }
        continue;
      }

      const target = override.effect === 'GRANT' ? locationPermissions : locationDeniedPermissions;
      const keys = target[override.locationId] ?? [];
      if (!keys.includes(key)) {
        keys.push(key);
      }
      target[override.locationId] = keys;
      if (override.effect === 'GRANT') {
        overrideLocationIds.add(override.locationId);
      }
    }

    const assignments = await this.prisma.userLocation.findMany({
      where: { userId: user.id, status: 'ACTIVE' },
      select: { locationId: true },
    });
    const locationIds = [
      ...new Set([
        ...assignments.map((assignment) => assignment.locationId),
        ...roleAssignments
          .filter((assignment) => assignment.locationId)
          .map((assignment) => assignment.locationId as string),
        ...overrideLocationIds,
      ]),
    ];

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roles: roleNames,
      permissions: [...permissions],
      locationIds,
      locationPermissions,
      locationDeniedPermissions,
      isSuperAdmin: roleAssignments.some(
        (assignment) => assignment.role.name === 'SUPER_ADMIN' && !assignment.locationId,
      ),
    };
  }

  private isLoginEligible(user: UserRecord | null): user is UserRecord {
    return Boolean(user && user.status === 'ACTIVE' && !user.deletedAt);
  }

  private async registerFailedAttempt(user: UserRecord): Promise<void> {
    const failedAttempts = user.failedLoginAttempts + 1;
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: failedAttempts,
        lockedUntil:
          failedAttempts >= this.maxFailedAttempts
            ? new Date(Date.now() + this.lockMinutes * 60_000)
            : null,
      },
    });
  }

  private refreshExpiry(): Date {
    return addDays(new Date(), this.config.getOrThrow<number>('auth.refreshTtlDays'));
  }

  private async issueTokens(user: UserRecord, metadata: RequestMetadata): Promise<AuthTokens> {
    const principal = await this.getPrincipal(user);
    const refreshToken = newOpaqueToken();
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: this.refreshExpiry(),
        userAgent: metadata.userAgent,
        ipAddress: metadata.ipAddress,
      },
    });

    return {
      accessToken: this.signAccessToken(principal),
      refreshToken,
      expiresIn: this.accessTokenSeconds(),
    };
  }

  private signAccessToken(principal: AuthenticatedUser): string {
    const options: jwt.SignOptions = {
      expiresIn: this.config.getOrThrow<string>('auth.accessTtl') as jwt.SignOptions['expiresIn'],
      issuer: 'heritage-cinema-api',
      audience: 'heritage-cinema-web',
    };
    return jwt.sign(
      {
        sub: principal.id,
        email: principal.email,
        roles: principal.roles,
        permissions: principal.permissions,
        locationIds: principal.locationIds,
        isSuperAdmin: principal.isSuperAdmin,
      },
      this.config.getOrThrow<string>('auth.accessSecret'),
      options,
    );
  }

  private accessTokenSeconds(): number {
    const ttl = this.config.getOrThrow<string>('auth.accessTtl');
    const match = /^(\d+)([smhd])$/.exec(ttl);
    if (!match) {
      return 900;
    }
    const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86_400 };
    return Number(match[1]) * multipliers[match[2]];
  }
}
