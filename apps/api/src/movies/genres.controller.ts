import type { CreateGenreInput, UpdateGenreInput } from '@cinema/shared-types';
import { createGenreSchema, updateGenreSchema } from '@cinema/validation';
import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CreateGenreDto, UpdateGenreDto } from './movies.dto';
import { GenresService } from './genres.service';

@ApiTags('genres-admin')
@ApiBearerAuth()
@Controller('genres')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class GenresController {
  constructor(private readonly genresService: GenresService) {}

  @Post()
  @ApiOperation({ summary: 'Create a genre' })
  @ApiBody({ type: CreateGenreDto })
  @Permissions('genres.manage')
  create(@Body(new ZodValidationPipe(createGenreSchema)) body: CreateGenreInput) {
    return this.genresService.create(body);
  }

  @Get()
  @ApiOperation({ summary: 'List genres' })
  @Permissions('genres.manage')
  findAll() {
    return this.genresService.findAll();
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a genre' })
  @ApiBody({ type: UpdateGenreDto })
  @Permissions('genres.manage')
  update(@Param('id') id: string, @Body(new ZodValidationPipe(updateGenreSchema)) body: UpdateGenreInput) {
    return this.genresService.update(id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a genre' })
  @Permissions('genres.manage')
  remove(@Param('id') id: string) {
    return this.genresService.remove(id);
  }
}
