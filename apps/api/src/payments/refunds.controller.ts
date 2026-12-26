import type { AuthenticatedUser } from '@cinema/shared-types';
import { Body, Controller, Get, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { LocationScopeGuard } from '../auth/location-scope.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { LocationScope } from '../common/location-scope.decorator';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { RefundsService } from './refunds.service';

@Controller('public/bookings/:reference/refund')
export class RefundRequestController {
  constructor(private readonly refunds: RefundsService) {}

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  request(@Param('reference') reference: string, @Headers('x-guest-token') token: string | undefined,
    @CurrentUser(true) user: AuthenticatedUser | undefined,
    @Body(new ZodValidationPipe(z.object({ reason: z.string().trim().min(1).max(500) }))) body: { reason: string }) {
    return this.refunds.request(reference, body.reason, token, user);
  }
}

@Controller('admin/locations/:locationId/refunds')
@UseGuards(JwtAuthGuard, PermissionGuard, LocationScopeGuard)
@LocationScope('params.locationId')
export class AdminRefundsController {
  constructor(private readonly refunds: RefundsService) {}

  @Get()
  @Permissions('refunds.read')
  list(@Param('locationId') locationId: string) { return this.refunds.list(locationId); }

  @Post(':id/review')
  @Permissions('refunds.create')
  review(@Param('locationId') locationId: string, @Param('id') id: string, @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(z.object({ approve: z.boolean() }))) body: { approve: boolean }) {
    return this.refunds.review(id, locationId, user.id, body.approve);
  }

  @Post(':id/refresh')
  @Permissions('refunds.create')
  refresh(@Param('locationId') locationId: string, @Param('id') id: string) { return this.refunds.refresh(id, locationId); }
}
