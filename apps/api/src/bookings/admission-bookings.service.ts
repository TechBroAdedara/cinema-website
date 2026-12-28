import { createHash, randomBytes } from 'node:crypto';
import type { AuthenticatedUser } from '@cinema/shared-types';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@cinema/database';
import { z } from 'zod';
import { PrismaService } from '../database/prisma.service';
import { PromotionsService } from '../promotions/promotions.service';

export const admissionBookingSchema = z.object({
  showtimeId: z.string().uuid(), quantity: z.number().int().min(1).max(10),
  guestToken: z.string().min(32).max(128).optional(),
  email: z.string().email().max(255), firstName: z.string().trim().min(1).max(120),
  lastName: z.string().trim().min(1).max(120), phone: z.string().max(32).optional(),
  promotionCode: z.string().trim().min(1).max(32).optional(),
}).strict();
export type AdmissionBookingInput = z.infer<typeof admissionBookingSchema>;

@Injectable()
export class AdmissionBookingsService {
  constructor(private readonly prisma: PrismaService, private readonly promotions: PromotionsService) {}

  async cancel(reference: string, token?: string, user?: AuthenticatedUser) {
    const booking = await this.prisma.booking.findUnique({ where: { reference } });
    if (!booking || booking.holdId) throw new NotFoundException('Admission booking not found');
    if (booking.userId ? booking.userId !== user?.id :
      !token || createHash('sha256').update(token).digest('hex') !== booking.guestTokenHash) {
      throw new ForbiddenException('Booking belongs to another customer');
    }
    const changed = await this.prisma.$transaction(async (tx) => {
      const result = await tx.booking.updateMany({
        where: { id: booking.id, status: 'PENDING_PAYMENT' },
        data: { status: 'CANCELLED', cancelledAt: new Date(), cancellationReason: 'Cancelled by customer' },
      });
      if (result.count && booking.cartId) {
        await tx.concessionReservation.updateMany({ where: { bookingId: booking.id, status: 'HELD' }, data: { status: 'RELEASED' } });
      }
      return result;
    });
    if (!changed.count) throw new ConflictException('Booking cannot be cancelled');
    return { reference, status: 'CANCELLED' };
  }

  async create(input: AdmissionBookingInput, key: string | undefined, user?: AuthenticatedUser) {
    if (!key || key.length < 8 || key.length > 120) throw new BadRequestException('An idempotency key is required');
    if (!user && !input.guestToken) throw new BadRequestException('A guest token is required');
    const hash = input.guestToken ? createHash('sha256').update(input.guestToken).digest('hex') : null;
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Showtime" WHERE "id" = ${input.showtimeId}::uuid FOR UPDATE`;
      const existing = await tx.booking.findUnique({ where: { idempotencyKey: key } });
      if (existing) {
        if (existing.showtimeId !== input.showtimeId || existing.quantity !== input.quantity ||
          (existing.userId ? existing.userId !== user?.id : !hash || existing.guestTokenHash !== hash)) {
          throw new ConflictException('Booking key already used');
        }
        return existing;
      }
      const show = await tx.showtime.findFirst({
        where: { id: input.showtimeId, status: 'SCHEDULED', startsAt: { gt: new Date() },
          screen: { status: 'ACTIVE', deletedAt: null }, location: { status: 'ACTIVE', deletedAt: null } },
        include: { screen: true, location: true, prices: true },
      });
      if (!show) throw new ConflictException('Showtime is unavailable');
      const allocated = await tx.booking.aggregate({
        where: { showtimeId: show.id, OR: [{ status: 'CONFIRMED' }, { status: 'PENDING_PAYMENT', expiresAt: { gt: new Date() } }] },
        _sum: { quantity: true },
      });
      if ((allocated._sum.quantity ?? 0) + input.quantity > show.screen.capacity) throw new ConflictException('Not enough tickets remaining');
      const price = show.prices.find((p) => p.seatCategory === 'STANDARD' && p.currency === show.location.currency);
      if (!price) throw new BadRequestException('Standard admission price is not configured');
      const subtotalMinor = price.amountMinor * input.quantity;
      const promo = input.promotionCode ? await this.promotions.validate({
        code: input.promotionCode, amountMinor: subtotalMinor, currency: show.location.currency,
        customerType: user ? 'REGISTERED' : 'GUEST', locationId: show.locationId, movieId: show.movieId, showtimeId: show.id,
      }) : undefined;
      if (promo && !promo.valid) throw new BadRequestException('Promotion is not valid');
      const discountMinor = promo?.discountMinor ?? 0;
      const settings = await tx.systemSetting.findMany({ where: { key: { in: ['booking.feeMinor', 'booking.taxBasisPoints'] } } });
      const setting = (key: string) => {
        const value = settings.find((s) => s.key === key)?.value;
        const n = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>).value : 0;
        return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
      };
      const feeMinor = setting('booking.feeMinor');
      const taxable = subtotalMinor - discountMinor + feeMinor;
      const taxMinor = Math.floor((taxable * setting('booking.taxBasisPoints') + 5000) / 10000);
      if (promo?.promotionId) {
        const p = await tx.promotion.findUniqueOrThrow({ where: { id: promo.promotionId } });
        if (p.usageLimit !== null && p.usedCount >= p.usageLimit) throw new ConflictException('Promotion limit reached');
        const changed = await tx.promotion.updateMany({ where: { id: p.id, usedCount: p.usedCount }, data: { usedCount: { increment: 1 } } });
        if (!changed.count) throw new ConflictException('Promotion limit reached');
      }
      return tx.booking.create({ data: {
        reference: `HC-${randomBytes(8).toString('hex').toUpperCase()}`, idempotencyKey: key,
        showtimeId: show.id, quantity: input.quantity, userId: user?.id, guestTokenHash: user ? null : hash,
        email: input.email.trim().toLowerCase(), firstName: input.firstName, lastName: input.lastName, phone: input.phone,
        promotionId: promo?.promotionId, currency: show.location.currency, subtotalMinor, discountMinor, feeMinor,
        taxMinor, totalMinor: taxable + taxMinor, expiresAt: new Date(Date.now() + 600_000),
      } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }
}
