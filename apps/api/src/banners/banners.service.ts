import { Prisma } from '@cinema/database';
import type {
  AuthenticatedUser,
  BannerQueryInput,
  CreateBannerInput,
  UpdateBannerInput,
} from '@cinema/shared-types';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class BannersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateBannerInput) {
    if (input.locationId) {
      await this.ensureLocationExists(input.locationId);
    }
    this.validateWindow(input.startsAt, input.endsAt);
    return this.prisma.banner.create({
      data: {
        title: input.title,
        desktopImageUrl: input.desktopImageUrl,
        mobileImageUrl: input.mobileImageUrl,
        linkUrl: input.linkUrl,
        locationId: input.locationId ?? null,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
      },
    });
  }

  async findAll(principal: AuthenticatedUser) {
    return this.prisma.banner.findMany({
      where: this.scopeFilter(principal),
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(id: string, principal: AuthenticatedUser) {
    const banner = await this.prisma.banner.findFirst({
      where: { id, ...this.scopeFilter(principal) },
    });
    if (!banner) {
      throw new NotFoundException({ code: 'BANNER_NOT_FOUND', message: 'Banner not found' });
    }
    return banner;
  }

  async findPublic(query: BannerQueryInput = {}) {
    const now = new Date();
    return this.prisma.banner.findMany({
      where: {
        isActive: true,
        ...(query.locationId
          ? { OR: [{ locationId: null }, { locationId: query.locationId }] }
          : { locationId: null }),
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async update(id: string, input: UpdateBannerInput, principal: AuthenticatedUser) {
    const existing = await this.findOne(id, principal);
    if (input.locationId) {
      await this.ensureLocationExists(input.locationId);
    }
    this.validateWindow(input.startsAt ?? existing.startsAt?.toISOString(), input.endsAt ?? existing.endsAt?.toISOString());

    return this.prisma.banner.update({
      where: { id },
      data: {
        ...input,
        ...(input.startsAt === undefined ? {} : { startsAt: input.startsAt ? new Date(input.startsAt) : null }),
        ...(input.endsAt === undefined ? {} : { endsAt: input.endsAt ? new Date(input.endsAt) : null }),
      },
    });
  }

  async remove(id: string, principal: AuthenticatedUser) {
    await this.findOne(id, principal);
    await this.prisma.banner.delete({ where: { id } });
    return { id, deleted: true };
  }

  private async ensureLocationExists(locationId: string): Promise<void> {
    const count = await this.prisma.location.count({ where: { id: locationId, deletedAt: null } });
    if (!count) {
      throw new BadRequestException({ code: 'LOCATION_NOT_FOUND', message: 'Location not found' });
    }
  }

  private validateWindow(startsAt: string | null | undefined, endsAt: string | null | undefined): void {
    if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
      throw new BadRequestException({ code: 'INVALID_BANNER_WINDOW', message: 'endsAt must be after startsAt' });
    }
  }

  private scopeFilter(principal: AuthenticatedUser): Prisma.BannerWhereInput {
    if (principal.isSuperAdmin) {
      return {};
    }
    return {
      OR: [{ locationId: null }, { locationId: { in: principal.locationIds } }],
    };
  }
}
