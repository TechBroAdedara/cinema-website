import type {
  AuthenticatedUser,
  CreateScreenInput,
  SetScreenStatusInput,
  UpdateScreenInput,
  UserQueryInput,
} from '@cinema/shared-types';
import {
  createScreenSchema,
  setScreenStatusSchema,
  updateScreenSchema,
  userQuerySchema,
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
import { CreateScreenDto, ScreenStatusDto, UpdateScreenDto } from './screens.dto';
import { ScreensService } from './screens.service';

@ApiTags('screens')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard, PermissionGuard, LocationScopeGuard)
export class ScreensController {
  constructor(private readonly screensService: ScreensService) {}

  @Post('locations/:locationId/screens')
  @ApiOperation({ summary: 'Create a screen at a location' })
  @ApiBody({ type: CreateScreenDto })
  @Permissions('screens.create')
  @LocationScope('params.locationId')
  create(
    @Param('locationId') locationId: string,
    @Body(new ZodValidationPipe(createScreenSchema)) body: CreateScreenInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.screensService.create(locationId, body, user);
  }

  @Get('screens')
  @ApiOperation({ summary: 'List screens within the caller scope' })
  @ApiQuery({ name: 'locationId', required: false })
  @Permissions('screens.read')
  @LocationScope('query.locationId')
  findAll(
    @Query(new ZodValidationPipe(userQuerySchema)) query: UserQueryInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.screensService.findAll(user, query.locationId);
  }

  @Get('screens/:id')
  @ApiOperation({ summary: 'Get a screen by id' })
  @Permissions('screens.read')
  @LocationScope('params.screen')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.screensService.findOne(id, user);
  }

  @Patch('screens/:id/status')
  @ApiOperation({ summary: 'Set screen status' })
  @ApiBody({ type: ScreenStatusDto })
  @Permissions('screens.update')
  @LocationScope('params.screen')
  setStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setScreenStatusSchema)) body: SetScreenStatusInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.screensService.setStatus(id, body, user);
  }

  @Patch('screens/:id')
  @ApiOperation({ summary: 'Update a screen' })
  @ApiBody({ type: UpdateScreenDto })
  @Permissions('screens.update')
  @LocationScope('params.screen')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateScreenSchema)) body: UpdateScreenInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.screensService.update(id, body, user);
  }

  @Delete('screens/:id')
  @ApiOperation({ summary: 'Soft delete a screen' })
  @Permissions('screens.delete')
  @LocationScope('params.screen')
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.screensService.remove(id, user);
  }
}
