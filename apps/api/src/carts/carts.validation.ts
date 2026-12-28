import { z } from 'zod';

export const createCartSchema = z.object({
  showtimeId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10),
}).strict();

export const updateCartSchema = z.object({
  version: z.number().int().positive(),
  quantity: z.number().int().min(1).max(10).optional(),
  items: z.array(z.object({
    itemId: z.string().uuid(),
    quantity: z.number().int().min(1).max(20),
  }).strict()).max(30).refine(
    (items) => new Set(items.map((item) => item.itemId)).size === items.length,
    'Duplicate concession items are not allowed',
  ).optional(),
  promotionCode: z.string().trim().min(1).max(32).nullable().optional(),
}).strict();

export type CreateCartInput = z.infer<typeof createCartSchema>;
export type UpdateCartInput = z.infer<typeof updateCartSchema>;

export const checkoutCartSchema = z.object({
  version: z.number().int().positive(),
  quoteKey: z.string().length(64),
  email: z.string().email().max(255),
  firstName: z.string().trim().min(1).max(120),
  lastName: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(32).optional(),
}).strict();
export type CheckoutCartInput = z.infer<typeof checkoutCartSchema>;
