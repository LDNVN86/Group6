import { z } from 'zod';

export const listPostsQuerySchema = z.object({
  type: z.enum(['BLOG', 'VIDEO']).optional(),
  search: z.string().trim().optional(),
  authorId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const postIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const createBlogSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  content: z.string().trim().min(1, 'Content is required'),
  attached_video_id: z.coerce.number().int().positive().nullable().optional(),
});

export const createVideoSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  video_url: z.string().trim().url('Valid video URL is required').max(500),
  thumbnail_url: z.string().trim().url().max(500).nullable().optional(),
  duration: z.coerce.number().int().min(0).optional().default(0),
  transcript: z.string().trim().nullable().optional(),
});
