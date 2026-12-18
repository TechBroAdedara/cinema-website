import { z } from 'zod';

const screenTypeSchema = z.enum(['STANDARD', 'IMAX', 'VIP', 'RECLINER', 'PRIVATE']).default('STANDARD');
const screenStatusSchema = z.enum(['ACTIVE', 'INACTIVE', 'MAINTENANCE']).default('ACTIVE');

export const createScreenSchema = z.object({
  name: z.string().trim().min(1).max(120),
  number: z.number().int().positive(),
  type: screenTypeSchema,
  description: z.string().trim().max(1000).optional(),
  capacity: z.number().int().positive(),
  status: screenStatusSchema,
});

export const updateScreenSchema = createScreenSchema.partial();

export const setScreenStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'MAINTENANCE']),
});

export type CreateScreenInput = z.infer<typeof createScreenSchema>;
export type UpdateScreenInput = z.infer<typeof updateScreenSchema>;
export type SetScreenStatusInput = z.infer<typeof setScreenStatusSchema>;
