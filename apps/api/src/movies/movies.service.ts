import { Prisma } from '@cinema/database';
import type {
  CreateMovieInput,
  MovieQueryInput,
  SetMovieFeaturedInput,
  SetMovieStatusInput,
  UpdateMovieInput,
} from '@cinema/shared-types';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { slugify } from '../common/slug.util';
import { PrismaService } from '../database/prisma.service';

const movieInclude = {
  genres: {
    include: { genre: true },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.MovieInclude;

const publicStatuses = ['COMING_SOON', 'NOW_SHOWING'] as const;

@Injectable()
export class MoviesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateMovieInput) {
    await this.validateGenres(input.genreIds);
    const slug = await this.resolveSlug(input.slug ?? input.title);
    try {
      return await this.prisma.movie.create({
        data: {
          title: input.title,
          slug,
          synopsis: input.synopsis,
          posterUrl: input.posterUrl,
          backdropUrl: input.backdropUrl,
          trailerUrl: input.trailerUrl,
          durationMinutes: input.durationMinutes,
          director: input.director,
          cast: input.cast as Prisma.InputJsonValue,
          releaseDate: input.releaseDate ? new Date(input.releaseDate) : null,
          ageClassification: input.ageClassification,
          language: input.language,
          status: input.status,
          isFeatured: input.isFeatured,
          genres: {
            create: input.genreIds.map((genreId) => ({ genreId })),
          },
        },
        include: movieInclude,
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async findAll(query: MovieQueryInput = {}) {
    return this.prisma.movie.findMany({
      where: {
        deletedAt: null,
        ...(query.status ? { status: query.status } : {}),
        ...(query.isFeatured === undefined ? {} : { isFeatured: query.isFeatured }),
      },
      include: movieInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const movie = await this.prisma.movie.findFirst({
      where: { id, deletedAt: null },
      include: movieInclude,
    });
    if (!movie) {
      throw new NotFoundException({ code: 'MOVIE_NOT_FOUND', message: 'Movie not found' });
    }
    return movie;
  }

  async findPublicAll() {
    return this.prisma.movie.findMany({
      where: { deletedAt: null, status: { in: [...publicStatuses] } },
      include: movieInclude,
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findPublicBySlug(slug: string) {
    const movie = await this.prisma.movie.findFirst({
      where: { slug, deletedAt: null, status: { in: [...publicStatuses] } },
      include: movieInclude,
    });
    if (!movie) {
      throw new NotFoundException({ code: 'MOVIE_NOT_FOUND', message: 'Movie not found' });
    }
    return movie;
  }

  async update(id: string, input: UpdateMovieInput) {
    await this.findOne(id);
    if (input.genreIds) {
      await this.validateGenres(input.genreIds);
    }

    const { genreIds, releaseDate, ...rest } = input;
    const slug = input.slug || (input.title ? await this.resolveSlug(input.title, id) : undefined);
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (genreIds) {
          await tx.movieGenre.deleteMany({ where: { movieId: id } });
          await tx.movieGenre.createMany({
            data: genreIds.map((genreId) => ({ movieId: id, genreId })),
            skipDuplicates: true,
          });
        }
        return tx.movie.update({
          where: { id },
          data: {
            ...rest,
            ...(slug ? { slug } : {}),
            ...(releaseDate === undefined
              ? {}
              : { releaseDate: releaseDate ? new Date(releaseDate) : null }),
          },
          include: movieInclude,
        });
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async findFeatured() {
    return this.prisma.movie.findMany({
      where: { deletedAt: null, status: { in: [...publicStatuses] }, isFeatured: true },
      include: movieInclude,
      orderBy: [{ createdAt: 'desc' }],
    });
  }
  
  async setStatus(id: string, input: SetMovieStatusInput) {
    await this.findOne(id);
    return this.prisma.movie.update({
      where: { id },
      data: { status: input.status },
      include: movieInclude,
    });
  }

  async setFeatured(id: string, input: SetMovieFeaturedInput) {
    await this.findOne(id);
    return this.prisma.movie.update({
      where: { id },
      data: { isFeatured: input.isFeatured },
      include: movieInclude,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.movie.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  private async validateGenres(ids: string[]): Promise<void> {
    if (!ids.length) {
      return;
    }
    const count = await this.prisma.genre.count({ where: { id: { in: ids } } });
    if (count !== new Set(ids).size) {
      throw new BadRequestException({ code: 'GENRE_NOT_FOUND', message: 'One or more genres do not exist' });
    }
  }

  private async resolveSlug(desired: string, excludeId?: string): Promise<string> {
    const base = slugify(desired) || 'movie';
    let candidate = base;
    let suffix = 2;
    while (
      await this.prisma.movie.findFirst({
        where: {
          slug: candidate,
          ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { id: true },
      })
    ) {
      const suffixText = `-${suffix++}`;
      candidate = `${base.slice(0, 220 - suffixText.length)}${suffixText}`;
    }
    return candidate;
  }

  private throwConflict(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException({ code: 'MOVIE_SLUG_IN_USE', message: 'Movie slug is already in use' });
    }
    throw error;
  }
}
