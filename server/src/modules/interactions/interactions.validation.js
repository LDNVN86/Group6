import { z } from 'zod';

export const postIdParamSchema = z.object({
  postId: z.coerce.number().int().positive(),
});

export const commentIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const reportIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const listCommentsQuerySchema = z.object({
  sort: z.enum(['newest', 'oldest']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const listMyCommentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const listMyVotesQuerySchema = z.object({
  vote_type: z.enum(['UPVOTE', 'DOWNVOTE']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const listMyReportsQuerySchema = z.object({
  status: z.enum(['PENDING', 'REVIEWING', 'RESOLVED', 'DISMISSED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createCommentSchema = z.object({
  content: z.string().trim().min(1, 'Comment content is required').max(2000),
});

export const updateCommentSchema = z.object({
  content: z.string().trim().min(1, 'Comment content is required').max(2000),
});

export const votePostSchema = z.object({
  vote_type: z.enum(['UPVOTE', 'DOWNVOTE']),
});

export const createReportSchema = z
  .object({
    post_id: z.coerce.number().int().positive().optional(),
    comment_id: z.coerce.number().int().positive().optional(),
    reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(1000),
  })
  .refine((data) => Boolean(data.post_id) !== Boolean(data.comment_id), {
    message: 'Provide either post_id or comment_id (not both)',
  });
