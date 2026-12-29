import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMovieDto {
  @ApiProperty({ example: 'Summer Blockbuster' })
  title!: string;

  @ApiPropertyOptional({ example: 'summer-blockbuster' })
  slug?: string;

  @ApiProperty({ example: 'A summer adventure.' })
  synopsis!: string;

  @ApiPropertyOptional({ example: 'https://res.cloudinary.com/demo/image/upload/poster.jpg' })
  posterUrl?: string;

  @ApiPropertyOptional({ example: 'https://res.cloudinary.com/demo/image/upload/backdrop.jpg' })
  backdropUrl?: string;

  @ApiPropertyOptional({ example: 'https://youtu.be/example' })
  trailerUrl?: string;

  @ApiProperty({ example: 118 })
  durationMinutes!: number;

  @ApiPropertyOptional({ example: 'Ada Director' })
  director?: string;

  @ApiPropertyOptional({ type: [String] })
  cast?: string[];

  @ApiPropertyOptional({ example: '2026-07-01' })
  releaseDate?: string;

  @ApiPropertyOptional({ example: 'PG-13' })
  ageClassification?: string;

  @ApiPropertyOptional({ example: 'EN' })
  language?: string;

  @ApiPropertyOptional({ enum: ['DRAFT', 'COMING_SOON', 'NOW_SHOWING', 'ARCHIVED'] })
  status?: string;

  @ApiPropertyOptional({ example: false })
  isFeatured?: boolean;

  @ApiPropertyOptional({ type: [String] })
  genreIds?: string[];
}

export class UpdateMovieDto {
  @ApiPropertyOptional({ example: 'Summer Blockbuster: Reloaded' })
  title?: string;

  @ApiPropertyOptional({ example: 'summer-blockbuster' })
  slug?: string;

  @ApiPropertyOptional({ example: 'A summer adventure.' })
  synopsis?: string;

  @ApiPropertyOptional({ example: 'https://res.cloudinary.com/demo/image/upload/poster.jpg', nullable: true })
  posterUrl?: string | null;

  @ApiPropertyOptional({ example: 'https://res.cloudinary.com/demo/image/upload/backdrop.jpg', nullable: true })
  backdropUrl?: string | null;

  @ApiPropertyOptional({ example: 'https://youtu.be/example', nullable: true })
  trailerUrl?: string | null;

  @ApiPropertyOptional({ example: 118 })
  durationMinutes?: number;

  @ApiPropertyOptional({ example: 'Ada Director', nullable: true })
  director?: string | null;

  @ApiPropertyOptional({ type: [String] })
  cast?: string[];

  @ApiPropertyOptional({ example: '2026-07-01', nullable: true })
  releaseDate?: string | null;

  @ApiPropertyOptional({ example: 'PG-13', nullable: true })
  ageClassification?: string | null;

  @ApiPropertyOptional({ example: 'EN' })
  language?: string;

  @ApiPropertyOptional({ enum: ['DRAFT', 'COMING_SOON', 'NOW_SHOWING', 'ARCHIVED'] })
  status?: string;

  @ApiPropertyOptional({ example: false })
  isFeatured?: boolean;

  @ApiPropertyOptional({ type: [String] })
  genreIds?: string[];
}

export class MovieStatusDto {
  @ApiProperty({ enum: ['DRAFT', 'COMING_SOON', 'NOW_SHOWING', 'ARCHIVED'] })
  status!: 'DRAFT' | 'COMING_SOON' | 'NOW_SHOWING' | 'ARCHIVED';
}

export class MovieFeaturedDto {
  @ApiProperty({ example: true })
  isFeatured!: boolean;
}

export class CreateGenreDto {
  @ApiProperty({ example: 'Action' })
  name!: string;

  @ApiPropertyOptional({ example: 'action' })
  slug?: string;

  @ApiPropertyOptional({ example: 'High-energy films' })
  description?: string;
}

export class UpdateGenreDto {
  @ApiPropertyOptional({ example: 'Action' })
  name?: string;

  @ApiPropertyOptional({ example: 'action' })
  slug?: string;

  @ApiPropertyOptional({ example: 'High-energy films' })
  description?: string;
}
