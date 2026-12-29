import { Prisma } from '@cinema/database';
import type { AuthenticatedUser } from '@cinema/shared-types';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type {
  CreateConcessionInput,
  SyncConcessionsInput,
  UpdateConcessionInput,
} from './concessions.validation';

@Injectable()
export class ConcessionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(locationId: string, publicOnly = false) {
    const location = await this.prisma.location.findFirst({
      where: { id: locationId, deletedAt: null, ...(publicOnly ? { status: 'ACTIVE' } : {}) },
      select: { id: true, currency: true, concessionOrderingEnabled: true },
    });
    if (!location) throw new NotFoundException('Cinema location not found');
    if (publicOnly && !location.concessionOrderingEnabled) return [];
    return this.prisma.concessionItem.findMany({
      where: {
        locationId,
        ...(publicOnly ? { isAvailable: true, currency: location.currency } : {}),
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async create(locationId: string, input: CreateConcessionInput) {
    const location = await this.prisma.location.findFirst({
      where: { id: locationId, deletedAt: null },
      select: { currency: true },
    });
    if (!location) throw new NotFoundException('Cinema location not found');
    try {
      return await this.prisma.concessionItem.create({
        data: { ...input, locationId, currency: location.currency },
      });
    } catch (error) {
      this.handleDuplicate(error);
    }
  }

  async update(locationId: string, id: string, input: UpdateConcessionInput) {
    const item = await this.prisma.concessionItem.findFirst({ where: { id, locationId } });
    if (!item) throw new NotFoundException('Concession item not found at this cinema');
    try {
      return await this.prisma.concessionItem.update({ where: { id }, data: input });
    } catch (error) {
      this.handleDuplicate(error);
    }
  }

  /**
   * Removes an item from a cinema's menu. Items with no order history are permanently deleted;
   * items referenced by bookings or stock reservations are retired (marked unavailable) so
   * order receipts and stock accounting remain intact.
   */
  async remove(locationId: string, id: string) {
    const item = await this.prisma.concessionItem.findFirst({ where: { id, locationId } });
    if (!item) throw new NotFoundException('Concession item not found at this cinema');

    const [bookingLineCount, reservationCount] = await Promise.all([
      this.prisma.bookingLine.count({ where: { concessionId: id } }),
      this.prisma.concessionReservation.count({ where: { concessionItemId: id } }),
    ]);
    const hasHistory = bookingLineCount > 0 || reservationCount > 0;

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (hasHistory) {
          await tx.concessionItem.update({ where: { id }, data: { isAvailable: false } });
          return { id, deleted: false, archived: true };
        }
        await tx.cartItem.deleteMany({ where: { concessionItemId: id } });
        await tx.concessionItem.delete({ where: { id } });
        return { id, deleted: true, archived: false };
      });
    } catch (error) {
      // A concurrent checkout may have referenced the item between the count and the delete.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        await this.prisma.concessionItem.update({ where: { id }, data: { isAvailable: false } });
        return { id, deleted: false, archived: true };
      }
      throw error;
    }
  }

  /**
   * Syncs source items to other locations matched by SKU. Creates missing SKUs at the target,
   * and (in upsert mode) updates matching SKUs. Target items always use the target currency.
   */
  async sync(user: AuthenticatedUser, input: SyncConcessionsInput) {
    const targetIds = Array.from(new Set(input.targetLocationIds)).filter(
      (id) => id !== input.locationId,
    );
    if (!targetIds.length) {
      throw new BadRequestException('Choose at least one target cinema other than the source cinema');
    }

    const locations = await this.prisma.location.findMany({
      where: { id: { in: [input.locationId, ...targetIds] }, deletedAt: null },
      select: { id: true, name: true, branchCode: true, currency: true },
    });
    const locationById = new Map(locations.map((location) => [location.id, location]));
    const source = locationById.get(input.locationId);
    if (!source) throw new NotFoundException('Source cinema location not found');

    for (const targetId of targetIds) {
      const target = locationById.get(targetId);
      if (!target) throw new NotFoundException('One or more target cinema locations were not found');
      if (!this.canManageConcessionsAt(user, targetId)) {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: `You do not have permission to manage concessions at ${target.name} (${target.branchCode})`,
        });
      }
    }

    const requestedItemIds = input.itemIds ? Array.from(new Set(input.itemIds)) : undefined;
    const sourceItems = await this.prisma.concessionItem.findMany({
      where: {
        locationId: input.locationId,
        ...(requestedItemIds ? { id: { in: requestedItemIds } } : {}),
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
    if (!sourceItems.length) {
      throw new BadRequestException('There are no concession items at the source cinema to sync');
    }
    if (requestedItemIds && sourceItems.length !== requestedItemIds.length) {
      throw new BadRequestException('Some selected items do not belong to the source cinema');
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const results = [];
          for (const targetId of targetIds) {
            const target = locationById.get(targetId)!;
            const existing = await tx.concessionItem.findMany({
              where: {
                locationId: targetId,
                sku: { in: sourceItems.map((item) => item.sku) },
              },
              select: { id: true, sku: true },
            });
            const existingBySku = new Map(existing.map((item) => [item.sku, item.id]));
            const createRows: Prisma.ConcessionItemCreateManyInput[] = [];
            let updated = 0;
            let skipped = 0;

            for (const item of sourceItems) {
              const data = {
                name: item.name,
                description: item.description,
                imageUrl: item.imageUrl,
                category: item.category,
                amountMinor: item.amountMinor,
                isAvailable: item.isAvailable,
                stockLimit: item.stockLimit,
                currency: target.currency,
              };
              const existingId = existingBySku.get(item.sku);
              if (existingId) {
                if (input.mode === 'create-only') {
                  skipped += 1;
                } else {
                  await tx.concessionItem.update({ where: { id: existingId }, data });
                  updated += 1;
                }
              } else {
                createRows.push({
                  ...data,
                  sku: item.sku,
                  locationId: targetId,
                });
              }
            }

            if (createRows.length) {
              await tx.concessionItem.createMany({ data: createRows });
            }

            results.push({
              locationId: targetId,
              name: target.name,
              branchCode: target.branchCode,
              currency: target.currency,
              currencyMismatch: target.currency !== source.currency,
              created: createRows.length,
              updated,
              skipped,
            });
          }

          const totals = results.reduce(
            (sum, entry) => ({
              created: sum.created + entry.created,
              updated: sum.updated + entry.updated,
              skipped: sum.skipped + entry.skipped,
            }),
            { created: 0, updated: 0, skipped: 0 },
          );

          return {
            sourceLocationId: input.locationId,
            sourceName: source.name,
            mode: input.mode,
            itemCount: sourceItems.length,
            totals,
            targets: results,
          };
        },
        { maxWait: 10_000, timeout: 30_000 },
      );
    } catch (error) {
      this.handleDuplicate(error);
    }
  }

  private canManageConcessionsAt(user: AuthenticatedUser, locationId: string): boolean {
    if (user.isSuperAdmin) return true;
    if (!user.locationIds.includes(locationId)) return false;
    if ((user.locationDeniedPermissions[locationId] ?? []).includes('locations.update')) {
      return false;
    }
    return Boolean(
      user.permissions.includes('locations.update') ||
        user.locationPermissions[locationId]?.includes('locations.update'),
    );
  }

  private handleDuplicate(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException('This SKU already exists at this cinema');
    }
    throw error;
  }
}
