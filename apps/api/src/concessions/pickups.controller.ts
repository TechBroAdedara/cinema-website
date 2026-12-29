import { Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import type { AuthenticatedUser } from '@cinema/shared-types';
import { z } from 'zod';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { LocationScopeGuard } from '../auth/location-scope.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { LocationScope } from '../common/location-scope.decorator';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PickupsService } from './pickups.service';

const referenceSchema = z.string().trim().toUpperCase().regex(/^HP-[0-9A-F]{20}$/);
const querySchema = z.object({
  status: z.enum(['PENDING', 'COLLECTED', 'CANCELLED']).default('PENDING'),
  reference: referenceSchema.optional(),
});

@Controller('staff/locations/:locationId/concession-pickups')
@UseGuards(JwtAuthGuard, PermissionGuard, LocationScopeGuard)
@LocationScope('params.locationId')
@Permissions('concessions.fulfill')
export class PickupsController {
  constructor(private readonly pickups: PickupsService) {}

  @Get()
  list(@Param('locationId', ParseUUIDPipe) locationId: string,
    @Query(new ZodValidationPipe(querySchema)) query: z.infer<typeof querySchema>) {
    return this.pickups.list(locationId, query.status, query.reference);
  }

  @Get('metrics')
  metrics(@Param('locationId', ParseUUIDPipe) locationId: string) {
    return this.pickups.metrics(locationId);
  }

  @Post(':reference/collect')
  collect(@Param('locationId', ParseUUIDPipe) locationId: string,
    @Param('reference', new ZodValidationPipe(referenceSchema)) reference: string,
    @CurrentUser() user: AuthenticatedUser) {
    return this.pickups.collect(locationId, reference, user.id);
  }
}
