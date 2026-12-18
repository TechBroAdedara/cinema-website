import type {
  AuthenticatedUser,
  CreatePromotionInput,
  PromotionQueryInput,
  SetPromotionStatusInput,
  UpdatePromotionInput,
  ValidatePromotionInput,
} from '@cinema/shared-types';
import {
  createPromotionSchema,
  promotionQuerySchema,
  setPromotionStatusSchema,
  updatePromotionSchema,
  validatePromotionSchema,
} from '@cinema/validation';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import {
  CreatePromotionDto,
  PromotionStatusDto,
  UpdatePromotionDto,
  ValidatePromotionDto,
} from './promotions.dto';
import { PromotionsService } from './promotions.service';

@ApiTags('promotions-admin')
@ApiBearerAuth()
@Controller('promotions')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class PromotionsController {
  constructor(private readonly promotionsService: PromotionsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a promotion' })
  @ApiBody({ type: CreatePromotionDto })
  @Permissions('promotions.create')
  create(
    @Body(new ZodValidationPipe(createPromotionSchema)) body: CreatePromotionInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.promotionsService.create(body, user);
  }

  @Get()
  @ApiOperation({ summary: 'List promotions within the caller scope' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'code', required: false })
  @Permissions('promotions.read')
  findAll(
    @Query(new ZodValidationPipe(promotionQuerySchema)) query: PromotionQueryInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.promotionsService.findAll(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a promotion by id' })
  @Permissions('promotions.read')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.promotionsService.findOne(id, user);
  }

  @Post(':id/status')
  @ApiOperation({ summary: 'Set promotion status' })
  @ApiBody({ type: PromotionStatusDto })
  @Permissions('promotions.update')
  setStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setPromotionStatusSchema)) body: SetPromotionStatusInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.promotionsService.setStatus(id, body, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a promotion' })
  @ApiBody({ type: UpdatePromotionDto })
  @Permissions('promotions.update')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updatePromotionSchema)) body: UpdatePromotionInput,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.promotionsService.update(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a promotion' })
  @Permissions('promotions.delete')
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.promotionsService.remove(id, user);
  }
}

@ApiTags('public-promotions')
@Controller('public')
export class PublicPromotionsController {
  constructor(private readonly promotionsService: PromotionsService) {}

  @Get('promotions')
  @ApiOperation({ summary: 'List current promotions for the public website' })
  @ApiQuery({ name: 'locationId', required: false })
  findPublic(@Query('locationId') locationId?: string) {
    return this.promotionsService.findPublicActive(locationId);
  }

  @Post('promotions/validate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Validate a promotion code server-side' })
  @ApiBody({ type: ValidatePromotionDto })
  validate(@Body(new ZodValidationPipe(validatePromotionSchema)) body: ValidatePromotionInput) {
    return this.promotionsService.validate(body);
  }
}
