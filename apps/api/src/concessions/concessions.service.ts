import { Prisma } from '@cinema/database';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { CreateConcessionInput, UpdateConcessionInput } from './concessions.validation';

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

  private handleDuplicate(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException('This SKU already exists at this cinema');
    }
    throw error;
  }
}
