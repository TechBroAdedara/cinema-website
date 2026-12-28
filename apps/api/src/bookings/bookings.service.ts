import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Prisma } from '@cinema/database';
import type { AuthenticatedUser } from '@cinema/shared-types';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PromotionsService } from '../promotions/promotions.service';
import { RedisService } from '../redis/redis.service';
import type { CreateBookingInput, CreateHoldInput } from './bookings.dto';

const DEFAULT_HOLD_MINUTES = 10;
const HOLD_MAX_SEATS = 10;
const BOOKING_INCLUDE = {
  seats: { orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }] },
  showtime: {
    include: {
      movie: { select: { id: true, title: true, slug: true, posterUrl: true } },
      location: { select: { id: true, name: true, city: true, timezone: true } },
      screen: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.BookingInclude;

@Injectable()
export class BookingsService implements OnModuleInit, OnModuleDestroy {
  private expiryTimer?: ReturnType<typeof setInterval>;
  private expiryInProgress = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly promotions: PromotionsService,
  ) {}

  onModuleInit(): void {
    this.expiryTimer = setInterval(() => void this.expireDueReservations(), 15_000);
    this.expiryTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.expiryTimer) clearInterval(this.expiryTimer);
  }

  async seatMap(showtimeId: string) {
    await this.releaseExpiredForShowtime(showtimeId);
    const showtime = await this.prisma.showtime.findFirst({
      where: { id: showtimeId, status: 'SCHEDULED', startsAt: { gt: new Date() } },
      select: { id: true, startsAt: true, endsAt: true, status: true },
    });
    if (!showtime) throw new NotFoundException({ code: 'SHOWTIME_NOT_FOUND', message: 'Showtime is not available' });
    const screeningSeats = await this.prisma.screeningSeat.findMany({
      where: { showtimeId },
      include: {
        seat: {
          select: {
            id: true, identifier: true, rowLabel: true, seatNumber: true, category: true,
            isWheelchair: true, positionX: true, positionY: true,
          },
        },
      },
      orderBy: [{ seat: { rowLabel: 'asc' } }, { seat: { seatNumber: 'asc' } }],
    });
    return { showtime, seats: screeningSeats };
  }

  async createHold(showtimeId: string, input: CreateHoldInput, principal?: AuthenticatedUser) {
    if (input.screeningSeatIds.length > HOLD_MAX_SEATS) {
      throw new BadRequestException({ code: 'HOLD_LIMIT_EXCEEDED', message: `You can select up to ${HOLD_MAX_SEATS} seats` });
    }
    const seatIds = [...new Set(input.screeningSeatIds)].sort();
    if (seatIds.length !== input.screeningSeatIds.length) {
      throw new BadRequestException({ code: 'DUPLICATE_SEAT', message: 'Each seat may only be selected once' });
    }
    const guestToken = principal ? undefined : randomBytes(32).toString('hex');
    const guestTokenHash = guestToken ? this.hashToken(guestToken) : null;
    const lockId = randomUUID();
    const lockKey = `booking:showtime:${showtimeId}`;
    const locked = await this.redis.setNxPx(lockKey, lockId, 5_000);
    if (!locked) throw new ConflictException({ code: 'SEAT_CONTENTION', message: 'Seats are being reserved; please retry' });

    try {
      const holdMinutes = await this.configuredHoldMinutes();
      const expiresAt = new Date(Date.now() + holdMinutes * 60_000);
      const hold = await this.prisma.$transaction(async (tx) => {
        const showtime = await tx.showtime.findFirst({
          where: { id: showtimeId, status: 'SCHEDULED', startsAt: { gt: new Date() } },
          select: { id: true },
        });
        if (!showtime) throw new NotFoundException({ code: 'SHOWTIME_NOT_FOUND', message: 'Showtime is not available' });

        await tx.$queryRaw`SELECT "id" FROM "ScreeningSeat" WHERE "id" IN (${Prisma.join(seatIds.map((id) => Prisma.sql`${id}::uuid`))}) ORDER BY "id" FOR UPDATE`;
        const rows = await tx.screeningSeat.findMany({
          where: { id: { in: seatIds }, showtimeId },
          select: { id: true, state: true, activeHoldId: true, seat: { select: { status: true, isBlocked: true } } },
        });
        if (rows.length !== seatIds.length) {
          throw new BadRequestException({ code: 'SEAT_NOT_IN_SHOWTIME', message: 'One or more seats do not belong to this showtime' });
        }

        const activeHoldIds = [...new Set(rows.flatMap((row) => row.activeHoldId ? [row.activeHoldId] : []))];
        if (activeHoldIds.length) {
          const referencedHolds = await tx.seatHold.findMany({
            where: { id: { in: activeHoldIds } },
            select: { id: true, status: true, expiresAt: true },
          });
          const holdById = new Map(referencedHolds.map((hold) => [hold.id, hold]));
          const heldAndUnavailable = rows.some((row) => {
            if (row.state !== 'HELD') return false;
            const current = row.activeHoldId ? holdById.get(row.activeHoldId) : undefined;
            return !current || current.status === 'CONVERTED' || (current.status === 'ACTIVE' && current.expiresAt > new Date());
          });
          if (heldAndUnavailable) throw new ConflictException({ code: 'SEAT_UNAVAILABLE', message: 'One or more seats are already held' });
          const expiredHoldIds = referencedHolds.filter((hold) => hold.status === 'ACTIVE' && hold.expiresAt <= new Date()).map((hold) => hold.id);
          if (expiredHoldIds.length) {
            await tx.seatHold.updateMany({ where: { id: { in: expiredHoldIds }, status: 'ACTIVE' }, data: { status: 'EXPIRED' } });
          }
        }
        if (rows.some((row) => row.state === 'SOLD' || row.state === 'BLOCKED' || row.seat.status !== 'ACTIVE' || row.seat.isBlocked)) {
          throw new ConflictException({ code: 'SEAT_UNAVAILABLE', message: 'One or more seats are unavailable' });
        }

        await tx.screeningSeat.updateMany({
          where: { id: { in: seatIds }, showtimeId },
          data: { state: 'AVAILABLE', activeHoldId: null },
        });
        const created = await tx.seatHold.create({
          data: {
            showtimeId,
            ownerUserId: principal?.id,
            guestTokenHash,
            seatIds,
            expiresAt,
          },
        });
        await tx.screeningSeat.updateMany({
          where: { id: { in: seatIds }, showtimeId, state: 'AVAILABLE', activeHoldId: null },
          data: { state: 'HELD', activeHoldId: created.id },
        });
        const assigned = await tx.screeningSeat.count({ where: { id: { in: seatIds }, activeHoldId: created.id } });
        if (assigned !== seatIds.length) {
          throw new ConflictException({ code: 'SEAT_UNAVAILABLE', message: 'One or more seats were taken; please choose again' });
        }
        return created;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      return { ...hold, guestToken };
    } finally {
      await this.redis.releaseLock(lockKey, lockId);
    }
  }

  async holdDetails(id: string, guestToken?: string, principal?: AuthenticatedUser) {
    const hold = await this.prisma.seatHold.findUnique({ where: { id } });
    if (!hold) throw new NotFoundException({ code: 'HOLD_NOT_FOUND', message: 'Seat hold not found' });
    this.assertHoldOwner(hold, guestToken, principal);
    return this.prisma.screeningSeat.findMany({
      where: { id: { in: hold.seatIds }, showtimeId: hold.showtimeId },
      include: { seat: true },
      orderBy: [{ seat: { rowLabel: 'asc' } }, { seat: { seatNumber: 'asc' } }],
    });
  }

  async renewHold(id: string, guestToken?: string, principal?: AuthenticatedUser) {
    const holdMinutes = await this.configuredHoldMinutes();
    return this.prisma.$transaction(async (tx) => {
      const hold = await tx.seatHold.findUnique({ where: { id } });
      if (!hold) throw new NotFoundException({ code: 'HOLD_NOT_FOUND', message: 'Seat hold not found' });
      this.assertHoldOwner(hold, guestToken, principal);
      if (hold.status !== 'ACTIVE' || hold.expiresAt <= new Date()) {
        throw new ConflictException({ code: 'HOLD_EXPIRED', message: 'This seat hold has expired' });
      }
      if (hold.renewedAt) throw new ConflictException({ code: 'HOLD_ALREADY_RENEWED', message: 'A hold can only be renewed once' });
      const expiresAt = new Date(Date.now() + holdMinutes * 60_000);
      await tx.seatHold.update({ where: { id }, data: { renewedAt: new Date(), expiresAt } });
      return { id, status: hold.status, expiresAt };
    });
  }

  async releaseHold(id: string, guestToken?: string, principal?: AuthenticatedUser) {
    return this.prisma.$transaction(async (tx) => {
      const hold = await tx.seatHold.findUnique({ where: { id } });
      if (!hold) throw new NotFoundException({ code: 'HOLD_NOT_FOUND', message: 'Seat hold not found' });
      this.assertHoldOwner(hold, guestToken, principal);
      if (hold.status === 'CONVERTED') throw new ConflictException({ code: 'HOLD_CONVERTED', message: 'A booking has already been created for this hold' });
      if (hold.status !== 'ACTIVE') return { id, status: hold.status };
      await tx.screeningSeat.updateMany({
        where: { id: { in: hold.seatIds }, activeHoldId: id, state: 'HELD' },
        data: { state: 'AVAILABLE', activeHoldId: null },
      });
      const released = await tx.seatHold.update({ where: { id }, data: { status: 'RELEASED' } });
      return { id: released.id, status: released.status };
    });
  }

  async createBooking(input: CreateBookingInput, idempotencyKey: string | undefined, principal?: AuthenticatedUser) {
    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 120) {
      throw new BadRequestException({ code: 'IDEMPOTENCY_KEY_REQUIRED', message: 'Provide an Idempotency-Key header between 8 and 120 characters' });
    }
    const existing = await this.prisma.booking.findUnique({ where: { idempotencyKey }, include: BOOKING_INCLUDE });
    if (existing) {
      this.assertBookingOwner(existing, input, principal);
      return existing;
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const hold = await tx.seatHold.findUnique({ where: { id: input.holdId } });
        if (!hold) throw new NotFoundException({ code: 'HOLD_NOT_FOUND', message: 'Seat hold not found' });
        this.assertHoldOwner(hold, input.guestToken, principal);
        if (hold.status !== 'ACTIVE' || hold.expiresAt <= new Date()) {
          throw new ConflictException({ code: 'HOLD_EXPIRED', message: 'This seat hold has expired' });
        }
        await tx.$queryRaw`SELECT "id" FROM "ScreeningSeat" WHERE "id" IN (${Prisma.join(hold.seatIds.map((id) => Prisma.sql`${id}::uuid`))}) ORDER BY "id" FOR UPDATE`;
        const showtime = await tx.showtime.findFirst({
          where: { id: hold.showtimeId, status: 'SCHEDULED', startsAt: { gt: new Date() } },
          include: { location: { select: { currency: true } } },
        });
        if (!showtime) throw new ConflictException({ code: 'SHOWTIME_UNAVAILABLE', message: 'This showtime is no longer available' });
        const seats = await tx.screeningSeat.findMany({
          where: { id: { in: hold.seatIds }, showtimeId: hold.showtimeId, activeHoldId: hold.id, state: 'HELD' },
          include: { seat: true },
        });
        if (seats.length !== hold.seatIds.length) throw new ConflictException({ code: 'SEAT_UNAVAILABLE', message: 'One or more seats are no longer held' });
        const prices = await tx.showtimePrice.findMany({ where: { showtimeId: hold.showtimeId } });
        const priceByCategory = new Map(prices.map((price) => [price.seatCategory, price]));
        const seatPrices = seats.map((screeningSeat) => {
          const price = priceByCategory.get(screeningSeat.seat.category);
          if (!price || price.currency !== showtime.location.currency) {
            throw new BadRequestException({ code: 'PRICE_NOT_CONFIGURED', message: `No valid price configured for ${screeningSeat.seat.category}` });
          }
          return { screeningSeat, amountMinor: price.amountMinor, currency: price.currency };
        });
        const subtotalMinor = seatPrices.reduce((sum, seat) => sum + seat.amountMinor, 0);
        const customerType = principal ? 'REGISTERED' : 'GUEST';
        const promo = input.promotionCode
          ? await this.promotions.validate({
              code: input.promotionCode,
              amountMinor: subtotalMinor,
              currency: showtime.location.currency,
              customerType,
              locationId: showtime.locationId,
              movieId: showtime.movieId,
              showtimeId: showtime.id,
            })
          : undefined;
        if (promo && !promo.valid) throw new BadRequestException({ code: promo.reason, message: 'Promotion code is not valid for this booking' });
        const discountMinor = promo?.discountMinor ?? 0;
        const feeMinor = await this.numericSetting(tx, 'booking.feeMinor');
        const taxBasisPoints = await this.numericSetting(tx, 'booking.taxBasisPoints');
        const taxableMinor = subtotalMinor - discountMinor + feeMinor;
        const taxMinor = Math.floor((taxableMinor * taxBasisPoints + 5_000) / 10_000);
        const totalMinor = taxableMinor + taxMinor;
        const email = input.email.trim().toLowerCase();
        const customer = principal
          ? await tx.customer.upsert({
              where: { userId: principal.id },
              create: { userId: principal.id, email, firstName: input.firstName, lastName: input.lastName, phone: input.phone },
              update: { email, firstName: input.firstName, lastName: input.lastName, phone: input.phone },
            })
          : await tx.customer.create({ data: { email, firstName: input.firstName, lastName: input.lastName, phone: input.phone } });
        const booking = await tx.booking.create({
          data: {
            reference: `HC-${randomBytes(8).toString('hex').toUpperCase()}`,
            holdId: hold.id,
            showtimeId: hold.showtimeId,
            userId: principal?.id,
            customerId: customer.id,
            promotionId: promo?.promotionId,
            idempotencyKey,
            email,
            firstName: input.firstName,
            lastName: input.lastName,
            phone: input.phone,
            currency: showtime.location.currency,
            subtotalMinor,
            discountMinor,
            feeMinor,
            taxMinor,
            totalMinor,
            expiresAt: hold.expiresAt,
            seats: {
              create: seatPrices.map(({ screeningSeat, amountMinor, currency }) => ({
                screeningSeatId: screeningSeat.id,
                seatId: screeningSeat.seatId,
                rowLabel: screeningSeat.seat.rowLabel,
                seatNumber: screeningSeat.seat.seatNumber,
                category: screeningSeat.seat.category,
                unitAmountMinor: amountMinor,
                currency,
              })),
            },
          },
          include: BOOKING_INCLUDE,
        });
        if (promo?.promotionId) {
          const promotion = await tx.promotion.findUniqueOrThrow({ where: { id: promo.promotionId } });
          if (promotion.usageLimit !== null && promotion.usedCount >= promotion.usageLimit) {
            throw new ConflictException({ code: 'PROMOTION_LIMIT_REACHED', message: 'Promotion usage limit has been reached' });
          }
          const changed = await tx.promotion.updateMany({
            where: { id: promo.promotionId, usedCount: promotion.usedCount },
            data: { usedCount: { increment: 1 } },
          });
          if (changed.count !== 1) throw new ConflictException({ code: 'PROMOTION_LIMIT_REACHED', message: 'Promotion usage limit has been reached' });
        }
        await tx.seatHold.update({ where: { id: hold.id }, data: { status: 'CONVERTED' } });
        return booking;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const duplicate = await this.prisma.booking.findUnique({ where: { idempotencyKey }, include: BOOKING_INCLUDE });
        if (duplicate) return duplicate;
        throw new ConflictException({ code: 'BOOKING_CONFLICT', message: 'A booking already exists for this idempotency key' });
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException({ code: 'SEAT_UNAVAILABLE', message: 'Seats changed while the booking was being created; please retry' });
      }
      throw error;
    }
  }

  async cancelBooking(reference: string, guestToken?: string, principal?: AuthenticatedUser) {
    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { reference }, include: { hold: true } });
      if (!booking) throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found' });
      if (!booking.hold) throw new ConflictException('Use the general admission booking flow');
      const emailOwner = Boolean(
        principal && booking.email.trim().toLowerCase() === principal.email.trim().toLowerCase(),
      );
      if (!emailOwner) this.assertHoldOwner(booking.hold, guestToken, principal);
      if (booking.status === 'CANCELLED') return { reference, status: booking.status };
      if (booking.status !== 'PENDING_PAYMENT') throw new ConflictException({ code: 'BOOKING_STATE_INVALID', message: `Cannot cancel a ${booking.status} booking` });
      const claimed = await tx.booking.updateMany({
        where: { id: booking.id, status: 'PENDING_PAYMENT' },
        data: { status: 'CANCELLED', cancelledAt: new Date(), cancellationReason: 'Cancelled by customer' },
      });
      if (!claimed.count) throw new ConflictException('Booking status changed');
      await tx.screeningSeat.updateMany({
        where: { id: { in: booking.hold.seatIds }, activeHoldId: booking.holdId, state: 'HELD' },
        data: { state: 'AVAILABLE', activeHoldId: null },
      });
      await tx.seatHold.update({ where: { id: booking.hold.id }, data: { status: 'RELEASED' } });
      return tx.booking.update({
        where: { id: booking.id },
        data: { status: 'CANCELLED', cancelledAt: new Date(), cancellationReason: 'Cancelled by customer' },
        include: BOOKING_INCLUDE,
      });
    });
  }

  async expireDueReservations(): Promise<void> {
    if (this.expiryInProgress) return;
    this.expiryInProgress = true;
    try {
      const now = new Date();
      const expiredBookings = await this.prisma.booking.findMany({
        where: { status: 'PENDING_PAYMENT', expiresAt: { lte: now } },
        select: { id: true, holdId: true }, take: 100,
      });
      for (const booking of expiredBookings) await this.expireBooking(booking.id, booking.holdId, now);
      const expiredHolds = await this.prisma.seatHold.findMany({
        where: { status: 'ACTIVE', expiresAt: { lte: now } }, select: { id: true }, take: 100,
      });
      for (const hold of expiredHolds) await this.expireHold(hold.id, now);
    } catch (error) {
      console.error('Failed to release expired seat reservations', error);
    } finally {
      this.expiryInProgress = false;
    }
  }

  private async releaseExpiredForShowtime(showtimeId: string): Promise<void> {
    const holds = await this.prisma.seatHold.findMany({
      where: { showtimeId, status: 'ACTIVE', expiresAt: { lte: new Date() } }, select: { id: true }, take: 100,
    });
    for (const hold of holds) await this.expireHold(hold.id, new Date());
  }

  private async expireHold(id: string, now: Date): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const hold = await tx.seatHold.findUnique({ where: { id } });
      if (!hold || hold.status !== 'ACTIVE' || hold.expiresAt > now) return;
      await tx.screeningSeat.updateMany({
        where: { id: { in: hold.seatIds }, activeHoldId: id, state: 'HELD' },
        data: { state: 'AVAILABLE', activeHoldId: null },
      });
      await tx.seatHold.updateMany({ where: { id, status: 'ACTIVE' }, data: { status: 'EXPIRED' } });
    });
  }

  private async expireBooking(id: string, holdId: string | null, now: Date): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id }, include: { hold: true } });
      if (!booking || booking.status !== 'PENDING_PAYMENT' || booking.expiresAt > now) return;
      const claimed = await tx.booking.updateMany({
        where: { id, status: 'PENDING_PAYMENT', expiresAt: { lte: now } },
        data: { status: 'EXPIRED' },
      });
      if (!claimed.count) return;
      if (booking.cartId) {
        await tx.concessionReservation.updateMany({ where: { bookingId: id, status: 'HELD' }, data: { status: 'RELEASED' } });
      }
      if (!holdId || !booking.hold) return;
      await tx.screeningSeat.updateMany({
        where: { id: { in: booking.hold.seatIds }, activeHoldId: holdId, state: 'HELD' },
        data: { state: 'AVAILABLE', activeHoldId: null },
      });
      await tx.seatHold.updateMany({ where: { id: holdId, status: 'CONVERTED' }, data: { status: 'EXPIRED' } });
    });
  }

  private async numericSetting(tx: Prisma.TransactionClient, key: string): Promise<number> {
    const setting = await tx.systemSetting.findUnique({ where: { key }, select: { value: true } });
    const value = setting?.value;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const candidate = (value as Record<string, unknown>).value;
      if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate >= 0) return Math.floor(candidate);
    }
    return 0;
  }

  private async configuredHoldMinutes(): Promise<number> {
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'booking.holdMinutes' }, select: { value: true } });
    const value = setting?.value;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const candidate = (value as Record<string, unknown>).value;
      if (typeof candidate === 'number' && Number.isInteger(candidate) && candidate >= 1 && candidate <= 30) return candidate;
    }
    return DEFAULT_HOLD_MINUTES;
  }

  private assertHoldOwner(hold: { ownerUserId: string | null; guestTokenHash: string | null }, guestToken?: string, principal?: AuthenticatedUser): void {
    if (hold.ownerUserId) {
      if (principal?.id !== hold.ownerUserId) throw new ForbiddenException({ code: 'HOLD_OWNER_MISMATCH', message: 'This hold belongs to another customer' });
      return;
    }
    if (!guestToken || !hold.guestTokenHash || this.hashToken(guestToken) !== hold.guestTokenHash) {
      throw new ForbiddenException({ code: 'HOLD_OWNER_MISMATCH', message: 'Guest token is invalid for this hold' });
    }
  }
  private assertBookingOwner(booking: { userId: string | null; email: string }, input: CreateBookingInput, principal?: AuthenticatedUser): void {
    if (principal && booking.email.trim().toLowerCase() === principal.email.trim().toLowerCase()) {
      return;
    }
    if (booking.userId ? booking.userId !== principal?.id :
      booking.email !== input.email.trim().toLowerCase()) {
      throw new ForbiddenException({ code: 'BOOKING_OWNER_MISMATCH',
        message: 'This booking belongs to another customer' });
    }
  }
  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
