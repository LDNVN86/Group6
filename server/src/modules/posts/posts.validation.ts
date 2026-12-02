import { z } from 'zod';

export const listPostsQuerySchema = z.object({
  type: z.enum(['BLOG', 'VIDEO']).optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const postIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type ListPostsQuery = z.infer<typeof listPostsQuerySchema>;
