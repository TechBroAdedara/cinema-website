import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GenresController } from './genres.controller';
import { MoviesController } from './movies.controller';
import { MoviesService } from './movies.service';
import { GenresService } from './genres.service';
import { PublicMoviesController } from './public-movies.controller';

@Module({
  imports: [AuthModule],
  controllers: [MoviesController, GenresController, PublicMoviesController],
  providers: [MoviesService, GenresService],
  exports: [MoviesService, GenresService],
})
export class MoviesModule {}
