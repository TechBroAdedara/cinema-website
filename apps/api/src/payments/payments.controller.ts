import type { AuthenticatedUser } from '@cinema/shared-types';
import { Controller, Get, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { PaymentsService } from './payments.service';

@Controller('public')
@UseGuards(OptionalJwtAuthGuard)
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('bookings/:reference/payment')
  initialize(@Param('reference') reference: string, @Headers('x-guest-token') token?: string, @CurrentUser(true) user?: AuthenticatedUser) {
    return this.payments.initialize(reference, token, user);
  }

  @Get('bookings/:reference/payment-status')
  status(@Param('reference') reference: string, @Headers('x-guest-token') token?: string, @CurrentUser(true) user?: AuthenticatedUser) {
    return this.payments.status(reference, token, user);
  }

  @Post('bookings/:reference/payment-confirmation')
  confirmReturn(@Param('reference') reference: string, @Headers('x-guest-token') token?: string, @CurrentUser(true) user?: AuthenticatedUser) {
    return this.payments.confirmReturn(reference, token, user);
  }

  @Get('bookings/:reference/tickets')
  tickets(@Param('reference') reference: string, @Headers('x-guest-token') token?: string, @CurrentUser(true) user?: AuthenticatedUser) {
    return this.payments.tickets(reference, token, user);
  }

  @Get('bookings/:reference/receipt')
  receipt(@Param('reference') reference: string, @Headers('x-guest-token') token?: string, @CurrentUser(true) user?: AuthenticatedUser) {
    return this.payments.receipt(reference, token, user);
  }

  @Get('me/tickets')
  @UseGuards(JwtAuthGuard)
  myTickets(@CurrentUser() user: AuthenticatedUser) {
    return this.payments.myTickets(user);
  }
}
