import type { AuthenticatedUser } from '@cinema/shared-types';
import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { BookingsService } from './bookings.service';
import { createBookingSchema, createHoldSchema, type CreateBookingInput, type CreateHoldInput } from './bookings.dto';

@ApiTags('booking')
@Controller('public')
@UseGuards(OptionalJwtAuthGuard)
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get('showtimes/:showtimeId/seats')
  @ApiOperation({ summary: 'Get public seat availability for a showtime' })
  seatMap(@Param('showtimeId') showtimeId: string) {
    return this.bookings.seatMap(showtimeId);
  }

  @Post('showtimes/:showtimeId/seat-holds')
  @ApiOperation({ summary: 'Atomically hold selected seats for ten minutes' })
  @ApiBody({ schema: { example: { screeningSeatIds: ['8d80e62d-a2d4-4e65-93f8-26de9c01e1fa'] } } })
  createHold(
    @Param('showtimeId') showtimeId: string,
    @Body(new ZodValidationPipe(createHoldSchema)) body: CreateHoldInput,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.bookings.createHold(showtimeId, body, user);
  }

  @Get('seat-holds/:id')
  @ApiOperation({ summary: 'Get seats attached to a customer-owned hold' })
  holdDetails(
    @Param('id') id: string,
    @Headers('x-guest-token') guestToken?: string,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.bookings.holdDetails(id, guestToken, user);
  }

  @Patch('seat-holds/:id/renew')
  @ApiOperation({ summary: 'Renew an active hold once for ten minutes' })
  renewHold(
    @Param('id') id: string,
    @Headers('x-guest-token') guestToken?: string,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.bookings.renewHold(id, guestToken, user);
  }

  @Delete('seat-holds/:id')
  @ApiOperation({ summary: 'Release a customer-owned seat hold' })
  releaseHold(
    @Param('id') id: string,
    @Headers('x-guest-token') guestToken?: string,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.bookings.releaseHold(id, guestToken, user);
  }

  @Post('bookings')
  @ApiOperation({ summary: 'Create an idempotent pending booking from an active hold' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiBody({ schema: { example: {
    holdId: '8d80e62d-a2d4-4e65-93f8-26de9c01e1fa', guestToken: 'hex-token-returned-by-hold',
    email: 'guest@example.com', firstName: 'Ada', lastName: 'Okafor', phone: '+2348012345678',
  } } })
  createBooking(
    @Body(new ZodValidationPipe(createBookingSchema)) body: CreateBookingInput,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.bookings.createBooking(body, idempotencyKey, user);
  }

  @Post('bookings/:reference/cancel')
  @ApiOperation({ summary: 'Cancel a pending booking before payment' })
  cancelBooking(
    @Param('reference') reference: string,
    @Headers('x-guest-token') guestToken?: string,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.bookings.cancelBooking(reference, guestToken, user);
  }
}
