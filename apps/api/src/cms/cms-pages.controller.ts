import type {
  CmsPageQueryInput,
  CreateCmsPageInput,
  SetCmsPageStatusInput,
  UpdateCmsPageInput,
} from '@cinema/shared-types';
import {
  cmsPageQuerySchema,
  createCmsPageSchema,
  setCmsPageStatusSchema,
  updateCmsPageSchema,
} from '@cinema/validation';
import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CmsPageStatusDto, CreateCmsPageDto, UpdateCmsPageDto } from './cms-pages.dto';
import { CmsPagesService } from './cms-pages.service';

@ApiTags('cms-admin')
@ApiBearerAuth()
@Controller('cms/pages')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class CmsPagesController {
  constructor(private readonly cmsPagesService: CmsPagesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a CMS page' })
  @ApiBody({ type: CreateCmsPageDto })
  @Permissions('cms.manage')
  create(@Body(new ZodValidationPipe(createCmsPageSchema)) body: CreateCmsPageInput) {
    return this.cmsPagesService.create(body);
  }

  @Get()
  @ApiOperation({ summary: 'List CMS pages' })
  @ApiQuery({ name: 'status', required: false })
  @Permissions('cms.manage')
  findAll(@Query(new ZodValidationPipe(cmsPageQuerySchema)) query: CmsPageQueryInput) {
    return this.cmsPagesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a CMS page by id' })
  @Permissions('cms.manage')
  findOne(@Param('id') id: string) {
    return this.cmsPagesService.findOne(id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Publish or unpublish a CMS page' })
  @ApiBody({ type: CmsPageStatusDto })
  @Permissions('cms.manage')
  setStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setCmsPageStatusSchema)) body: SetCmsPageStatusInput,
  ) {
    return this.cmsPagesService.setStatus(id, body);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a CMS page' })
  @ApiBody({ type: UpdateCmsPageDto })
  @Permissions('cms.manage')
  update(@Param('id') id: string, @Body(new ZodValidationPipe(updateCmsPageSchema)) body: UpdateCmsPageInput) {
    return this.cmsPagesService.update(id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a CMS page' })
  @Permissions('cms.manage')
  remove(@Param('id') id: string) {
    return this.cmsPagesService.remove(id);
  }
}

@ApiTags('public-cms')
@Controller('public')
export class PublicCmsPagesController {
  constructor(private readonly cmsPagesService: CmsPagesService) {}

  @Get('pages')
  @ApiOperation({ summary: 'List published CMS pages' })
  findAllPublic() {
    return this.cmsPagesService.findPublicPages();
  }

  @Get('pages/:slug')
  @ApiOperation({ summary: 'Get a published CMS page by slug' })
  findOne(@Param('slug') slug: string) {
    return this.cmsPagesService.findPublicBySlug(slug);
  }
}
