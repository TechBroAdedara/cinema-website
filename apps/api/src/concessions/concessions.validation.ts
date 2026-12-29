import { z } from 'zod';

export const concessionFields = z.object({
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).nullable().optional(),
  imageUrl: z.string().url().max(2048).nullable().optional(),
  category: z.enum(['POPCORN', 'DRINK', 'SNACK', 'COMBO', 'OTHER']),
  amountMinor: z.number().int().positive().max(2_147_483_647),
  isAvailable: z.boolean().default(false),
  stockLimit: z.number().int().min(0).max(2_147_483_647).nullable().optional(),
}).strict();

export const createConcessionSchema = concessionFields.extend({
  locationId: z.string().uuid(),
});
export const updateConcessionSchema = concessionFields.partial();
export const syncConcessionsSchema = z.object({
  locationId: z.string().uuid(),
  targetLocationIds: z.array(z.string().uuid()).min(1, 'Choose at least one target location').max(50),
  itemIds: z.array(z.string().uuid()).min(1, 'Choose at least one item to sync').max(1000).optional(),
  mode: z.enum(['upsert', 'create-only']).default('upsert'),
}).strict();

export type CreateConcessionInput = z.infer<typeof concessionFields>;
export type UpdateConcessionInput = z.infer<typeof updateConcessionSchema>;
export type SyncConcessionsInput = z.infer<typeof syncConcessionsSchema>;
