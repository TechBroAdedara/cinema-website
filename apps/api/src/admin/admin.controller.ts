import type {
  AssignUserLocationInput,
  AuthenticatedUser,
  GrantRoleInput,
  PermissionOverrideInput,
} from '@cinema/shared-types';
import {
  adminBookingQuerySchema,
  assignUserLocationSchema,
  auditQuerySchema,
  dashboardQuerySchema,
  grantRoleSchema,
  permissionOverrideSchema,
  reportQuerySchema,
  updateSettingSchema,
  type AdminBookingQueryInput,
  type AuditQueryInput,
  type DashboardQueryInput,
  type ReportQueryInput,
  type UpdateSettingInput,
} from '@cinema/validation';
import { Body, Controller, Get, Param, Patch, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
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
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('users')
  @Permissions('roles.manage')
  @ApiOperation({ summary: 'List users within the caller scope' })
  listUsers(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.listUsers(user);
  }

  @Get('roles')
  @Permissions('roles.manage')
  @ApiOperation({ summary: 'List roles and their permissions' })
  listRoles() {
    return this.adminService.listRoles();
  }

  @Get('permissions')
  @Permissions('roles.manage')
  @ApiOperation({ summary: 'List permissions' })
  listPermissions() {
    return this.adminService.listPermissions();
  }

  @Post('users/:userId/locations')
  @Permissions('roles.manage')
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
  @Permissions('roles.manage')
  @ApiOperation({ summary: 'List location assignments for a user' })
  listUserLocations(@Param('userId') userId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.adminService.listUserLocations(userId, user);
  }

  @Post('users/:userId/roles')
  @Permissions('roles.manage')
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
  @Permissions('roles.manage')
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
  @Permissions('roles.manage')
  @ApiOperation({ summary: 'List effective role permissions and overrides for a user' })
  listUserPermissions(@Param('userId') userId: string) {
    return this.adminService.listUserPermissions(userId);
  }

  @Get('dashboard')
  @Permissions('reports.read')
  @LocationScope('query.locationId')
  @ApiOperation({ summary: 'Get DB-derived dashboard metrics within the caller scope' })
  dashboard(@CurrentUser() user: AuthenticatedUser, @Query(new ZodValidationPipe(dashboardQuerySchema)) query: DashboardQueryInput) {
    return this.adminService.dashboard(user, query);
  }

  @Get('bookings')
  @Permissions('bookings.read')
  @LocationScope('query.locationId')
  @ApiOperation({ summary: 'Search bookings within the caller scope' })
  listBookings(@CurrentUser() user: AuthenticatedUser, @Query(new ZodValidationPipe(adminBookingQuerySchema)) query: AdminBookingQueryInput) {
    return this.adminService.listBookings(user, query);
  }

  @Get('bookings/:id')
  @Permissions('bookings.read')
  @ApiOperation({ summary: 'Get booking details within the caller scope' })
  getBooking(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.adminService.getBooking(user, id);
  }

  @Get('audit-logs')
  @Permissions('audit.read')
  @LocationScope('query.locationId')
  @ApiOperation({ summary: 'List audit logs within the caller scope' })
  auditLogs(@CurrentUser() user: AuthenticatedUser, @Query(new ZodValidationPipe(auditQuerySchema)) query: AuditQueryInput) {
    return this.adminService.auditLogs(user, query);
  }

  @Get('reports')
  @Permissions('reports.read')
  @LocationScope('query.locationId')
  @ApiOperation({ summary: 'Get revenue, bookings, and occupancy report within the caller scope' })
  report(@CurrentUser() user: AuthenticatedUser, @Query(new ZodValidationPipe(reportQuerySchema)) query: ReportQueryInput) {
    return this.adminService.report(user, query);
  }

  @Get('reports/export.csv')
  @Permissions('reports.read')
  @LocationScope('query.locationId')
  @ApiOperation({ summary: 'Export the report as CSV within the caller scope' })
  async exportReport(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(reportQuerySchema)) query: ReportQueryInput,
    @Res() response: FastifyReply,
  ) {
    const report = await this.adminService.report(user, query);
    const columns = ['reference', 'createdAt', 'location', 'movie', 'screen', 'startsAt', 'seats', 'capacity', 'grossMinor', 'discountMinor', 'netMinor', 'currency', 'status'];
    const escape = (value: unknown) => {
      const text = value == null ? '' : String(value);
      return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const lines = [columns.join(','), ...report.rows.map((row) => columns.map((column) => escape((row as Record<string, unknown>)[column])).join(','))];
    response.header('Content-Type', 'text/csv; charset=utf-8');
    response.header('Content-Disposition', 'attachment; filename="heritage-report.csv"');
    response.send(lines.join('\r\n'));
  }

  @Get('transactions')
  @Permissions('refunds.read')
  @LocationScope('query.locationId')
  @ApiOperation({ summary: 'List payments and refunds within the caller scope' })
  transactions(@CurrentUser() user: AuthenticatedUser, @Query(new ZodValidationPipe(reportQuerySchema)) query: ReportQueryInput) {
    return this.adminService.transactions(user, query);
  }

  @Get('settings')
  @Permissions('settings.manage')
  @ApiOperation({ summary: 'List system settings with secret values masked' })
  listSettings(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.listSettings(user);
  }

  @Patch('settings')
  @Permissions('settings.manage')
  @ApiOperation({ summary: 'Update a system setting and record an audit log' })
  updateSetting(@CurrentUser() user: AuthenticatedUser, @Body(new ZodValidationPipe(updateSettingSchema)) body: UpdateSettingInput) {
    return this.adminService.updateSetting(body, user);
  }
}
