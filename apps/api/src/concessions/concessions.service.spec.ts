import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../database/prisma.service';
import { ConcessionsService } from './concessions.service';
import { createConcessionSchema, updateConcessionSchema } from './concessions.validation';

describe('ConcessionsService', () => {
  const prisma = {
    location: { findFirst: jest.fn() },
    concessionItem: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
  };
  const service = new ConcessionsService(prisma as unknown as PrismaService);
  const item = {
    sku: 'POP-1', name: 'Popcorn', category: 'POPCORN' as const,
    amountMinor: 200000, isAvailable: true,
  };

  beforeEach(() => jest.resetAllMocks());

  it('lists only available items in the active cinema currency for customers', async () => {
    prisma.location.findFirst.mockResolvedValue({ id: 'cinema', currency: 'NGN', concessionOrderingEnabled: true });
    prisma.concessionItem.findMany.mockResolvedValue([item]);
    await expect(service.list('cinema', true)).resolves.toEqual([item]);
    expect(prisma.location.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'cinema', deletedAt: null, status: 'ACTIVE' },
    }));
    expect(prisma.concessionItem.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { locationId: 'cinema', isAvailable: true, currency: 'NGN' },
    }));
  });

  it('hides the public menu when the cinema pilot is disabled', async () => {
    prisma.location.findFirst.mockResolvedValue({ id: 'cinema', currency: 'NGN', concessionOrderingEnabled: false });
    await expect(service.list('cinema', true)).resolves.toEqual([]);
    expect(prisma.concessionItem.findMany).not.toHaveBeenCalled();
  });

  it('uses the cinema currency when creating an item', async () => {
    prisma.location.findFirst.mockResolvedValue({ currency: 'NGN' });
    await service.create('cinema', item);
    expect(prisma.concessionItem.create).toHaveBeenCalledWith({
      data: { ...item, locationId: 'cinema', currency: 'NGN' },
    });
  });

  it('does not update an item from a different cinema', async () => {
    prisma.concessionItem.findFirst.mockResolvedValue(null);
    await expect(service.update('cinema', 'item', { name: 'New name' })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.concessionItem.update).not.toHaveBeenCalled();
  });

  it('rejects invalid prices and permits an availability-only update', () => {
    const locationId = '2b9c3536-d7a1-40a1-8b3a-683d315de73b';
    expect(createConcessionSchema.safeParse({ ...item, locationId, amountMinor: 0 }).success).toBe(false);
    expect(createConcessionSchema.safeParse({ ...item, locationId, amountMinor: 1.5 }).success).toBe(false);
    expect(updateConcessionSchema.parse({ isAvailable: false })).toEqual({ isAvailable: false });
  });
});
