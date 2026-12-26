import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { LocationScopeGuard } from '../auth/location-scope.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { LocationScope } from '../common/location-scope.decorator';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { TicketsService } from './tickets.service';

const scanSchema = z.object({ reference: z.string().trim().min(1).max(64) });

@Controller('staff/locations/:locationId/tickets')
@UseGuards(JwtAuthGuard, PermissionGuard, LocationScopeGuard)
@LocationScope('params.locationId')
export class TicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Post('scan')
  @Permissions('tickets.validate')
  scan(@Param('locationId') locationId: string, @Body(new ZodValidationPipe(scanSchema)) body: { reference: string }) {
    return this.tickets.use(body.reference.trim(), locationId);
  }
}
