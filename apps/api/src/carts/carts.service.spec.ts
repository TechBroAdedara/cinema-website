import { createHash } from 'node:crypto';
import { ConflictException, GoneException } from '@nestjs/common';
import type { PrismaService } from '../database/prisma.service';
import type { PromotionsService } from '../promotions/promotions.service';
import { CartsService } from './carts.service';
import { updateCartSchema } from './carts.validation';

describe('CartsService', () => {
  const token = 'guest-cart-token';
  const cart = {
    id: 'cart', userId: null, guestTokenHash: createHash('sha256').update(token).digest('hex'),
    version: 2, quantity: 2, promotionCode: null, expiresAt: new Date(Date.now() + 60_000),
    showtime: {
      id: 'show', locationId: 'cinema', movieId: 'movie', status: 'SCHEDULED',
      startsAt: new Date(Date.now() + 120_000),
      movie: { title: 'Film', slug: 'film' }, screen: { name: 'Screen 1', status: 'ACTIVE', deletedAt: null, capacity: 50 },
      location: { name: 'Lagos', status: 'ACTIVE', deletedAt: null, currency: 'NGN', timezone: 'Africa/Lagos', concessionOrderingEnabled: true },
      prices: [{ seatCategory: 'STANDARD', amountMinor: 500000, currency: 'NGN' }],
    },
    items: [{ quantity: 2, concessionItem: {
      id: 'pop', name: 'Popcorn', amountMinor: 200000, currency: 'NGN', locationId: 'cinema', isAvailable: true,
    } }],
  };
  const prisma = {
    cart: { findUnique: jest.fn() }, booking: { aggregate: jest.fn(), findUnique: jest.fn() }, systemSetting: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const promotions = { validate: jest.fn() };
  const service = new CartsService(prisma as unknown as PrismaService, promotions as unknown as PromotionsService);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.cart.findUnique.mockResolvedValue(cart);
    prisma.booking.aggregate.mockResolvedValue({ _sum: { quantity: 3 } });
    prisma.systemSetting.findMany.mockResolvedValue([
      { key: 'booking.feeMinor', value: { value: 10000 } },
      { key: 'booking.taxBasisPoints', value: { value: 750 } },
    ]);
  });

  it('calculates ticket, concession, fee and tax totals on the server', async () => {
    const result = await service.get('cart', token);
    expect(result).toMatchObject({
      ticketSubtotalMinor: 1000000, concessionsSubtotalMinor: 400000,
      feeMinor: 10000, taxMinor: 105750, totalMinor: 1515750, availableTickets: 47, canCheckout: true,
    });
    expect(result).not.toHaveProperty('guestTokenHash');
  });

  it('marks unavailable concessions and insufficient capacity for review', async () => {
    prisma.cart.findUnique.mockResolvedValue({
      ...cart, items: [{ ...cart.items[0], concessionItem: { ...cart.items[0].concessionItem, isAvailable: false } }],
    });
    prisma.booking.aggregate.mockResolvedValue({ _sum: { quantity: 49 } });
    const result = await service.get('cart', token);
    expect(result.canCheckout).toBe(false);
    expect(result.issues).toHaveLength(2);
  });

  it('blocks concession checkout while the cinema pilot is paused', async () => {
    prisma.cart.findUnique.mockResolvedValue({
      ...cart, showtime: { ...cart.showtime, location: { ...cart.showtime.location, concessionOrderingEnabled: false } },
    });
    const quote = await service.get('cart', token);
    expect(quote.canCheckout).toBe(false);
    expect(quote.issues).toContainEqual(expect.stringContaining('paused'));
  });

  it('rejects expired drafts', async () => {
    prisma.cart.findUnique.mockResolvedValue({ ...cart, expiresAt: new Date(Date.now() - 1000) });
    await expect(service.get('cart', token)).rejects.toBeInstanceOf(GoneException);
  });

  it('rejects stale edits before changing any lines', async () => {
    const tx = { $queryRaw: jest.fn(), cart: { findUnique: jest.fn().mockResolvedValue(cart), update: jest.fn() },
      booking: { findUnique: jest.fn().mockResolvedValue(null) } };
    prisma.$transaction.mockImplementation((callback: (transaction: typeof tx) => unknown) => callback(tx));
    await expect(service.update('cart', { version: 1, quantity: 3 }, token)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.cart.update).not.toHaveBeenCalled();
  });

  it('rejects repeated items in a cart update', () => {
    const itemId = '2b9c3536-d7a1-40a1-8b3a-683d315de73b';
    expect(updateCartSchema.safeParse({ version: 1, items: [{ itemId, quantity: 1 }, { itemId, quantity: 2 }] }).success).toBe(false);
  });

  it('creates one booking with ticket and concession snapshots and reuses it on retry', async () => {
    const quote = await service.get('cart', token);
    const booking = { reference: 'HC-TEST', status: 'PENDING_PAYMENT', expiresAt: new Date() };
    const tx = {
      $queryRaw: jest.fn(),
      cart: { findUnique: jest.fn().mockResolvedValue(cart), findUniqueOrThrow: jest.fn().mockResolvedValue(cart) },
      booking: { findUnique: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ ...booking, idempotencyKey: 'attempt-key' }),
        aggregate: prisma.booking.aggregate, create: jest.fn().mockResolvedValue(booking) },
      systemSetting: prisma.systemSetting,
    };
    prisma.$transaction.mockImplementation((callback: (transaction: typeof tx) => unknown) => callback(tx));
    const input = { version: 2, quoteKey: quote.quoteKey, firstName: 'Ada', lastName: 'Ok', email: 'ada@example.com' };
    await expect(service.checkout('cart', input, 'attempt-key', token)).resolves.toMatchObject(booking);
    expect(tx.booking.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({
      cartId: 'cart', totalMinor: quote.totalMinor,
      lines: { create: [expect.objectContaining({ kind: 'TICKET', quantity: 2 }),
        expect.objectContaining({ kind: 'CONCESSION', concessionId: 'pop', quantity: 2 })] },
    }) }));
    await expect(service.checkout('cart', input, 'attempt-key', token)).resolves.toMatchObject(booking);
    expect(tx.booking.create).toHaveBeenCalledTimes(1);
  });

  it('rejects a changed quote before creating a booking', async () => {
    const tx = {
      $queryRaw: jest.fn(), cart: { findUnique: jest.fn().mockResolvedValue(cart), findUniqueOrThrow: jest.fn().mockResolvedValue(cart) },
      booking: { findUnique: jest.fn().mockResolvedValue(null), aggregate: prisma.booking.aggregate, create: jest.fn() },
      systemSetting: prisma.systemSetting,
    };
    prisma.$transaction.mockImplementation((callback: (transaction: typeof tx) => unknown) => callback(tx));
    await expect(service.checkout('cart', { version: 2, quoteKey: '0'.repeat(64), firstName: 'Ada',
      lastName: 'Ok', email: 'ada@example.com' }, 'attempt-key', token)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.booking.create).not.toHaveBeenCalled();
  });
});
