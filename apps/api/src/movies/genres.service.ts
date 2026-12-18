import { Prisma } from '@cinema/database';
import type { CreateGenreInput, UpdateGenreInput } from '@cinema/shared-types';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { slugify } from '../common/slug.util';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class GenresService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateGenreInput) {
    const slug = await this.resolveSlug(input.slug ?? input.name);
    try {
      return await this.prisma.genre.create({
        data: {
          name: input.name,
          slug,
          description: input.description,
        },
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async findAll() {
    return this.prisma.genre.findMany({ orderBy: { name: 'asc' } });
  }

  async findOne(id: string) {
    const genre = await this.prisma.genre.findUnique({ where: { id } });
    if (!genre) {
      throw new NotFoundException({ code: 'GENRE_NOT_FOUND', message: 'Genre not found' });
    }
    return genre;
  }

  async update(id: string, input: UpdateGenreInput) {
    await this.findOne(id);
    const slug = input.slug || (input.name ? await this.resolveSlug(input.name, id) : undefined);
    try {
      return await this.prisma.genre.update({
        where: { id },
        data: { ...input, ...(slug ? { slug } : {}) },
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.genre.delete({ where: { id } });
    return { id, deleted: true };
  }

  private async resolveSlug(desired: string, excludeId?: string): Promise<string> {
    const base = slugify(desired) || 'genre';
    let candidate = base;
    let suffix = 2;
    while (
      await this.prisma.genre.findFirst({
        where: { slug: candidate, ...(excludeId ? { id: { not: excludeId } } : {}) },
        select: { id: true },
      })
    ) {
      const suffixText = `-${suffix++}`;
      candidate = `${base.slice(0, 100 - suffixText.length)}${suffixText}`;
    }
    return candidate;
  }

  private throwConflict(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException({ code: 'GENRE_CONFLICT', message: 'Genre name or slug is already in use' });
    }
    throw error;
  }
}
