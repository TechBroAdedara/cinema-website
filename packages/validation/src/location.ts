import { z } from 'zod';

const timezoneSchema = z.string().min(1).max(64).default('Africa/Lagos');
const currencySchema = z.string().length(3).toUpperCase().default('NGN');

export const createLocationSchema = z.object({
  concessionOrderingEnabled: z.boolean().optional(),
  name: z.string().trim().min(2).max(160),
  branchCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,16}$/, {
    message: 'Use 2–16 letters, digits or hyphens without spaces.',
  }),
  description: z.string().trim().max(2000).optional(),
  streetAddress: z.string().trim().min(2).max(255),
  city: z.string().trim().min(1).max(120),
  state: z.string().trim().min(1).max(120),
  country: z.string().trim().min(2).max(120).default('Nigeria'),
  postalCode: z.string().trim().max(20).optional(),
  phone: z.string().trim().min(7).max(32),
  email: z.string().trim().toLowerCase().email().max(255),
  timezone: timezoneSchema,
  currency: currencySchema,
  operatingHours: z.record(z.string(), z.unknown()).default({}),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export const updateLocationSchema = createLocationSchema.partial();

export const setLocationStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'MAINTENANCE']),
});

export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;
export type SetLocationStatusInput = z.infer<typeof setLocationStatusSchema>;
