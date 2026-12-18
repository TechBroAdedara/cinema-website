import { z } from 'zod';

const uuidSchema = z.string().uuid();
const dateTimeSchema = z.string().datetime({ offset: true });

export const promotionTypeSchema = z.enum(['PERCENTAGE', 'FIXED']);
export const promotionStatusSchema = z.enum(['DRAFT', 'ACTIVE', 'INACTIVE', 'EXPIRED', 'ARCHIVED']);
export const customerEligibilitySchema = z.enum(['ALL', 'REGISTERED', 'GUEST']);

function validateWindow(input: { startsAt?: string; endsAt?: string }) {
  if (!input.startsAt || !input.endsAt) {
    return true;
  }
  return new Date(input.endsAt) > new Date(input.startsAt);
}

const windowRefine = {
  path: ['endsAt'],
  message: 'endsAt must be after startsAt',
};

export const createPromotionSchema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,32}$/).optional(),
    name: z.string().trim().min(1).max(160),
    type: promotionTypeSchema,
    value: z.number().int().positive(),
    currency: z.string().trim().toUpperCase().length(3).default('NGN'),
    startsAt: dateTimeSchema,
    endsAt: dateTimeSchema,
    usageLimit: z.number().int().positive().nullable().optional(),
    minimumAmountMinor: z.number().int().nonnegative().default(0),
    customerEligibility: customerEligibilitySchema.default('ALL'),
    stackable: z.boolean().default(false),
    priority: z.number().int().min(-100).max(100).default(0),
    status: promotionStatusSchema.default('DRAFT'),
    locationIds: z.array(uuidSchema).max(100).default([]),
    movieIds: z.array(uuidSchema).max(200).default([]),
    showtimeIds: z.array(uuidSchema).max(500).default([]),
  })
  .refine(validateWindow, windowRefine);

export const updatePromotionSchema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,32}$/).nullable().optional(),
    name: z.string().trim().min(1).max(160).optional(),
    type: promotionTypeSchema.optional(),
    value: z.number().int().positive().optional(),
    currency: z.string().trim().toUpperCase().length(3).optional(),
    startsAt: dateTimeSchema.optional(),
    endsAt: dateTimeSchema.optional(),
    usageLimit: z.number().int().positive().nullable().optional(),
    minimumAmountMinor: z.number().int().nonnegative().optional(),
    customerEligibility: customerEligibilitySchema.optional(),
    stackable: z.boolean().optional(),
    priority: z.number().int().min(-100).max(100).optional(),
    status: promotionStatusSchema.optional(),
    locationIds: z.array(uuidSchema).max(100).optional(),
    movieIds: z.array(uuidSchema).max(200).optional(),
    showtimeIds: z.array(uuidSchema).max(500).optional(),
  })
  .refine(
    (input) => !input.startsAt || !input.endsAt || validateWindow({ startsAt: input.startsAt, endsAt: input.endsAt }),
    windowRefine,
  );

export const setPromotionStatusSchema = z.object({
  status: promotionStatusSchema,
});

export const promotionQuerySchema = z.object({
  status: promotionStatusSchema.optional(),
  code: z.string().trim().toUpperCase().max(32).optional(),
});

export const validatePromotionSchema = z.object({
  code: z.string().trim().toUpperCase().min(2).max(32),
  amountMinor: z.number().int().nonnegative(),
  currency: z.string().trim().toUpperCase().length(3).default('NGN'),
  locationId: uuidSchema.optional(),
  movieId: uuidSchema.optional(),
  showtimeId: uuidSchema.optional(),
  customerType: customerEligibilitySchema.default('GUEST'),
});

export type CreatePromotionInput = z.infer<typeof createPromotionSchema>;
export type UpdatePromotionInput = z.infer<typeof updatePromotionSchema>;
export type SetPromotionStatusInput = z.infer<typeof setPromotionStatusSchema>;
export type PromotionQueryInput = z.infer<typeof promotionQuerySchema>;
export type ValidatePromotionInput = z.infer<typeof validatePromotionSchema>;
