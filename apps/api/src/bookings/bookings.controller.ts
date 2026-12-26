import type { AuthenticatedUser } from '@cinema/shared-types';
import { Controller, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { BookingsService } from './bookings.service';

// Retain cancellation for existing seat-based bookings.
@Controller('public/bookings')
@UseGuards(OptionalJwtAuthGuard)
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post(':reference/cancel')
  cancel(@Param('reference') reference: string, @Headers('x-guest-token') token: string | undefined,
    @CurrentUser(true) user?: AuthenticatedUser) {
    return this.bookings.cancelBooking(reference, token, user);
  }
}
