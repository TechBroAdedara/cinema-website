import { createHash, randomBytes } from 'node:crypto';
import type { AuthenticatedUser } from '@cinema/shared-types';
import { Prisma } from '@cinema/database';
import { BadRequestException, ConflictException, ForbiddenException, GoneException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PromotionsService } from '../promotions/promotions.service';
import type { CheckoutCartInput, CreateCartInput, UpdateCartInput } from './carts.validation';

const cartInclude = {
  showtime: { include: { movie: true, location: true, screen: true, prices: true } },
  items: { include: { concessionItem: true } },
} satisfies Prisma.CartInclude;
type CartWithDetails = Prisma.CartGetPayload<{ include: typeof cartInclude }>;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class CartsService {
  constructor(private readonly prisma: PrismaService, private readonly promotions: PromotionsService) {}

  async create(input: CreateCartInput, user?: AuthenticatedUser) {
    const show = await this.prisma.showtime.findFirst({
      where: { id: input.showtimeId, status: 'SCHEDULED', startsAt: { gt: new Date() },
        location: { status: 'ACTIVE', deletedAt: null }, screen: { status: 'ACTIVE', deletedAt: null } },
      select: { id: true },
    });
    if (!show) throw new ConflictException('This screening is unavailable');
    const token = user ? undefined : randomBytes(32).toString('hex');
    const cart = await this.prisma.cart.create({ data: {
      showtimeId: show.id, quantity: input.quantity, userId: user?.id,
      guestTokenHash: token ? hash(token) : null, expiresAt: new Date(Date.now() + 30 * 60_000),
    } });
    return { cart: await this.get(cart.id, token, user), guestToken: token };
  }

  private checkOwner(cart: { userId: string | null; guestTokenHash: string | null; expiresAt: Date }, token?: string, user?: AuthenticatedUser) {
    if (cart.userId ? cart.userId !== user?.id : !token || hash(token) !== cart.guestTokenHash) {
      throw new ForbiddenException('This cart belongs to another customer');
    }
    if (cart.expiresAt <= new Date()) {
      throw new GoneException({ code: 'CART_EXPIRED', message: 'Your cart has expired. Choose your screening again.' });
    }
  }

  async get(id: string, token?: string, user?: AuthenticatedUser) {
    const cart = await this.prisma.cart.findUnique({ where: { id }, include: cartInclude });
    if (!cart) throw new NotFoundException('Cart not found');
    this.checkOwner(cart, token, user);
    const booking = await this.prisma.booking.findUnique({
      where: { cartId: id }, select: { reference: true, status: true, expiresAt: true },
    });
    return { ...await this.quote(cart), booking };
  }

  async remove(id: string, token?: string, user?: AuthenticatedUser) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Cart" WHERE "id" = ${id}::uuid FOR UPDATE`;
      const cart = await tx.cart.findUnique({ where: { id } });
      if (!cart) throw new NotFoundException('Cart not found');
      this.checkOwner(cart, token, user);
      if (await tx.booking.findUnique({ where: { cartId: id } })) throw new ConflictException('This cart already has a booking');
      await tx.cart.delete({ where: { id } });
    });
    return { removed: true };
  }

  async update(id: string, input: UpdateCartInput, token?: string, user?: AuthenticatedUser) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Cart" WHERE "id" = ${id}::uuid FOR UPDATE`;
      const cart = await tx.cart.findUnique({ where: { id }, include: { showtime: true } });
      if (!cart) throw new NotFoundException('Cart not found');
      this.checkOwner(cart, token, user);
      if (await tx.booking.findUnique({ where: { cartId: id } })) throw new ConflictException('This cart already has a booking');
      if (cart.version !== input.version) {
        throw new ConflictException({ code: 'CART_VERSION_CONFLICT', message: 'Your cart changed. Review the latest cart and try again.' });
      }
      if (input.items) {
        const ids = input.items.map((item) => item.itemId);
        const count = await tx.concessionItem.count({ where: { id: { in: ids }, locationId: cart.showtime.locationId } });
        if (count !== ids.length) throw new ConflictException('A concession does not belong to this cinema');
        await tx.cartItem.deleteMany({ where: { cartId: id } });
        if (input.items.length) {
          await tx.cartItem.createMany({ data: input.items.map((item) => ({
            cartId: id, concessionItemId: item.itemId, quantity: item.quantity,
          })) });
        }
      }
      await tx.cart.update({ where: { id }, data: {
        ...(input.quantity !== undefined ? { quantity: input.quantity } : {}),
        ...(input.promotionCode !== undefined ? { promotionCode: input.promotionCode } : {}),
        version: { increment: 1 },
      } });
    });
    return this.get(id, token, user);
  }

  async checkout(id: string, input: CheckoutCartInput, key: string | undefined, token?: string, user?: AuthenticatedUser) {
    if (!key || key.length < 8 || key.length > 120) throw new BadRequestException('An idempotency key is required');
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Cart" WHERE "id" = ${id}::uuid FOR UPDATE`;
      const cart = await tx.cart.findUnique({ where: { id }, include: cartInclude });
      if (!cart) throw new NotFoundException('Cart not found');
      this.checkOwner(cart, token, user);
      const existing = await tx.booking.findUnique({ where: { cartId: id } });
      if (existing) {
        if (existing.idempotencyKey !== key) throw new ConflictException('This cart already has a booking');
        return { reference: existing.reference, status: existing.status, expiresAt: existing.expiresAt };
      }
      await tx.$queryRaw`SELECT "id" FROM "Showtime" WHERE "id" = ${cart.showtimeId}::uuid FOR UPDATE`;
      const itemIds = cart.items.map((item) => item.concessionItemId).sort();
      if (itemIds.length) {
        await tx.$queryRaw`SELECT "id" FROM "ConcessionItem" WHERE "id" IN (${Prisma.join(itemIds.map((itemId) => Prisma.sql`${itemId}::uuid`))}) ORDER BY "id" FOR UPDATE`;
      }
      const fresh = await tx.cart.findUniqueOrThrow({ where: { id }, include: cartInclude });
      const quote = await this.quote(fresh, tx);
      if (fresh.version !== input.version || quote.quoteKey !== input.quoteKey || !quote.canCheckout) {
        throw new ConflictException({ code: 'QUOTE_CHANGED', message: 'Your cart price or availability changed. Review it and try again.' });
      }
      if (quote.promotionId) {
        const promo = await tx.promotion.findUniqueOrThrow({ where: { id: quote.promotionId } });
        if (promo.usageLimit !== null && promo.usedCount >= promo.usageLimit) throw new ConflictException('Promotion limit reached');
        const updated = await tx.promotion.updateMany({ where: { id: promo.id, usedCount: promo.usedCount }, data: { usedCount: { increment: 1 } } });
        if (!updated.count) throw new ConflictException('Promotion limit reached');
      }
      const booking = await tx.booking.create({ data: {
        reference: `HC-${randomBytes(8).toString('hex').toUpperCase()}`, idempotencyKey: key,
        cartId: id, showtimeId: fresh.showtimeId, quantity: fresh.quantity, userId: fresh.userId,
        guestTokenHash: fresh.guestTokenHash, email: input.email.trim().toLowerCase(),
        firstName: input.firstName, lastName: input.lastName, phone: input.phone,
        promotionId: quote.promotionId, currency: quote.currency, subtotalMinor: quote.subtotalMinor,
        discountMinor: quote.discountMinor, feeMinor: quote.feeMinor, taxMinor: quote.taxMinor,
        totalMinor: quote.totalMinor, expiresAt: new Date(Date.now() + 600_000),
        lines: { create: [
          { kind: 'TICKET', name: quote.showtime.movieTitle, quantity: quote.quantity,
            unitAmountMinor: quote.ticketUnitMinor, totalMinor: quote.ticketSubtotalMinor, currency: quote.currency },
          ...quote.items.map((item) => ({ kind: 'CONCESSION', concessionId: item.itemId, name: item.name,
            quantity: item.quantity, unitAmountMinor: item.unitAmountMinor, totalMinor: item.lineTotalMinor, currency: quote.currency })),
        ] },
        concessionReservations: { create: quote.items.map((item) => ({
          concessionItemId: item.itemId, quantity: item.quantity,
        })) },
      } });
      return { reference: booking.reference, status: booking.status, expiresAt: booking.expiresAt };
    });
  }

  private async quote(cart: CartWithDetails, db: Prisma.TransactionClient | PrismaService = this.prisma) {
    const show = cart.showtime;
    const issues: string[] = [];
    if (cart.items.length && !show.location.concessionOrderingEnabled) {
      issues.push('Concession ordering is paused at this cinema. Remove food and drinks to continue.');
    }
    const price = show.prices.find((p) => p.seatCategory === 'STANDARD' && p.currency === show.location.currency);
    if (show.status !== 'SCHEDULED' || show.startsAt <= new Date() ||
      show.location.status !== 'ACTIVE' || show.location.deletedAt ||
      show.screen.status !== 'ACTIVE' || show.screen.deletedAt || !price) {
      issues.push('This screening is unavailable. Choose another screening.');
    }
    const allocated = await db.booking.aggregate({
      where: { showtimeId: show.id, OR: [{ status: 'CONFIRMED' }, { status: 'PENDING_PAYMENT', expiresAt: { gt: new Date() } }] },
      _sum: { quantity: true },
    });
    const availableTickets = Math.max(0, show.screen.capacity - (allocated._sum.quantity ?? 0));
    if (cart.quantity > availableTickets) issues.push('There are not enough tickets remaining.');
    const ticketSubtotalMinor = (price?.amountMinor ?? 0) * cart.quantity;
    const limitedIds = cart.items.filter(({ concessionItem }) => concessionItem.stockLimit != null)
      .map(({ concessionItem }) => concessionItem.id);
    const reservations = limitedIds.length ? await db.concessionReservation.groupBy({
      by: ['concessionItemId'], _sum: { quantity: true },
      where: { concessionItemId: { in: limitedIds }, OR: [
        { status: 'SOLD' }, { status: 'HELD', booking: { status: 'PENDING_PAYMENT', expiresAt: { gt: new Date() } } },
      ] },
    }) : [];
    const items = cart.items.map(({ concessionItem: item, quantity }) => {
      const allocated = reservations.find((r) => r.concessionItemId === item.id)?._sum.quantity ?? 0;
      const available = item.isAvailable && item.locationId === show.locationId && item.currency === show.location.currency &&
        (item.stockLimit == null || allocated + quantity <= item.stockLimit);
      if (!available) issues.push(`${item.name} is unavailable. Remove it from your cart.`);
      return { itemId: item.id, name: item.name, quantity, unitAmountMinor: item.amountMinor,
        lineTotalMinor: item.amountMinor * quantity, available };
    });
    const concessionsSubtotalMinor = items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
    let discountMinor = 0;
    let promotionId: string | undefined;
    if (cart.promotionCode) {
      const promo = await this.promotions.validate({ code: cart.promotionCode, amountMinor: ticketSubtotalMinor,
        currency: show.location.currency, customerType: cart.userId ? 'REGISTERED' : 'GUEST',
        locationId: show.locationId, movieId: show.movieId, showtimeId: show.id });
      if (!promo.valid) issues.push('The promotion is no longer valid. Remove it or enter another code.');
      else { discountMinor = promo.discountMinor; promotionId = promo.promotionId; }
    }
    const settings = await db.systemSetting.findMany({
      where: { key: { in: ['booking.feeMinor', 'booking.taxBasisPoints'] } },
    });
    const setting = (key: string) => {
      const value = settings.find((s) => s.key === key)?.value;
      const n = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>).value : 0;
      return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
    };
    const subtotalMinor = ticketSubtotalMinor + concessionsSubtotalMinor;
    const feeMinor = setting('booking.feeMinor');
    const taxMinor = Math.floor(((subtotalMinor - discountMinor + feeMinor) * setting('booking.taxBasisPoints') + 5000) / 10000);
    const quoteKey = hash(JSON.stringify({ id: cart.id, version: cart.version, quantity: cart.quantity,
      ticketUnitMinor: price?.amountMinor, currency: show.location.currency,
      items: [...items].sort((a, b) => a.itemId.localeCompare(b.itemId)), promotionId, discountMinor, feeMinor, taxMinor }));
    return {
      id: cart.id, version: cart.version, expiresAt: cart.expiresAt, quantity: cart.quantity,
      promotionCode: cart.promotionCode, currency: show.location.currency, availableTickets,
      showtime: { id: show.id, movieTitle: show.movie.title, movieSlug: show.movie.slug,
        cinemaName: show.location.name, locationId: show.locationId, screenName: show.screen.name,
        startsAt: show.startsAt, timezone: show.location.timezone },
      items, ticketUnitMinor: price?.amountMinor ?? 0, ticketSubtotalMinor, concessionsSubtotalMinor,
      subtotalMinor, discountMinor, feeMinor, taxMinor, totalMinor: subtotalMinor - discountMinor + feeMinor + taxMinor,
      quoteKey, promotionId, issues, canCheckout: issues.length === 0,
    };
  }
}
