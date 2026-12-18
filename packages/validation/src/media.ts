import { z } from 'zod';

export const mediaFolderSchema = z.enum(['movies', 'banners', 'pages', 'general']);
export const mediaResourceTypeSchema = z.enum(['image', 'video']).default('image');

export const signMediaUploadSchema = z.object({
  folder: mediaFolderSchema.default('general'),
  resourceType: mediaResourceTypeSchema,
  publicId: z.string().trim().regex(/^[A-Za-z0-9_\-./]{1,128}$/).optional(),
});

export type SignMediaUploadInput = z.infer<typeof signMediaUploadSchema>;
