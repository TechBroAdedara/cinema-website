import { z } from 'zod';

const urlSchema = z.string().trim().url().max(1000);
const dateTimeSchema = z.string().datetime({ offset: true });

function validateWindow(input: { startsAt?: string | null; endsAt?: string | null }) {
  if (input.startsAt && input.endsAt && new Date(input.endsAt) <= new Date(input.startsAt)) {
    return false;
  }
  return true;
}

export const createBannerSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    desktopImageUrl: urlSchema,
    mobileImageUrl: urlSchema.optional(),
    linkUrl: urlSchema.optional(),
    locationId: z.string().uuid().nullable().optional(),
    startsAt: dateTimeSchema.nullable().optional(),
    endsAt: dateTimeSchema.nullable().optional(),
    isActive: z.boolean().default(false),
    sortOrder: z.number().int().min(0).max(1000).default(0),
  })
  .refine(validateWindow, {
    path: ['endsAt'],
    message: 'endsAt must be after startsAt',
  });

export const updateBannerSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    desktopImageUrl: urlSchema.optional(),
    mobileImageUrl: urlSchema.nullable().optional(),
    linkUrl: urlSchema.nullable().optional(),
    locationId: z.string().uuid().nullable().optional(),
    startsAt: dateTimeSchema.nullable().optional(),
    endsAt: dateTimeSchema.nullable().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
  })
  .refine(validateWindow, {
    path: ['endsAt'],
    message: 'endsAt must be after startsAt',
  });

export const bannerQuerySchema = z.object({
  locationId: z.string().uuid().optional(),
});

export type CreateBannerInput = z.infer<typeof createBannerSchema>;
export type UpdateBannerInput = z.infer<typeof updateBannerSchema>;
export type BannerQueryInput = z.infer<typeof bannerQuerySchema>;
