import type { AuthenticatedUser, BannerQueryInput, CreateBannerInput, UpdateBannerInput } from '@cinema/shared-types';
import { bannerQuerySchema, createBannerSchema, updateBannerSchema } from '@cinema/validation';
import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { LocationScopeGuard } from '../auth/location-scope.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { LocationScope } from '../common/location-scope.decorator';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CreateBannerDto, UpdateBannerDto } from './banners.dto';
import { BannersService } from './banners.service';

@ApiTags('banners-admin')
@ApiBearerAuth()
@Controller('banners')
@UseGuards(JwtAuthGuard, PermissionGuard, LocationScopeGuard)
export class BannersController {
  constructor(private readonly bannersService: BannersService) {}

  @Post()
  @ApiOperation({ summary: 'Create a banner' })
  @ApiBody({ type: CreateBannerDto })
  @Permissions('cms.manage')
  @LocationScope('body.locationId')
  create(@Body(new ZodValidationPipe(createBannerSchema)) body: CreateBannerInput) {
    return this.bannersService.create(body);
  }

  @Get()
  @ApiOperation({ summary: 'List banners within the caller scope' })
  @Permissions('cms.manage')
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.bannersService.findAll(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a banner by id' })
  @Permissions('cms.manage')
  @LocationScope('params.banner')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.bannersService.findOne(id, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a banner' })
  @ApiBody({ type: UpdateBannerDto })
  @Permissions('cms.manage')
  @LocationScope('params.banner')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateBannerSchema)) body: UpdateBannerInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bannersService.update(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a banner' })
  @Permissions('cms.manage')
  @LocationScope('params.banner')
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.bannersService.remove(id, user);
  }
}

@ApiTags('public-banners')
@Controller('public')
export class PublicBannersController {
  constructor(private readonly bannersService: BannersService) {}

  @Get('banners')
  @ApiOperation({ summary: 'List active public banners' })
  @ApiQuery({ name: 'locationId', required: false })
  findAll(@Query(new ZodValidationPipe(bannerQuerySchema)) query: BannerQueryInput) {
    return this.bannersService.findPublic(query);
  }
}
