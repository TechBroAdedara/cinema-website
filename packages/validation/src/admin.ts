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

export const dashboardQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  locationId: uuidSchema.optional(),
});

export const adminBookingQuerySchema = z.object({
  q: z.string().trim().min(1).max(120).optional(),
  status: z.enum(['PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED', 'FAILED']).optional(),
  locationId: uuidSchema.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const reportQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  locationId: uuidSchema.optional(),
});

export const auditQuerySchema = z.object({
  locationId: uuidSchema.optional(),
  action: z.string().trim().min(1).max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateSettingSchema = z.object({
  key: z.string().trim().min(1).max(120),
  value: z.unknown(),
});

export type AssignUserLocationInput = z.infer<typeof assignUserLocationSchema>;
export type GrantRoleInput = z.infer<typeof grantRoleSchema>;
export type PermissionOverrideInput = z.infer<typeof permissionOverrideSchema>;
export type UserQueryInput = z.infer<typeof userQuerySchema>;
export type DashboardQueryInput = z.infer<typeof dashboardQuerySchema>;
export type AdminBookingQueryInput = z.infer<typeof adminBookingQuerySchema>;
export type ReportQueryInput = z.infer<typeof reportQuerySchema>;
export type AuditQueryInput = z.infer<typeof auditQuerySchema>;
export type UpdateSettingInput = z.infer<typeof updateSettingSchema>;
