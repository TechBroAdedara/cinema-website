import { Prisma } from '@cinema/database';
import type {
  AuthenticatedUser,
  CreateScreenInput,
  SetScreenStatusInput,
  UpdateScreenInput,
} from '@cinema/shared-types';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { LocationsService } from '../locations/locations.service';

@Injectable()
export class ScreensService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly locationsService: LocationsService,
  ) {}

  async create(locationId: string, input: CreateScreenInput, principal: AuthenticatedUser) {
    await this.locationsService.findOne(locationId, principal);
    try {
      return await this.prisma.screen.create({
        data: {
          locationId,
          name: input.name,
          number: input.number,
          type: input.type,
          description: input.description,
          capacity: input.capacity,
          status: input.status,
        },
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async findAll(principal: AuthenticatedUser, locationId?: string) {
    if (locationId) {
      await this.locationsService.findOne(locationId, principal);
    }
    return this.prisma.screen.findMany({
      where: {
        deletedAt: null,
        ...(locationId ? { locationId } : {}),
        ...this.scopeFilter(principal),
      },
      orderBy: [{ locationId: 'asc' }, { number: 'asc' }],
    });
  }

  async findOne(id: string, principal: AuthenticatedUser) {
    const screen = await this.prisma.screen.findFirst({
      where: { id, deletedAt: null, ...this.scopeFilter(principal) },
    });
    if (!screen) {
      throw new NotFoundException({ code: 'SCREEN_NOT_FOUND', message: 'Screen not found' });
    }
    return screen;
  }

  async update(id: string, input: UpdateScreenInput, principal: AuthenticatedUser) {
    await this.findOne(id, principal);
    try {
      return await this.prisma.screen.update({ where: { id }, data: input });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async setStatus(id: string, input: SetScreenStatusInput, principal: AuthenticatedUser) {
    await this.findOne(id, principal);
    return this.prisma.screen.update({ where: { id }, data: { status: input.status } });
  }

  async remove(id: string, principal: AuthenticatedUser) {
    await this.findOne(id, principal);
    return this.prisma.screen.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  private scopeFilter(principal: AuthenticatedUser): Prisma.ScreenWhereInput {
    return principal.isSuperAdmin ? {} : { location: { id: { in: principal.locationIds } } };
  }

  private throwConflict(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException({
        code: 'SCREEN_CONFLICT',
        message: 'Screen name or number is already used at this location',
      });
    }
    throw error;
  }
}
