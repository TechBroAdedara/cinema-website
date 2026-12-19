import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { GenresService } from './genres.service';
import { MoviesService } from './movies.service';

@ApiTags('public-catalogue')
@Controller('public')
export class PublicMoviesController {
  constructor(
    private readonly moviesService: MoviesService,
    private readonly genresService: GenresService,
  ) {}

  @Get('movies')
  @ApiOperation({ summary: 'List published movies' })
  findMovies() {
    return this.moviesService.findPublicAll();
  }

  @Get('movies/:slug')
  @ApiOperation({ summary: 'Get a published movie by slug' })
  findMovie(@Param('slug') slug: string) {
    return this.moviesService.findPublicBySlug(slug);
  }

  @Get('genres')
  @ApiOperation({ summary: 'List movie genres' })
  findGenres() {
    return this.genresService.findAll();
  }

  @Get('movies/featured')
  @ApiOperation({ summary: 'List featured movies' })
  findFeaturedMovies() {
    return this.moviesService.findFeatured();
  }
}
