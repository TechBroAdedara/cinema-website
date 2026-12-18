import { z } from 'zod';

const slugSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(220);
const blockSchema = z.record(z.string(), z.unknown());

export const cmsPageStatusSchema = z.enum(['DRAFT', 'PUBLISHED']);

export const createCmsPageSchema = z.object({
  slug: slugSchema,
  title: z.string().trim().min(1).max(200),
  body: z.array(blockSchema).max(500).default([]),
  status: cmsPageStatusSchema.default('DRAFT'),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(300).optional(),
});

export const updateCmsPageSchema = createCmsPageSchema.partial();

export const setCmsPageStatusSchema = z.object({
  status: cmsPageStatusSchema,
});

export const cmsPageQuerySchema = z.object({
  status: cmsPageStatusSchema.optional(),
});

export type CreateCmsPageInput = z.infer<typeof createCmsPageSchema>;
export type UpdateCmsPageInput = z.infer<typeof updateCmsPageSchema>;
export type SetCmsPageStatusInput = z.infer<typeof setCmsPageStatusSchema>;
export type CmsPageQueryInput = z.infer<typeof cmsPageQuerySchema>;
