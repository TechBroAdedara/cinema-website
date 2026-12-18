import type {
  AssignUserLocationInput,
  AuthenticatedUser,
  GrantRoleInput,
  PermissionOverrideInput,
} from '@cinema/shared-types';
import {
  assignUserLocationSchema,
  grantRoleSchema,
  permissionOverrideSchema,
} from '@cinema/validation';
import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { LocationScopeGuard } from '../auth/location-scope.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { LocationScope } from '../common/location-scope.decorator';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AdminService } from './admin.service';
import { AssignUserLocationDto, GrantRoleDto, PermissionOverrideDto } from './admin.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtAuthGuard, PermissionGuard, LocationScopeGuard)
@Permissions('roles.manage')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('users')
  @ApiOperation({ summary: 'List users within the caller scope' })
  listUsers(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.listUsers(user);
  }

  @Get('roles')
  @ApiOperation({ summary: 'List roles and their permissions' })
  listRoles() {
    return this.adminService.listRoles();
  }

  @Get('permissions')
  @ApiOperation({ summary: 'List permissions' })
  listPermissions() {
    return this.adminService.listPermissions();
  }

  @Post('users/:userId/locations')
  @ApiOperation({ summary: 'Assign a user to a location' })
  @ApiBody({ type: AssignUserLocationDto })
  @LocationScope('body.locationId')
  assignLocation(
    @Param('userId') _userId: string,
    @Body(new ZodValidationPipe(assignUserLocationSchema)) body: AssignUserLocationInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.adminService.assignUserLocation(body, user);
  }

  @Get('users/:userId/locations')
  @ApiOperation({ summary: 'List location assignments for a user' })
  listUserLocations(@Param('userId') userId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.adminService.listUserLocations(userId, user);
  }

  @Post('users/:userId/roles')
  @ApiOperation({ summary: 'Grant a role globally or at one location' })
  @ApiBody({ type: GrantRoleDto })
  @LocationScope('body.locationId')
  grantRole(
    @Param('userId') _userId: string,
    @Body(new ZodValidationPipe(grantRoleSchema)) body: GrantRoleInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.adminService.grantRole(body, user);
  }

  @Post('users/:userId/permissions')
  @ApiOperation({ summary: 'Set a global or location-scoped permission override' })
  @ApiBody({ type: PermissionOverrideDto })
  @LocationScope('body.locationId')
  setPermissionOverride(
    @Param('userId') _userId: string,
    @Body(new ZodValidationPipe(permissionOverrideSchema)) body: PermissionOverrideInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.adminService.setPermissionOverride(body, user);
  }

  @Get('users/:userId/permissions')
  @ApiOperation({ summary: 'List effective role permissions and overrides for a user' })
  listUserPermissions(@Param('userId') userId: string) {
    return this.adminService.listUserPermissions(userId);
  }
}
