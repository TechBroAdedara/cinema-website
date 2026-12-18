import { Prisma } from '@cinema/database';
import type {
  AuthenticatedUser,
  CreatePromotionInput,
  PromotionQueryInput,
  PromotionValidationResult,
  SetPromotionStatusInput,
  UpdatePromotionInput,
  ValidatePromotionInput,
} from '@cinema/shared-types';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

const promotionInclude = {
  locations: { include: { location: true } },
  movies: { include: { movie: true } },
  showtimes: true,
} satisfies Prisma.PromotionInclude;

@Injectable()
export class PromotionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreatePromotionInput, principal: AuthenticatedUser) {
    await this.validateRestrictions(
      principal,
      input.locationIds,
      input.movieIds,
      input.showtimeIds,
    );
    try {
      return await this.prisma.promotion.create({
        data: {
          code: input.code ?? null,
          name: input.name,
          type: input.type,
          value: input.value,
          currency: input.currency,
          startsAt: new Date(input.startsAt),
          endsAt: new Date(input.endsAt),
          usageLimit: input.usageLimit ?? null,
          minimumAmountMinor: input.minimumAmountMinor,
          customerEligibility: input.customerEligibility,
          stackable: input.stackable,
          priority: input.priority,
          status: input.status,
          locations: { create: input.locationIds.map((locationId) => ({ locationId })) },
          movies: { create: input.movieIds.map((movieId) => ({ movieId })) },
          showtimes: { create: input.showtimeIds.map((showtimeId) => ({ showtimeId })) },
        },
        include: promotionInclude,
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async findAll(principal: AuthenticatedUser, query: PromotionQueryInput = {}) {
    return this.prisma.promotion.findMany({
      where: {
        deletedAt: null,
        ...(query.status ? { status: query.status } : {}),
        ...(query.code ? { code: query.code } : {}),
        ...this.scopeFilter(principal),
      },
      include: promotionInclude,
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findPublicActive(locationId?: string) {
    const now = new Date();
    return this.prisma.promotion.findMany({
      where: {
        deletedAt: null,
        status: 'ACTIVE',
        startsAt: { lte: now },
        endsAt: { gte: now },
        OR: [
          { locations: { none: {} } },
          ...(locationId ? [{ locations: { some: { locationId } } }] : []),
        ],
      },
      select: {
        id: true,
        name: true,
        type: true,
        value: true,
        currency: true,
        startsAt: true,
        endsAt: true,
        minimumAmountMinor: true,
        locations: { select: { locationId: true } },
      },
      orderBy: [{ priority: 'desc' }, { endsAt: 'asc' }],
    });
  }

  async findOne(id: string, principal: AuthenticatedUser) {
    const promotion = await this.prisma.promotion.findFirst({
      where: { id, deletedAt: null, ...this.scopeFilter(principal) },
      include: promotionInclude,
    });
    if (!promotion) {
      throw new NotFoundException({ code: 'PROMOTION_NOT_FOUND', message: 'Promotion not found' });
    }
    return promotion;
  }

  async update(id: string, input: UpdatePromotionInput, principal: AuthenticatedUser) {
    const existing = await this.findOne(id, principal);
    await this.validateRestrictions(
      principal,
      input.locationIds ?? existing.locations.map((item) => item.locationId),
      input.movieIds ?? existing.movies.map((item) => item.movieId),
      input.showtimeIds ?? existing.showtimes.map((item) => item.showtimeId),
    );

    const { locationIds, movieIds, showtimeIds, startsAt, endsAt, ...rest } = input;
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (locationIds) {
          await tx.promotionLocation.deleteMany({ where: { promotionId: id } });
          await tx.promotionLocation.createMany({ data: locationIds.map((locationId) => ({ promotionId: id, locationId })) });
        }
        if (movieIds) {
          await tx.promotionMovie.deleteMany({ where: { promotionId: id } });
          await tx.promotionMovie.createMany({ data: movieIds.map((movieId) => ({ promotionId: id, movieId })) });
        }
        if (showtimeIds) {
          await tx.promotionShowtime.deleteMany({ where: { promotionId: id } });
          await tx.promotionShowtime.createMany({
            data: showtimeIds.map((showtimeId) => ({ promotionId: id, showtimeId })),
          });
        }
        return tx.promotion.update({
          where: { id },
          data: {
            ...rest,
            ...(startsAt ? { startsAt: new Date(startsAt) } : {}),
            ...(endsAt ? { endsAt: new Date(endsAt) } : {}),
          },
          include: promotionInclude,
        });
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async setStatus(id: string, input: SetPromotionStatusInput, principal: AuthenticatedUser) {
    await this.findOne(id, principal);
    return this.prisma.promotion.update({
      where: { id },
      data: { status: input.status },
      include: promotionInclude,
    });
  }

  async remove(id: string, principal: AuthenticatedUser) {
    await this.findOne(id, principal);
    return this.prisma.promotion.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async validate(input: ValidatePromotionInput): Promise<PromotionValidationResult> {
    const now = new Date();
    const promotion = await this.prisma.promotion.findFirst({
      where: {
        code: input.code,
        deletedAt: null,
        status: 'ACTIVE',
        startsAt: { lte: now },
        endsAt: { gte: now },
      },
      include: promotionInclude,
    });

    const invalid = (reason: string): PromotionValidationResult => ({
      valid: false,
      code: input.code,
      discountMinor: 0,
      totalMinor: input.amountMinor,
      currency: input.currency,
      reason,
    });

    if (!promotion) {
      return invalid('PROMOTION_NOT_FOUND');
    }
    if (promotion.currency !== input.currency) {
      return invalid('CURRENCY_MISMATCH');
    }
    if (
      promotion.customerEligibility !== 'ALL' &&
      promotion.customerEligibility !== input.customerType
    ) {
      return invalid('PROMOTION_NOT_ELIGIBLE');
    }
    if (promotion.usageLimit !== null && promotion.usedCount >= promotion.usageLimit) {
      return invalid('PROMOTION_LIMIT_REACHED');
    }
    if (input.amountMinor < promotion.minimumAmountMinor) {
      return invalid('PROMOTION_MINIMUM_NOT_MET');
    }
    if (promotion.locations.length && !input.locationId) {
      return invalid('PROMOTION_RESTRICTED');
    }
    if (
      promotion.locations.length &&
      !promotion.locations.some((item) => item.locationId === input.locationId)
    ) {
      return invalid('PROMOTION_RESTRICTED');
    }
    if (promotion.movies.length && !input.movieId) {
      return invalid('PROMOTION_RESTRICTED');
    }
    if (promotion.movies.length && !promotion.movies.some((item) => item.movieId === input.movieId)) {
      return invalid('PROMOTION_RESTRICTED');
    }
    if (promotion.showtimes.length && !input.showtimeId) {
      return invalid('PROMOTION_RESTRICTED');
    }
    if (
      promotion.showtimes.length &&
      !promotion.showtimes.some((item) => item.showtimeId === input.showtimeId)
    ) {
      return invalid('PROMOTION_RESTRICTED');
    }

    const discountMinor =
      promotion.type === 'PERCENTAGE'
        ? Math.min(input.amountMinor, Math.floor((input.amountMinor * promotion.value) / 10000))
        : Math.min(input.amountMinor, promotion.value);

    return {
      valid: true,
      code: promotion.code ?? undefined,
      promotionId: promotion.id,
      name: promotion.name,
      discountMinor,
      totalMinor: input.amountMinor - discountMinor,
      currency: promotion.currency,
    };
  }

  private async validateRestrictions(
    principal: AuthenticatedUser,
    locationIds: string[],
    movieIds: string[],
    showtimeIds: string[],
  ): Promise<void> {
    if (!principal.isSuperAdmin && locationIds.some((id) => !principal.locationIds.includes(id))) {
      throw new ForbiddenException({
        code: 'LOCATION_FORBIDDEN',
        message: 'Location is outside your assigned scope',
      });
    }
    if (locationIds.length) {
      const count = await this.prisma.location.count({
        where: { id: { in: locationIds }, deletedAt: null },
      });
      if (count !== new Set(locationIds).size) {
        throw new BadRequestException({ code: 'LOCATION_NOT_FOUND', message: 'One or more locations do not exist' });
      }
    }
    if (movieIds.length) {
      const count = await this.prisma.movie.count({
        where: { id: { in: movieIds }, deletedAt: null },
      });
      if (count !== new Set(movieIds).size) {
        throw new BadRequestException({ code: 'MOVIE_NOT_FOUND', message: 'One or more movies do not exist' });
      }
    }
    if (showtimeIds.some((id) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) {
      throw new BadRequestException({ code: 'INVALID_SHOWTIME_ID', message: 'Invalid showtime id' });
    }
  }

  private scopeFilter(principal: AuthenticatedUser): Prisma.PromotionWhereInput {
    if (principal.isSuperAdmin) {
      return {};
    }
    return {
      OR: [
        { locations: { none: {} } },
        { locations: { some: { locationId: { in: principal.locationIds } } } },
      ],
    };
  }

  private throwConflict(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException({ code: 'PROMOTION_CODE_IN_USE', message: 'Promotion code is already in use' });
    }
    throw error;
  }
}
