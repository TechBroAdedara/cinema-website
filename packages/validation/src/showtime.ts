import { z } from 'zod';

const uuidSchema = z.string().uuid();
const dateTimeSchema = z.string().datetime({ offset: true });

export const showtimeStatusSchema = z.enum(['SCHEDULED', 'ONGOING', 'COMPLETED', 'CANCELLED']);
export const seatCategorySchema = z.enum(['STANDARD', 'VIP', 'PREMIUM', 'COUPLE']);

export const showtimePriceSchema = z.object({
  seatCategory: seatCategorySchema,
  amountMinor: z.number().int().nonnegative(),
  currency: z.string().trim().toUpperCase().length(3).optional(),
  isOverride: z.boolean().default(true),
});

export const createShowtimeSchema = z.object({
  movieId: uuidSchema,
  locationId: uuidSchema,
  screenId: uuidSchema,
  layoutVersionId: uuidSchema.optional(),
  startsAt: dateTimeSchema,
  bufferBeforeMinutes: z.number().int().min(0).max(240).optional(),
  bufferAfterMinutes: z.number().int().min(0).max(240).optional(),
  prices: z.array(showtimePriceSchema).max(4).default([]),
});

export const updateShowtimeSchema = z.object({
  movieId: uuidSchema.optional(),
  screenId: uuidSchema.optional(),
  layoutVersionId: uuidSchema.optional(),
  startsAt: dateTimeSchema.optional(),
  bufferBeforeMinutes: z.number().int().min(0).max(240).optional(),
  bufferAfterMinutes: z.number().int().min(0).max(240).optional(),
  prices: z.array(showtimePriceSchema).max(4).optional(),
});

export const showtimeQuerySchema = z.object({
  locationId: uuidSchema.optional(),
  movieId: uuidSchema.optional(),
  status: showtimeStatusSchema.optional(),
  from: dateTimeSchema.optional(),
  to: dateTimeSchema.optional(),
});

export const publicShowtimeQuerySchema = z.object({
  locationId: uuidSchema.optional(),
  movieId: uuidSchema.optional(),
  from: dateTimeSchema.optional(),
  to: dateTimeSchema.optional(),
});

export const setShowtimeStatusSchema = z.object({
  status: z.enum(['SCHEDULED', 'ONGOING', 'COMPLETED']),
});

export const cancelShowtimeSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

export const setShowtimePricesSchema = z
  .object({
    prices: z.array(showtimePriceSchema).min(1).max(4),
  })
  .refine((input) => new Set(input.prices.map((price) => price.seatCategory)).size === input.prices.length, {
    path: ['prices'],
    message: 'Duplicate seat categories are not allowed',
  });

export type ShowtimePriceInput = z.infer<typeof showtimePriceSchema>;
export type CreateShowtimeInput = z.infer<typeof createShowtimeSchema>;
export type UpdateShowtimeInput = z.infer<typeof updateShowtimeSchema>;
export type ShowtimeQueryInput = z.infer<typeof showtimeQuerySchema>;
export type PublicShowtimeQueryInput = z.infer<typeof publicShowtimeQuerySchema>;
export type SetShowtimeStatusInput = z.infer<typeof setShowtimeStatusSchema>;
export type CancelShowtimeInput = z.infer<typeof cancelShowtimeSchema>;
export type SetShowtimePricesInput = z.infer<typeof setShowtimePricesSchema>;
