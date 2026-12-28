import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { LocationScopeGuard } from '../auth/location-scope.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { LocationScope } from '../common/location-scope.decorator';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ConcessionsService } from './concessions.service';
import { createConcessionSchema, updateConcessionSchema, type CreateConcessionInput, type UpdateConcessionInput } from './concessions.validation';
import type { z } from 'zod';

@ApiTags('concessions-admin')
@ApiBearerAuth()
@Controller('concessions')
@UseGuards(JwtAuthGuard, PermissionGuard, LocationScopeGuard)
@Permissions('locations.update')
export class ConcessionsController {
  constructor(private readonly concessions: ConcessionsService) {}

  @Get()
  @LocationScope('query.locationId')
  list(@Query('locationId', ParseUUIDPipe) locationId: string) {
    return this.concessions.list(locationId);
  }

  @Post()
  @LocationScope('body.locationId')
  create(@Body(new ZodValidationPipe(createConcessionSchema)) body: z.infer<typeof createConcessionSchema>) {
    const { locationId, ...item } = body;
    return this.concessions.create(locationId, item);
  }

  @Patch(':id')
  @LocationScope('query.locationId')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('locationId', ParseUUIDPipe) locationId: string,
    @Body(new ZodValidationPipe(updateConcessionSchema)) body: UpdateConcessionInput,
  ) {
    return this.concessions.update(locationId, id, body);
  }
}

@ApiTags('public-concessions')
@Controller('public/locations')
export class PublicConcessionsController {
  constructor(private readonly concessions: ConcessionsService) {}

  @Get(':locationId/concessions')
  list(@Param('locationId', ParseUUIDPipe) locationId: string) {
    return this.concessions.list(locationId, true);
  }
}
