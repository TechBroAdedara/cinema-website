import { Prisma } from '@cinema/database';
import type {
  AuthenticatedUser,
  CreateLocationInput,
  SetLocationStatusInput,
  UpdateLocationInput,
} from '@cinema/shared-types';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class LocationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateLocationInput) {
    const { operatingHours, ...rest } = input;
    try {
      return await this.prisma.location.create({
        data: {
          ...rest,
          operatingHours: operatingHours as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({
          code: 'LOCATION_BRANCH_CODE_IN_USE',
          message: 'Branch code is already in use',
        });
      }
      throw error;
    }
  }

  async findAll(principal: AuthenticatedUser) {
    return this.prisma.location.findMany({
      where: {
        deletedAt: null,
        ...this.scopeFilter(principal),
      },
      orderBy: { name: 'asc' },
    });
  }

  async findPublicAll() {
    return this.prisma.location.findMany({
      where: { status: 'ACTIVE', deletedAt: null },
      orderBy: [{ state: 'asc' }, { city: 'asc' }, { name: 'asc' }],
    });
  }

  async findOne(id: string, principal: AuthenticatedUser) {
    const location = await this.prisma.location.findFirst({
      where: { id, deletedAt: null, ...this.scopeFilter(principal) },
    });
    if (!location) {
      throw new NotFoundException({ code: 'LOCATION_NOT_FOUND', message: 'Location not found' });
    }
    return location;
  }

  async update(id: string, input: UpdateLocationInput, principal: AuthenticatedUser) {
    await this.findOne(id, principal);
    const { operatingHours, ...rest } = input;
    try {
      return await this.prisma.location.update({
        where: { id },
        data: {
          ...rest,
          ...(operatingHours ? { operatingHours: operatingHours as Prisma.InputJsonValue } : {}),
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({
          code: 'LOCATION_BRANCH_CODE_IN_USE',
          message: 'Branch code is already in use',
        });
      }
      throw error;
    }
  }

  async setStatus(id: string, input: SetLocationStatusInput, principal: AuthenticatedUser) {
    await this.findOne(id, principal);
    return this.prisma.location.update({ where: { id }, data: { status: input.status } });
  }

  async remove(id: string, principal: AuthenticatedUser) {
    await this.findOne(id, principal);
    return this.prisma.location.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  private scopeFilter(principal: AuthenticatedUser): Prisma.LocationWhereInput {
    return principal.isSuperAdmin ? {} : { id: { in: principal.locationIds } };
  }
}
