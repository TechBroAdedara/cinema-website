import type { AuthenticatedUser, CreateLocationInput, SetLocationStatusInput, UpdateLocationInput } from '@cinema/shared-types';
import { createLocationSchema, setLocationStatusSchema, updateLocationSchema } from '@cinema/validation';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { LocationScopeGuard } from '../auth/location-scope.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { LocationScope } from '../common/location-scope.decorator';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CreateLocationDto, LocationStatusDto, UpdateLocationDto } from './locations.dto';
import { LocationsService } from './locations.service';

@ApiTags('locations')
@ApiBearerAuth()
@Controller('locations')
@UseGuards(JwtAuthGuard, PermissionGuard, LocationScopeGuard)
export class LocationsController {
  constructor(private readonly locationsService: LocationsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a cinema location' })
  @ApiBody({ type: CreateLocationDto })
  @Permissions('locations.create')
  create(@Body(new ZodValidationPipe(createLocationSchema)) body: CreateLocationInput) {
    return this.locationsService.create(body);
  }

  @Get()
  @ApiOperation({ summary: 'List locations within the caller scope' })
  @Permissions('locations.read')
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.locationsService.findAll(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a location by id' })
  @Permissions('locations.read')
  @LocationScope('params.location')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.locationsService.findOne(id, user);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Set location status' })
  @ApiBody({ type: LocationStatusDto })
  @Permissions('locations.update')
  @LocationScope('params.location')
  setStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setLocationStatusSchema)) body: SetLocationStatusInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.locationsService.setStatus(id, body, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a location' })
  @ApiBody({ type: UpdateLocationDto })
  @Permissions('locations.update')
  @LocationScope('params.location')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateLocationSchema)) body: UpdateLocationInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.locationsService.update(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a location' })
  @Permissions('locations.delete')
  @LocationScope('params.location')
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.locationsService.remove(id, user);
  }
}

@ApiTags('public-locations')
@Controller('public/locations')
export class PublicLocationsController {
  constructor(private readonly locationsService: LocationsService) {}

  @Get()
  @ApiOperation({ summary: 'List active cinema locations' })
  findAll() {
    return this.locationsService.findPublicAll();
  }
}
