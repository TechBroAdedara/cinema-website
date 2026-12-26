import type { AuthenticatedUser } from '@cinema/shared-types';
import { Body, Controller, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AdmissionBookingsService, admissionBookingSchema, type AdmissionBookingInput } from './admission-bookings.service';

@Controller('public/admission-bookings')
@UseGuards(OptionalJwtAuthGuard)
export class AdmissionBookingsController {
  constructor(private readonly bookings: AdmissionBookingsService) {}

  @Post()
  async create(@Body(new ZodValidationPipe(admissionBookingSchema)) body: AdmissionBookingInput,
    @Headers('idempotency-key') key: string | undefined, @CurrentUser(true) user?: AuthenticatedUser) {
    const booking = await this.bookings.create(body, key, user);
    return { reference: booking.reference, status: booking.status, quantity: booking.quantity,
      totalMinor: booking.totalMinor, currency: booking.currency, expiresAt: booking.expiresAt };
  }

  @Post(':reference/cancel')
  cancel(@Param('reference') reference: string, @Headers('x-guest-token') token: string | undefined,
    @CurrentUser(true) user?: AuthenticatedUser) {
    return this.bookings.cancel(reference, token, user);
  }
}
