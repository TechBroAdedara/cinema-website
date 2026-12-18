import type {
  CreateMovieInput,
  MovieQueryInput,
  SetMovieFeaturedInput,
  SetMovieStatusInput,
  UpdateMovieInput,
} from '@cinema/shared-types';
import {
  createMovieSchema,
  movieQuerySchema,
  setMovieFeaturedSchema,
  setMovieStatusSchema,
  updateMovieSchema,
} from '@cinema/validation';
import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CreateMovieDto, MovieFeaturedDto, MovieStatusDto, UpdateMovieDto } from './movies.dto';
import { MoviesService } from './movies.service';

@ApiTags('movies-admin')
@ApiBearerAuth()
@Controller('movies')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class MoviesController {
  constructor(private readonly moviesService: MoviesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a movie' })
  @ApiBody({ type: CreateMovieDto })
  @Permissions('movies.create')
  create(@Body(new ZodValidationPipe(createMovieSchema)) body: CreateMovieInput) {
    return this.moviesService.create(body);
  }

  @Get()
  @ApiOperation({ summary: 'List movies for administration' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'isFeatured', required: false })
  @Permissions('movies.read')
  findAll(@Query(new ZodValidationPipe(movieQuerySchema)) query: MovieQueryInput) {
    return this.moviesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a movie by id' })
  @Permissions('movies.read')
  findOne(@Param('id') id: string) {
    return this.moviesService.findOne(id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Set editorial movie status' })
  @ApiBody({ type: MovieStatusDto })
  @Permissions('movies.update')
  setStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setMovieStatusSchema)) body: SetMovieStatusInput,
  ) {
    return this.moviesService.setStatus(id, body);
  }

  @Patch(':id/featured')
  @ApiOperation({ summary: 'Set the featured flag for a movie' })
  @ApiBody({ type: MovieFeaturedDto })
  @Permissions('movies.update')
  setFeatured(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setMovieFeaturedSchema)) body: SetMovieFeaturedInput,
  ) {
    return this.moviesService.setFeatured(id, body);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a movie' })
  @ApiBody({ type: UpdateMovieDto })
  @Permissions('movies.update')
  update(@Param('id') id: string, @Body(new ZodValidationPipe(updateMovieSchema)) body: UpdateMovieInput) {
    return this.moviesService.update(id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a movie' })
  @Permissions('movies.delete')
  remove(@Param('id') id: string) {
    return this.moviesService.remove(id);
  }
}
