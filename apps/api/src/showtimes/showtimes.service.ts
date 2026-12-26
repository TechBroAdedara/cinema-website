import { Prisma } from '@cinema/database';
import type {
  AuthenticatedUser,
  CancelShowtimeInput,
  CreateShowtimeInput,
  PublicShowtimeQueryInput,
  SetShowtimePricesInput,
  SetShowtimeStatusInput,
  ShowtimePriceInput,
  ShowtimeQueryInput,
  UpdateShowtimeInput,
} from '@cinema/shared-types';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

type SeatCategoryValue = ShowtimePriceInput['seatCategory'];

const showtimeInclude = {
  movie: true,
  location: { select: { id: true, name: true, branchCode: true, currency: true, timezone: true } },
  screen: { select: { id: true, name: true, number: true, type: true, capacity: true } },
  layoutVersion: { select: { id: true, version: true, isActive: true } },
  prices: { orderBy: { seatCategory: 'asc' } },
  _count: { select: { screeningSeats: true } },
} satisfies Prisma.ShowtimeInclude;

const publicShowtimeInclude = {
  movie: { select: { id: true, title: true, slug: true, posterUrl: true, synopsis: true, status: true } },
  location: { select: { id: true, name: true, city: true, currency: true, timezone: true } },
  screen: { select: { id: true, name: true, number: true, type: true, capacity: true } },
  prices: { orderBy: { seatCategory: 'asc' } },
  bookings: { select: { quantity: true } },
} satisfies Prisma.ShowtimeInclude;

interface PriceData {
  seatCategory: SeatCategoryValue;
  amountMinor: number;
  currency: string;
  isOverride: boolean;
}

interface LayoutSeat {
  id: string;
  category: SeatCategoryValue;
  status: string;
  isBlocked: boolean;
  rowLabel: string;
  seatNumber: string;
}

@Injectable()
export class ShowtimesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateShowtimeInput, principal: AuthenticatedUser) {
    const location = await this.managedLocation(input.locationId, principal);
    const movie = await this.prisma.movie.findFirst({
      where: { id: input.movieId, deletedAt: null },
    });
    if (!movie) {
      throw new BadRequestException({ code: 'MOVIE_NOT_FOUND', message: 'Movie not found' });
    }

    const screen = await this.activeScreen(input.screenId, location.id);
    const layoutVersionId = input.layoutVersionId ?? null;
    if (layoutVersionId) await this.resolveLayout(layoutVersionId, screen.id, true);

    const bufferBeforeMinutes = input.bufferBeforeMinutes ?? (await this.bufferSetting('showtime.bufferBeforeMinutes'));
    const bufferAfterMinutes = input.bufferAfterMinutes ?? (await this.bufferSetting('showtime.bufferAfterMinutes'));
    const startsAt = new Date(input.startsAt);
    this.validateStartTime(startsAt);
    const endsAt = this.deriveEndTime(startsAt, movie.durationMinutes);

    const seats = layoutVersionId ? await this.layoutSeats(screen.id, layoutVersionId) : [];
    const prices = await this.resolvePriceData(
      input.prices,
      layoutVersionId ? this.categoriesFromSeats(seats) : ['STANDARD'],
      location.currency,
      location.id,
    );

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockScreen(tx, screen.id);
        await this.assertNoConflict(
          tx,
          screen.id,
          this.addMinutes(startsAt, -bufferBeforeMinutes),
          this.addMinutes(endsAt, bufferAfterMinutes),
        );
        const showtime = await tx.showtime.create({
          data: {
            movieId: movie.id,
            locationId: location.id,
            screenId: screen.id,
            layoutVersionId,
            startsAt,
            endsAt,
            bufferBeforeMinutes,
            bufferAfterMinutes,
            status: 'SCHEDULED',
            createdById: principal.id,
          },
        });
        if (layoutVersionId) await this.createScreeningSeats(tx, showtime.id, layoutVersionId, seats);
        await tx.showtimePrice.createMany({ data: prices.map((price) => ({ ...price, showtimeId: showtime.id })) });
        return tx.showtime.findUniqueOrThrow({ where: { id: showtime.id }, include: showtimeInclude });
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async findAll(principal: AuthenticatedUser, query: ShowtimeQueryInput = {}) {
    if (query.locationId) {
      this.ensureLocationScope(query.locationId, principal);
    }
    const range = this.dateRange(query.from, query.to);
    return this.prisma.showtime.findMany({
      where: {
        ...(query.locationId ? { locationId: query.locationId } : {}),
        ...(query.movieId ? { movieId: query.movieId } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(range ? { startsAt: range } : {}),
        ...this.scopeFilter(principal),
      },
      include: showtimeInclude,
      orderBy: { startsAt: 'asc' },
    });
  }

  async findOne(id: string, principal: AuthenticatedUser) {
    const showtime = await this.prisma.showtime.findFirst({
      where: { id, ...this.scopeFilter(principal) },
      include: showtimeInclude,
    });
    if (!showtime) {
      throw new NotFoundException({ code: 'SHOWTIME_NOT_FOUND', message: 'Showtime not found' });
    }
    return showtime;
  }

  async findPublic(query: PublicShowtimeQueryInput) {
    if (query.locationId) await this.ensureLocationExists(query.locationId);
    const range = this.dateRange(query.from, query.to, new Date(), this.addDays(new Date(), 7));
    const rows = await this.prisma.showtime.findMany({
      where: {
        ...(query.locationId ? { locationId: query.locationId } : {}),
        status: 'SCHEDULED',
        ...(query.movieId ? { movieId: query.movieId } : {}),
        ...(range ? { startsAt: range } : {}),
        location: { status: 'ACTIVE', deletedAt: null },
        screen: { status: 'ACTIVE', deletedAt: null },
        movie: { deletedAt: null, status: { in: ['COMING_SOON', 'NOW_SHOWING'] } },
      },
      include: { ...publicShowtimeInclude, bookings: {
        where: { OR: [{ status: 'CONFIRMED' }, { status: 'PENDING_PAYMENT', expiresAt: { gt: new Date() } }] },
        select: { quantity: true },
      } },
      orderBy: { startsAt: 'asc' },
    });

    return rows.map(({ bookings, ...showtime }) => ({
      ...showtime,
      availableSeats: Math.max(0, showtime.screen.capacity - bookings.reduce((sum, booking) => sum + booking.quantity, 0)),
      availableTickets: Math.max(0, showtime.screen.capacity - bookings.reduce((sum, booking) => sum + booking.quantity, 0)),
    }));
  }

  async findCalendar(query: PublicShowtimeQueryInput) {
    const showtimes = await this.findPublic(query);
    const groups = new Map<string, { date: string; showtimeCount: number; movieIds: Set<string> }>();
    for (const showtime of showtimes) {
      const date = showtime.startsAt.toISOString().slice(0, 10);
      const group = groups.get(date) ?? { date, showtimeCount: 0, movieIds: new Set<string>() };
      group.showtimeCount += 1;
      group.movieIds.add(showtime.movie.id);
      groups.set(date, group);
    }
    return Array.from(groups.values())
      .map((group) => ({ date: group.date, showtimeCount: group.showtimeCount, movieCount: group.movieIds.size }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async findSeats(id: string, principal: AuthenticatedUser) {
    await this.findOne(id, principal);
    return this.prisma.screeningSeat.findMany({
      where: { showtimeId: id },
      include: {
        seat: { select: { id: true, identifier: true, rowLabel: true, seatNumber: true, category: true } },
      },
      orderBy: [{ seat: { rowLabel: 'asc' } }, { seat: { seatNumber: 'asc' } }],
    });
  }

  async findPrices(id: string, principal: AuthenticatedUser) {
    await this.findOne(id, principal);
    return this.prisma.showtimePrice.findMany({
      where: { showtimeId: id },
      orderBy: { seatCategory: 'asc' },
    });
  }

  async update(id: string, input: UpdateShowtimeInput, principal: AuthenticatedUser) {
    const current = await this.findOne(id, principal);
    if (current.status === 'CANCELLED') {
      throw new BadRequestException({ code: 'SHOWTIME_CANCELLED', message: 'Cancelled showtimes cannot be edited' });
    }

    const movieId = input.movieId ?? current.movieId;
    const movie = await this.prisma.movie.findFirst({ where: { id: movieId, deletedAt: null } });
    if (!movie) {
      throw new BadRequestException({ code: 'MOVIE_NOT_FOUND', message: 'Movie not found' });
    }

    const screenId = input.screenId ?? current.screenId;
    await this.activeScreen(screenId, current.locationId);
    const layoutVersionId = input.layoutVersionId ?? (screenId !== current.screenId ? null : current.layoutVersionId);
    if (layoutVersionId) await this.resolveLayout(layoutVersionId, screenId, Boolean(input.layoutVersionId || input.screenId));

    const bufferBeforeMinutes = input.bufferBeforeMinutes ?? current.bufferBeforeMinutes;
    const bufferAfterMinutes = input.bufferAfterMinutes ?? current.bufferAfterMinutes;
    const startsAt = input.startsAt ? new Date(input.startsAt) : current.startsAt;
    this.validateStartTime(startsAt);
    const endsAt = this.deriveEndTime(startsAt, movie.durationMinutes);

    const seats = layoutVersionId ? await this.layoutSeats(screenId, layoutVersionId) : [];
    const location = await this.prisma.location.findUniqueOrThrow({ where: { id: current.locationId } });
    const prices = input.prices
      ? await this.resolvePriceData(input.prices, layoutVersionId ? this.categoriesFromSeats(seats) : ['STANDARD'], location.currency, location.id)
      : undefined;

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockScreen(tx, screenId);
        await this.assertNoConflict(
          tx,
          screenId,
          this.addMinutes(startsAt, -bufferBeforeMinutes),
          this.addMinutes(endsAt, bufferAfterMinutes),
          id,
        );
        await tx.showtime.update({
          where: { id },
          data: {
            movieId,
            screenId,
            layoutVersionId,
            startsAt,
            endsAt,
            bufferBeforeMinutes,
            bufferAfterMinutes,
          },
        });
        if (layoutVersionId !== current.layoutVersionId) {
          await tx.screeningSeat.deleteMany({ where: { showtimeId: id } });
          if (layoutVersionId) await this.createScreeningSeats(tx, id, layoutVersionId, seats);
        }
        if (prices) {
          await tx.showtimePrice.deleteMany({ where: { showtimeId: id } });
          await tx.showtimePrice.createMany({ data: prices.map((price) => ({ ...price, showtimeId: id })) });
        }
        return tx.showtime.findUniqueOrThrow({ where: { id }, include: showtimeInclude });
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async setStatus(id: string, input: SetShowtimeStatusInput, principal: AuthenticatedUser) {
    const showtime = await this.findOne(id, principal);
    if (showtime.status === 'CANCELLED') {
      throw new BadRequestException({ code: 'SHOWTIME_CANCELLED', message: 'Cancelled showtimes cannot be reopened' });
    }
    return this.prisma.showtime.update({
      where: { id },
      data: { status: input.status },
      include: showtimeInclude,
    });
  }

  async cancel(id: string, input: CancelShowtimeInput, principal: AuthenticatedUser) {
    const showtime = await this.findOne(id, principal);
    if (showtime.status === 'CANCELLED') {
      throw new BadRequestException({ code: 'SHOWTIME_CANCELLED', message: 'Showtime is already cancelled' });
    }
    return this.prisma.showtime.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        cancellationReason: input.reason,
        cancelledAt: new Date(),
      },
      include: showtimeInclude,
    });
  }

  async remove(id: string, principal: AuthenticatedUser) {
    return this.cancel(id, { reason: 'Cancelled by administrator' }, principal);
  }

  async setPrices(id: string, input: SetShowtimePricesInput, principal: AuthenticatedUser) {
    const showtime = await this.findOne(id, principal);
    if (showtime.status === 'CANCELLED') {
      throw new BadRequestException({ code: 'SHOWTIME_CANCELLED', message: 'Cancelled showtimes cannot be repriced' });
    }
    const usedCategories = await this.usedCategories(id);
    for (const price of input.prices) {
      if (!usedCategories.includes(price.seatCategory)) {
        throw new BadRequestException({
          code: 'SEAT_CATEGORY_NOT_USED',
          message: `Seat category ${price.seatCategory} is not used by this layout`,
        });
      }
    }
    await this.prisma.$transaction(
      input.prices.map((price) =>
        this.prisma.showtimePrice.upsert({
          where: {
            showtimeId_seatCategory: { showtimeId: id, seatCategory: price.seatCategory },
          },
          create: {
            showtimeId: id,
            seatCategory: price.seatCategory,
            amountMinor: price.amountMinor,
            currency: price.currency ?? showtime.location.currency,
            isOverride: true,
          },
          update: {
            amountMinor: price.amountMinor,
            currency: price.currency ?? showtime.location.currency,
            isOverride: true,
          },
        }),
      ),
    );
    return this.findPrices(id, principal);
  }

  private async managedLocation(locationId: string, principal: AuthenticatedUser) {
    this.ensureLocationScope(locationId, principal);
    const location = await this.prisma.location.findFirst({ where: { id: locationId, deletedAt: null } });
    if (!location || location.status !== 'ACTIVE') {
      throw new BadRequestException({ code: 'LOCATION_NOT_ACTIVE', message: 'Location is not active' });
    }
    return location;
  }

  private async ensureLocationExists(locationId: string): Promise<void> {
    const location = await this.prisma.location.findFirst({ where: { id: locationId, deletedAt: null } });
    if (!location || location.status !== 'ACTIVE') {
      throw new BadRequestException({ code: 'LOCATION_NOT_ACTIVE', message: 'Location is not active' });
    }
  }

  private ensureLocationScope(locationId: string, principal: AuthenticatedUser): void {
    if (!principal.isSuperAdmin && !principal.locationIds.includes(locationId)) {
      throw new ForbiddenException({
        code: 'LOCATION_FORBIDDEN',
        message: 'Location is outside your assigned scope',
      });
    }
  }

  private async activeScreen(screenId: string, locationId: string) {
    const screen = await this.prisma.screen.findFirst({
      where: { id: screenId, locationId, deletedAt: null, status: 'ACTIVE' },
    });
    if (!screen) {
      throw new BadRequestException({
        code: 'SCREEN_NOT_ACTIVE',
        message: 'Screen is not active at the selected location',
      });
    }
    return screen;
  }

  private async resolveLayout(layoutVersionId: string, screenId: string, requireActive: boolean) {
    const layout = await this.prisma.seatLayoutVersion.findFirst({
      where: {
        id: layoutVersionId,
        screenId,
        ...(requireActive ? { isActive: true } : {}),
      },
    });
    if (!layout) {
      throw new BadRequestException({
        code: 'LAYOUT_NOT_USABLE',
        message: 'Layout version does not belong to the screen or is not active',
      });
    }
    return layout;
  }

  private async layoutSeats(screenId: string, layoutVersionId: string): Promise<LayoutSeat[]> {
    return this.prisma.seat.findMany({
      where: { screenId, layoutVersionId, deletedAt: null },
      select: {
        id: true,
        category: true,
        status: true,
        isBlocked: true,
        rowLabel: true,
        seatNumber: true,
      },
      orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
    });
  }

  private categoriesFromSeats(seats: LayoutSeat[]): SeatCategoryValue[] {
    return Array.from(new Set(seats.map((seat) => seat.category)));
  }

  private async resolvePriceData(
    inputPrices: ShowtimePriceInput[],
    categories: SeatCategoryValue[],
    defaultCurrency: string,
    locationId: string,
  ): Promise<PriceData[]> {
    const explicit = new Map<SeatCategoryValue, ShowtimePriceInput>();
    for (const price of inputPrices) {
      if (explicit.has(price.seatCategory)) {
        throw new BadRequestException({
          code: 'DUPLICATE_SEAT_CATEGORY_PRICE',
          message: `Duplicate price for seat category ${price.seatCategory}`,
        });
      }
      explicit.set(price.seatCategory, price);
    }
    if (!categories.length) {
      throw new BadRequestException({ code: 'LAYOUT_HAS_NO_SEATS', message: 'Layout version has no seats' });
    }

    const now = new Date();
    const resolved: PriceData[] = [];
    for (const category of categories) {
      const override = explicit.get(category);
      if (override) {
        resolved.push({
          seatCategory: category,
          amountMinor: override.amountMinor,
          currency: override.currency ?? defaultCurrency,
          isOverride: true,
        });
        continue;
      }
      const defaultPrice = await this.prisma.defaultPrice.findFirst({
        where: {
          locationId,
          seatCategory: category,
          effectiveFrom: { lte: now },
          OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        },
        orderBy: { effectiveFrom: 'desc' },
      });
      if (!defaultPrice) {
        throw new BadRequestException({
          code: 'PRICE_NOT_CONFIGURED',
          message: `No price configured for ${category} at this location`,
        });
      }
      resolved.push({
        seatCategory: category,
        amountMinor: defaultPrice.amountMinor,
        currency: defaultPrice.currency,
        isOverride: false,
      });
    }
    return resolved;
  }

  private async usedCategories(showtimeId: string): Promise<SeatCategoryValue[]> {
    const rows = await this.prisma.screeningSeat.findMany({
      where: { showtimeId },
      select: { seat: { select: { category: true } } },
    });
    return Array.from(new Set(rows.map((row) => row.seat.category)));
  }

  private async createScreeningSeats(
    tx: Prisma.TransactionClient,
    showtimeId: string,
    layoutVersionId: string,
    seats: LayoutSeat[],
  ): Promise<void> {
    await tx.screeningSeat.createMany({
      data: seats.map((seat) => ({
        showtimeId,
        seatId: seat.id,
        layoutVersionId,
        state: seat.isBlocked || seat.status !== 'ACTIVE' ? 'BLOCKED' : 'AVAILABLE',
      })),
    });
  }

  private async lockScreen(tx: Prisma.TransactionClient, screenId: string): Promise<void> {
    await tx.$executeRaw`SELECT "id" FROM "Screen" WHERE "id" = ${screenId}::uuid FOR UPDATE`;
  }

  private async assertNoConflict(
    tx: Prisma.TransactionClient,
    screenId: string,
    effectiveStart: Date,
    effectiveEnd: Date,
    excludeId?: string,
  ): Promise<void> {
    const conflicts = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "Showtime"
      WHERE "screenId" = ${screenId}::uuid
        AND "status" <> 'CANCELLED'
        AND (${excludeId ?? null}::uuid IS NULL OR "id" <> ${excludeId ?? null}::uuid)
        AND tsrange(
          "startsAt" AT TIME ZONE 'UTC' - ("bufferBeforeMinutes" * INTERVAL '1 minute'),
          "endsAt" AT TIME ZONE 'UTC' + ("bufferAfterMinutes" * INTERVAL '1 minute'),
          '[)'
        ) && tsrange(${this.utcTimestamp(effectiveStart)}::timestamp, ${this.utcTimestamp(effectiveEnd)}::timestamp, '[)')
      LIMIT 1
    `;
    if (conflicts.length) {
      throw new ConflictException({
        code: 'SHOWTIME_CONFLICT',
        message: 'Showtime overlaps another screening on this screen',
      });
    }
  }

  private async bufferSetting(key: string): Promise<number> {
    const setting = await this.prisma.systemSetting.findUnique({ where: { key } });
    const value = setting?.value;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const candidate = (value as Record<string, unknown>).value;
      if (typeof candidate === 'number' && Number.isInteger(candidate) && candidate >= 0) {
        return candidate;
      }
    }
    if (typeof value === 'number' && Number.isInteger(value) && value >= 0) {
      return value;
    }
    return 15;
  }

  private dateRange(
    from: string | undefined,
    to: string | undefined,
    defaultFrom?: Date,
    defaultTo?: Date,
  ): { gte: Date; lte: Date } | undefined {
    const start = from ? new Date(from) : defaultFrom;
    const end = to ? new Date(to) : defaultTo;
    if (!start && !end) {
      return undefined;
    }
    return {
      gte: start ?? new Date(0),
      lte: end ?? new Date('9999-12-31T23:59:59.999Z'),
    };
  }

  private validateStartTime(startsAt: Date): void {
    if (Number.isNaN(startsAt.getTime())) {
      throw new BadRequestException({ code: 'INVALID_STARTTIME', message: 'Invalid showtime start' });
    }
    if (startsAt.getTime() < Date.now()) {
      throw new BadRequestException({ code: 'SHOWTIME_IN_PAST', message: 'Showtime start cannot be in the past' });
    }
  }

  private deriveEndTime(startsAt: Date, durationMinutes: number): Date {
    return new Date(startsAt.getTime() + durationMinutes * 60_000);
  }

  private addMinutes(value: Date, minutes: number): Date {
    return new Date(value.getTime() + minutes * 60_000);
  }

  private addDays(value: Date, days: number): Date {
    return new Date(value.getTime() + days * 86_400_000);
  }

  private utcTimestamp(value: Date): string {
    return value.toISOString().replace('T', ' ').replace('Z', '');
  }

  private scopeFilter(principal: AuthenticatedUser): Prisma.ShowtimeWhereInput {
    return principal.isSuperAdmin ? {} : { locationId: { in: principal.locationIds } };
  }

  private throwConflict(error: unknown): never {
    const candidate = error as { code?: string; meta?: Record<string, unknown> };
    const dbCode = candidate.code ?? candidate.meta?.code;
    if (
      (error instanceof Prisma.PrismaClientKnownRequestError && candidate.meta?.code === '23P01') ||
      dbCode === '23P01'
    ) {
      throw new ConflictException({
        code: 'SHOWTIME_CONFLICT',
        message: 'Showtime overlaps another screening on this screen',
      });
    }
    throw error;
  }
}
