import type {
  AuthenticatedUser,
  CreateLayoutInput,
  SeatQueryInput,
  UpdateSeatStatusInput,
} from '@cinema/shared-types';
import { createLayoutSchema, seatQuerySchema, updateSeatStatusSchema } from '@cinema/validation';
import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { LocationScopeGuard } from '../auth/location-scope.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { LocationScope } from '../common/location-scope.decorator';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CreateLayoutDto, UpdateSeatStatusDto } from './seats.dto';
import { SeatsService } from './seats.service';

@ApiTags('seats')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard, LocationScopeGuard)
export class SeatsController {
  constructor(private readonly seatsService: SeatsService) {}

  @Post('screens/:screenId/layouts')
  @ApiOperation({ summary: 'Create a new immutable seat layout version' })
  @ApiBody({ type: CreateLayoutDto })
  @Permissions('seats.create')
  @LocationScope('params.screenId')
  createLayout(
    @Param('screenId') screenId: string,
    @Body(new ZodValidationPipe(createLayoutSchema)) body: CreateLayoutInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.seatsService.createLayout(screenId, body, user);
  }

  @Get('screens/:screenId/layouts')
  @ApiOperation({ summary: 'List seat layout versions for a screen' })
  @Permissions('seats.read')
  @LocationScope('params.screenId')
  listLayouts(@Param('screenId') screenId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.seatsService.listLayouts(screenId, user);
  }

  @Post('screens/:screenId/layouts/:layoutId/activate')
  @ApiOperation({ summary: 'Activate a seat layout version' })
  @Permissions('seats.update')
  @LocationScope('params.screenId')
  activateLayout(
    @Param('screenId') screenId: string,
    @Param('layoutId') layoutId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.seatsService.activateLayout(screenId, layoutId, user);
  }

  @Get('screens/:screenId/seats')
  @ApiOperation({ summary: 'List seats for a layout version' })
  @ApiQuery({ name: 'layoutId', required: false })
  @Permissions('seats.read')
  @LocationScope('params.screenId')
  listSeats(
    @Param('screenId') screenId: string,
    @Query(new ZodValidationPipe(seatQuerySchema)) query: SeatQueryInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.seatsService.listSeats(screenId, user, query.layoutId);
  }

  @Patch('seats/:id/status')
  @ApiOperation({ summary: 'Update seat status' })
  @ApiBody({ type: UpdateSeatStatusDto })
  @Permissions('seats.update')
  @LocationScope('params.seat')
  updateStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateSeatStatusSchema)) body: UpdateSeatStatusInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.seatsService.updateSeatStatus(id, body, user);
  }
}
