import { z } from 'zod';

export const listPostsQuerySchema = z
  .object({
    type: z.enum(['BLOG', 'VIDEO']).optional(),
    categoryId: z.coerce.number().int().positive().optional(),
    authorId: z.coerce.number().int().positive().optional(),
    search: z.string().trim().optional(),
    sort: z.enum(['latest', 'popular']).default('latest'),
    minDuration: z.coerce.number().int().min(0).optional(),
    maxDuration: z.coerce.number().int().min(0).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .refine(
    (data) =>
      data.minDuration === undefined ||
      data.maxDuration === undefined ||
      data.minDuration <= data.maxDuration,
    { message: 'minDuration must be less than or equal to maxDuration' },
  );

export const listMyPostsQuerySchema = z.object({
  type: z.enum(['BLOG', 'VIDEO']).optional(),
  status: z.enum(['PUBLISHED', 'PENDING', 'HIDDEN', 'REJECTED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const postIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const postAttachmentParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  attachmentId: z.coerce.number().int().positive(),
});

export const relatedPostsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(6),
});

export const trendingPostsQuerySchema = z.object({
  type: z.enum(['BLOG', 'VIDEO']).optional(),
  days: z.coerce.number().int().min(1).max(365).default(30),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

export const attachmentInputSchema = z.object({
  file_url: z.string().trim().url().max(500),
  file_type: z.enum(['IMAGE', 'VIDEO', 'DOCUMENT']).default('IMAGE'),
  file_name: z.string().trim().max(255).optional(),
});

export const addAttachmentSchema = attachmentInputSchema;

export const createPostSchema = z.discriminatedUnion('post_type', [
  z.object({
    post_type: z.literal('BLOG'),
    title: z.string().trim().min(1, 'Title is required').max(255),
    content: z.string().trim().min(1, 'Content is required'),
    attached_video_id: z.coerce.number().int().positive().nullable().optional(),
    categoryIds: z.array(z.coerce.number().int().positive()).optional(),
    attachments: z.array(attachmentInputSchema).optional(),
  }),
  z.object({
    post_type: z.literal('VIDEO'),
    title: z.string().trim().min(1, 'Title is required').max(255),
    video_url: z.string().trim().url().max(500),
    thumbnail_url: z.string().trim().url().max(500).nullable().optional(),
    duration: z.coerce.number().int().min(0).optional(),
    transcript: z.string().trim().optional(),
    categoryIds: z.array(z.coerce.number().int().positive()).optional(),
    attachments: z.array(attachmentInputSchema).optional(),
  }),
]);

export const updatePostSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    content: z.string().trim().min(1).optional(),
    attached_video_id: z.coerce.number().int().positive().nullable().optional(),
    video_url: z.string().trim().url().max(500).optional(),
    thumbnail_url: z.string().trim().url().max(500).nullable().optional(),
    duration: z.coerce.number().int().min(0).optional(),
    transcript: z.string().trim().nullable().optional(),
    categoryIds: z.array(z.coerce.number().int().positive()).optional(),
    attachments: z.array(attachmentInputSchema).optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one field must be provided for update',
  });
