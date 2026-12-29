import { z } from 'zod';

const slugSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(220);
const urlSchema = z.string().trim().url().max(1000);

export const movieStatusSchema = z.enum(['DRAFT', 'COMING_SOON', 'NOW_SHOWING', 'ARCHIVED']);

export const createMovieSchema = z.object({
  title: z.string().trim().min(1).max(200),
  slug: slugSchema.optional(),
  synopsis: z.string().trim().min(1),
  posterUrl: urlSchema.nullable().optional(),
  backdropUrl: urlSchema.nullable().optional(),
  trailerUrl: urlSchema.nullable().optional(),
  durationMinutes: z.number().int().positive(),
  director: z.string().trim().max(160).nullable().optional(),
  cast: z.array(z.string().trim().min(1).max(160)).max(30).default([]),
  releaseDate: z.string().date().nullable().optional(),
  ageClassification: z.string().trim().max(20).nullable().optional(),
  language: z.string().trim().min(2).max(32).default('EN'),
  status: movieStatusSchema.default('DRAFT'),
  isFeatured: z.boolean().default(false),
  genreIds: z.array(z.string().uuid()).max(20).default([]),
});

export const updateMovieSchema = createMovieSchema.partial();

export const setMovieStatusSchema = z.object({
  status: movieStatusSchema,
});

export const setMovieFeaturedSchema = z.object({
  isFeatured: z.boolean(),
});

export const movieQuerySchema = z.object({
  status: movieStatusSchema.optional(),
  isFeatured: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
});

export type CreateMovieInput = z.infer<typeof createMovieSchema>;
export type UpdateMovieInput = z.infer<typeof updateMovieSchema>;
export type SetMovieStatusInput = z.infer<typeof setMovieStatusSchema>;
export type SetMovieFeaturedInput = z.infer<typeof setMovieFeaturedSchema>;
export type MovieQueryInput = z.infer<typeof movieQuerySchema>;
