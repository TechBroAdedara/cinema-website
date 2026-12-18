import { Prisma } from '@cinema/database';
import type {
  AuthenticatedUser,
  CreateLayoutInput,
  SeatDefinitionInput,
  UpdateSeatStatusInput,
} from '@cinema/shared-types';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { ScreensService } from '../screens/screens.service';

@Injectable()
export class SeatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly screensService: ScreensService,
  ) {}

  async createLayout(screenId: string, input: CreateLayoutInput, principal: AuthenticatedUser) {
    const screen = await this.screensService.findOne(screenId, principal);
    if (screen.status !== 'ACTIVE') {
      throw new ConflictException({ code: 'SCREEN_NOT_ACTIVE', message: 'Screen is not active' });
    }

    const identifiers = new Set<string>();
    for (const seat of input.seats) {
      const identifier = `${seat.rowLabel}${seat.seatNumber}`;
      if (identifiers.has(identifier)) {
        throw new BadRequestException({
          code: 'DUPLICATE_SEAT_IDENTIFIER',
          message: `Seat identifier ${identifier} appears more than once`,
        });
      }
      identifiers.add(identifier);
    }

    const latest = await this.prisma.seatLayoutVersion.findFirst({
      where: { screenId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const version = (latest?.version ?? 0) + 1;
    const rowsCount = new Set(input.seats.map((seat) => seat.rowLabel)).size;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const layout = await tx.seatLayoutVersion.create({
          data: {
            screenId,
            version,
            rowsCount,
            seatsCount: input.seats.length,
            layoutData: input.seats as Prisma.InputJsonValue,
            isActive: input.activate,
            createdById: principal.id,
          },
        });

        await tx.seat.createMany({
          data: input.seats.map((seat: SeatDefinitionInput) => this.seatData(screenId, layout.id, seat)),
        });

        if (input.activate) {
          await tx.seatLayoutVersion.updateMany({
            where: { screenId, id: { not: layout.id } },
            data: { isActive: false },
          });
          await tx.screen.update({
            where: { id: screenId },
            data: { activeLayoutVersionId: layout.id },
          });
        }

        return layout;
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async listLayouts(screenId: string, principal: AuthenticatedUser) {
    await this.screensService.findOne(screenId, principal);
    return this.prisma.seatLayoutVersion.findMany({
      where: { screenId },
      orderBy: { version: 'desc' },
    });
  }

  async activateLayout(screenId: string, layoutId: string, principal: AuthenticatedUser) {
    await this.screensService.findOne(screenId, principal);
    const layout = await this.prisma.seatLayoutVersion.findFirst({
      where: { id: layoutId, screenId },
      select: { id: true },
    });
    if (!layout) {
      throw new NotFoundException({ code: 'LAYOUT_NOT_FOUND', message: 'Seat layout not found' });
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.seatLayoutVersion.updateMany({
        where: { screenId, id: { not: layoutId } },
        data: { isActive: false },
      });
      await tx.seatLayoutVersion.update({ where: { id: layoutId }, data: { isActive: true } });
      return tx.screen.update({
        where: { id: screenId },
        data: { activeLayoutVersionId: layoutId },
      });
    });
  }

  async listSeats(screenId: string, principal: AuthenticatedUser, layoutId?: string) {
    const screen = await this.screensService.findOne(screenId, principal);
    const resolvedLayoutId = layoutId ?? screen.activeLayoutVersionId;
    if (!resolvedLayoutId) {
      throw new NotFoundException({ code: 'ACTIVE_LAYOUT_NOT_FOUND', message: 'No active seat layout' });
    }

    const layout = await this.prisma.seatLayoutVersion.findFirst({
      where: { id: resolvedLayoutId, screenId },
      select: { id: true },
    });
    if (!layout) {
      throw new NotFoundException({ code: 'LAYOUT_NOT_FOUND', message: 'Seat layout not found' });
    }

    return this.prisma.seat.findMany({
      where: { screenId, layoutVersionId: resolvedLayoutId, deletedAt: null },
      orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
    });
  }

  async updateSeatStatus(id: string, input: UpdateSeatStatusInput, principal: AuthenticatedUser) {
    const seat = await this.prisma.seat.findFirst({
      where: {
        id,
        deletedAt: null,
        screen: principal.isSuperAdmin ? undefined : { id: { in: principal.locationIds } },
      },
      select: { id: true },
    });
    if (!seat) {
      throw new NotFoundException({ code: 'SEAT_NOT_FOUND', message: 'Seat not found' });
    }

    return this.prisma.seat.update({
      where: { id },
      data: {
        status: input.status,
        isBlocked: input.isBlocked ?? input.status === 'BLOCKED',
      },
    });
  }

  private seatData(screenId: string, layoutVersionId: string, seat: SeatDefinitionInput) {
    return {
      screenId,
      layoutVersionId,
      rowLabel: seat.rowLabel,
      seatNumber: seat.seatNumber,
      identifier: `${seat.rowLabel}${seat.seatNumber}`,
      category: seat.category,
      status: seat.status,
      isWheelchair: seat.isWheelchair,
      isBlocked: seat.isBlocked || seat.status === 'BLOCKED',
      positionX: seat.positionX,
      positionY: seat.positionY,
    };
  }

  private throwConflict(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException({
        code: 'LAYOUT_CONFLICT',
        message: 'Layout version or seat identifier is already in use',
      });
    }
    throw error;
  }
}
