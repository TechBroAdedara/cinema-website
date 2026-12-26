import type {
  AuthenticatedUser,
  CancelShowtimeInput,
  CreateShowtimeInput,
  PublicShowtimeQueryInput,
  SetShowtimePricesInput,
  SetShowtimeStatusInput,
  ShowtimeQueryInput,
  UpdateShowtimeInput,
} from '@cinema/shared-types';
import {
  cancelShowtimeSchema,
  createShowtimeSchema,
  publicShowtimeQuerySchema,
  setShowtimePricesSchema,
  setShowtimeStatusSchema,
  showtimeQuerySchema,
  updateShowtimeSchema,
} from '@cinema/validation';
import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { LocationScopeGuard } from '../auth/location-scope.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { LocationScope } from '../common/location-scope.decorator';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import {
  CancelShowtimeDto,
  CreateShowtimeDto,
  SetShowtimePricesDto,
  ShowtimeStatusDto,
  UpdateShowtimeDto,
} from './showtimes.dto';
import { ShowtimesService } from './showtimes.service';

@ApiTags('showtimes-admin')
@ApiBearerAuth()
@Controller('showtimes')
@UseGuards(JwtAuthGuard, PermissionGuard, LocationScopeGuard)
export class ShowtimesController {
  constructor(private readonly showtimesService: ShowtimesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a showtime with a pinned layout version' })
  @ApiBody({ type: CreateShowtimeDto })
  @Permissions('showtimes.create')
  @LocationScope('body.locationId')
  create(
    @Body(new ZodValidationPipe(createShowtimeSchema)) body: CreateShowtimeInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.showtimesService.create(body, user);
  }

  @Get()
  @ApiOperation({ summary: 'List showtimes within the caller scope' })
  @ApiQuery({ name: 'locationId', required: false })
  @ApiQuery({ name: 'movieId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @Permissions('showtimes.read')
  @LocationScope('query.locationId')
  findAll(
    @Query(new ZodValidationPipe(showtimeQuerySchema)) query: ShowtimeQueryInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.showtimesService.findAll(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a showtime by id' })
  @Permissions('showtimes.read')
  @LocationScope('params.showtime')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.showtimesService.findOne(id, user);
  }

  @Get(':id/seats')
  @ApiOperation({ summary: 'List screening seats for a showtime' })
  @Permissions('showtimes.read')
  @LocationScope('params.showtime')
  findSeats(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.showtimesService.findSeats(id, user);
  }

  @Get(':id/prices')
  @ApiOperation({ summary: 'List resolved ticket prices for a showtime' })
  @Permissions('showtimes.read')
  @LocationScope('params.showtime')
  findPrices(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.showtimesService.findPrices(id, user);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Set showtime status' })
  @ApiBody({ type: ShowtimeStatusDto })
  @Permissions('showtimes.update')
  @LocationScope('params.showtime')
  setStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setShowtimeStatusSchema)) body: SetShowtimeStatusInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.showtimesService.setStatus(id, body, user);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel a showtime while preserving history' })
  @ApiBody({ type: CancelShowtimeDto })
  @Permissions('showtimes.update')
  @LocationScope('params.showtime')
  cancel(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(cancelShowtimeSchema)) body: CancelShowtimeInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.showtimesService.cancel(id, body, user);
  }

  @Patch(':id/prices')
  @ApiOperation({ summary: 'Override ticket prices for a showtime' })
  @ApiBody({ type: SetShowtimePricesDto })
  @Permissions('showtimes.update')
  @LocationScope('params.showtime')
  setPrices(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setShowtimePricesSchema)) body: SetShowtimePricesInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.showtimesService.setPrices(id, body, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Reschedule or update a showtime' })
  @ApiBody({ type: UpdateShowtimeDto })
  @Permissions('showtimes.update')
  @LocationScope('params.showtime')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateShowtimeSchema)) body: UpdateShowtimeInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.showtimesService.update(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancel a showtime through the delete endpoint' })
  @Permissions('showtimes.delete')
  @LocationScope('params.showtime')
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.showtimesService.remove(id, user);
  }
}

@ApiTags('public-showtimes')
@Controller('public')
export class PublicShowtimesController {
  constructor(private readonly showtimesService: ShowtimesService) {}

  @Get('showtimes')
  @ApiOperation({ summary: 'List available showtimes at a location' })
  @ApiQuery({ name: 'locationId', required: false })
  @ApiQuery({ name: 'movieId', required: false })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  findAll(@Query(new ZodValidationPipe(publicShowtimeQuerySchema)) query: PublicShowtimeQueryInput) {
    return this.showtimesService.findPublic(query);
  }

  @Get('showtimes/calendar')
  @ApiOperation({ summary: 'Get a screening calendar by location and date range' })
  @ApiQuery({ name: 'locationId', required: true })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  findCalendar(@Query(new ZodValidationPipe(publicShowtimeQuerySchema)) query: PublicShowtimeQueryInput) {
    return this.showtimesService.findCalendar(query);
  }
}
