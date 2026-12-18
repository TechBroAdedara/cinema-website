import { z } from 'zod';

export const seatDefinitionSchema = z.object({
  rowLabel: z.string().trim().toUpperCase().regex(/^[A-Z]{1,2}$/),
  seatNumber: z.string().trim().regex(/^\d{1,2}$/),
  category: z.enum(['STANDARD', 'VIP', 'PREMIUM', 'COUPLE']).default('STANDARD'),
  status: z.enum(['ACTIVE', 'UNAVAILABLE', 'BLOCKED']).default('ACTIVE'),
  isWheelchair: z.boolean().default(false),
  isBlocked: z.boolean().default(false),
  positionX: z.number().int().nonnegative().optional(),
  positionY: z.number().int().nonnegative().optional(),
});

export const createLayoutSchema = z.object({
  seats: z.array(seatDefinitionSchema).min(1).max(500),
  activate: z.boolean().default(false),
});

export const updateSeatStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'UNAVAILABLE', 'BLOCKED']),
  isBlocked: z.boolean().optional(),
});

export const seatQuerySchema = z.object({
  layoutId: z.string().uuid().optional(),
});

export type SeatDefinitionInput = z.infer<typeof seatDefinitionSchema>;
export type CreateLayoutInput = z.infer<typeof createLayoutSchema>;
export type UpdateSeatStatusInput = z.infer<typeof updateSeatStatusSchema>;
export type SeatQueryInput = z.infer<typeof seatQuerySchema>;
