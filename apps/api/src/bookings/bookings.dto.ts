import { z } from 'zod';

export const createHoldSchema = z.object({
  screeningSeatIds: z.array(z.string().uuid()).min(1).max(10),
}).strict();

export const createBookingSchema = z.object({
  holdId: z.string().uuid(),
  guestToken: z.string().min(32).max(128).optional(),
  email: z.string().email().max(255),
  firstName: z.string().trim().min(1).max(120),
  lastName: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(32).optional(),
  promotionCode: z.string().trim().min(1).max(32).optional(),
}).strict();

export type CreateHoldInput = z.infer<typeof createHoldSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
