import { z } from 'zod';

const uuidSchema = z.string().uuid();

export const assignUserLocationSchema = z.object({
  userId: uuidSchema,
  locationId: uuidSchema,
  primaryRoleId: uuidSchema,
});

export const grantRoleSchema = z.object({
  userId: uuidSchema,
  roleId: uuidSchema,
  locationId: uuidSchema.nullable().optional(),
});

export const permissionOverrideSchema = z.object({
  userId: uuidSchema,
  permissionId: uuidSchema,
  locationId: uuidSchema.nullable().optional(),
  effect: z.enum(['GRANT', 'DENY']),
  reason: z.string().trim().max(500).optional(),
});

export const userQuerySchema = z.object({
  locationId: uuidSchema.optional(),
});

export type AssignUserLocationInput = z.infer<typeof assignUserLocationSchema>;
export type GrantRoleInput = z.infer<typeof grantRoleSchema>;
export type PermissionOverrideInput = z.infer<typeof permissionOverrideSchema>;
export type UserQueryInput = z.infer<typeof userQuerySchema>;
