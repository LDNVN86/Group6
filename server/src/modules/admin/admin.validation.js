import { z } from 'zod';

// --- Shared schemas ---
export const paginationQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().optional(),
});

export const intIdParamSchema = z.object({
    id: z.coerce.number().int().positive(),
});

export const stringIdParamSchema = z.object({
    id: z.string().trim().min(1),
});

export const deleteQuerySchema = z.object({
    hard: z
        .enum(['true', 'false'])
        .optional()
        .transform((v) => v === 'true'),
});

// --- 1. Members CRUD ---
export const listMembersQuerySchema = paginationQuerySchema.extend({
    role: z.coerce.number().int().refine((v) => v === 1 || v === 2, 'Role must be 1 (ADMIN) or 2 (MEMBER)').optional(),
    search: z.string().trim().optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED', 'LOCKED', 'BANNED', 'INACTIVE', 'DELETED']).optional(),
    includeDeleted: z
        .enum(['true', 'false'])
        .optional()
        .transform((v) => v === 'true'),
});

export const createMemberSchema = z.object({
    email: z.string().trim().email().max(255),
    full_name: z.string().trim().min(2).max(255),
    role: z.coerce.number().int().refine((v) => v === 1 || v === 2, 'Role must be 1 or 2').default(2),
    status: z.enum(['ACTIVE', 'SUSPENDED', 'LOCKED', 'BANNED', 'INACTIVE']).default('ACTIVE'),
});

export const updateMemberSchema = z
    .object({
        email: z.string().trim().email().max(255).optional(),
        full_name: z.string().trim().min(2).max(255).optional(),
        role: z.coerce.number().int().refine((v) => v === 1 || v === 2, 'Role must be 1 or 2').optional(),
        status: z.enum(['ACTIVE', 'SUSPENDED', 'LOCKED', 'BANNED', 'INACTIVE']).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

export const updateMemberStatusSchema = z.object({
    status: z.enum(['ACTIVE', 'SUSPENDED', 'LOCKED', 'BANNED', 'INACTIVE']),
});

export const listFilteredMembersQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    email: z.string().trim().optional(),
    full_name: z.string().trim().optional(),
    role: z.coerce.number().int().refine((v) => v === 1 || v === 2, 'Role must be 1 (ADMIN) or 2 (MEMBER)').optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED', 'LOCKED', 'BANNED', 'INACTIVE']).optional(),
    includeDeleted: z
        .enum(['true', 'false'])
        .optional()
        .transform((v) => v === 'true'),
});

// --- 2. Posts (Blogs & Videos) CRUD ---
export const listAdminPostsQuerySchema = paginationQuerySchema.extend({
    type: z.enum(['BLOG', 'VIDEO']).optional(),
    status: z.enum(['PUBLISHED', 'PENDING', 'HIDDEN', 'FLAGGED', 'REJECTED', 'DELETED']).optional(),
    search: z.string().trim().optional(),
    author_id: z.coerce.number().int().positive().optional(),
    category_id: z.coerce.number().int().positive().optional(),
    includeDeleted: z
        .enum(['true', 'false'])
        .optional()
        .transform((v) => v === 'true'),
});

export const createAdminPostSchema = z
    .object({
        author_id: z.coerce.number().int().positive().default(1),
        post_type: z.enum(['BLOG', 'VIDEO']),
        status: z.enum(['PUBLISHED', 'PENDING', 'HIDDEN', 'FLAGGED', 'REJECTED']).default('PUBLISHED'),
        category_ids: z.array(z.coerce.number().int().positive()).default([]),
        title: z.string().trim().min(3).max(255),
        content: z.string().trim().optional(),
        video_url: z.string().trim().url().max(500).optional(),
        thumbnail_url: z.string().trim().url().max(500).optional().nullable(),
        duration: z.coerce.number().int().min(0).optional().default(0),
        transcript: z.string().trim().optional().nullable(),
    })
    .superRefine((data, ctx) => {
        if (data.post_type === 'BLOG' && !data.content) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['content'], message: 'Blog content is required' });
        }
        if (data.post_type === 'VIDEO' && !data.video_url) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['video_url'], message: 'Video URL is required' });
        }
    });

export const updateAdminPostSchema = z
    .object({
        status: z.enum(['PUBLISHED', 'PENDING', 'HIDDEN', 'FLAGGED', 'REJECTED']).optional(),
        category_ids: z.array(z.coerce.number().int().positive()).optional(),
        title: z.string().trim().min(3).max(255).optional(),
        content: z.string().trim().min(1).optional(),
        video_url: z.string().trim().url().max(500).optional(),
        thumbnail_url: z.string().trim().url().max(500).optional().nullable(),
        duration: z.coerce.number().int().min(0).optional(),
        transcript: z.string().trim().optional().nullable(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

export const updateAdminPostStatusSchema = z.object({
    status: z.enum(['PUBLISHED', 'PENDING', 'HIDDEN', 'FLAGGED', 'REJECTED']),
});

export const listFilteredPostsQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    author_id: z.coerce.number().int().positive().optional(),
    post_type: z.enum(['BLOG', 'VIDEO']).optional(),
    status: z.enum(['PUBLISHED', 'PENDING', 'HIDDEN', 'FLAGGED', 'REJECTED']).optional(),
    post_categories: z.coerce.number().int().positive().optional(),
    includeDeleted: z
        .enum(['true', 'false'])
        .optional()
        .transform((v) => v === 'true'),
});

// --- 3. Comments CRUD ---
export const listAdminCommentsQuerySchema = paginationQuerySchema.extend({
    post_id: z.coerce.number().int().positive().optional(),
    user_id: z.coerce.number().int().positive().optional(),
    status: z.enum(['ACTIVE', 'HIDDEN', 'FLAGGED', 'DELETED']).optional(),
    search: z.string().trim().optional(),
    is_flagged_by_ai: z
        .enum(['true', 'false'])
        .optional()
        .transform((v) => (v === undefined ? undefined : v === 'true')),
});

export const createAdminCommentSchema = z.object({
    post_id: z.coerce.number().int().positive(),
    user_id: z.coerce.number().int().positive().default(1),
    content: z.string().trim().min(1).max(2000),
    status: z.enum(['ACTIVE', 'HIDDEN', 'FLAGGED']).default('ACTIVE'),
    is_flagged_by_ai: z.boolean().default(false),
});

export const updateAdminCommentSchema = z
    .object({
        content: z.string().trim().min(1).max(2000).optional(),
        status: z.enum(['ACTIVE', 'HIDDEN', 'FLAGGED', 'DELETED']).optional(),
        is_flagged_by_ai: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

export const updateAdminCommentStatusSchema = z.object({
    status: z.enum(['ACTIVE', 'HIDDEN', 'FLAGGED', 'DELETED']),
});

export const listFilteredCommentsQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    post_id: z.coerce.number().int().positive().optional(),
    user_id: z.coerce.number().int().positive().optional(),
    status: z.enum(['ACTIVE', 'HIDDEN', 'FLAGGED', 'DELETED']).optional(),
});

// --- 4. Categories & Diet Types CRUD ---
export const listCategoriesQuerySchema = z.object({
    search: z.string().trim().optional(),
});

export const createAdminCategorySchema = z.object({
    name: z.string().trim().min(2).max(100),
});

export const updateAdminCategorySchema = z.object({
    name: z.string().trim().min(2).max(100),
});

export const createAdminDietTypeSchema = z.object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).optional().nullable(),
});

export const updateAdminDietTypeSchema = z
    .object({
        name: z.string().trim().min(2).max(100).optional(),
        description: z.string().trim().max(500).optional().nullable(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

// --- 5. AI Moderation Queue ---
export const listModerationQuerySchema = paginationQuerySchema.extend({
    reviewStatus: z.enum(['PENDING_REVIEW', 'APPROVED', 'REMOVED', 'ESCALATED']).optional(),
    targetType: z.enum(['POST', 'COMMENT']).optional(),
    severity: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
});

export const createModerationJobSchema = z
    .object({
        userId: z.coerce.number().int().positive(),
        postId: z.coerce.number().int().positive().optional().nullable(),
        commentId: z.coerce.number().int().positive().optional().nullable(),
        title: z.string().trim().max(255).optional().nullable(),
        content: z.string().trim().min(1),
        severity: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
        confidence: z.coerce.number().min(0).max(1).default(0.85),
        categories: z.array(z.string().trim().min(1)).default(['SPAM']),
        reasons: z.array(z.string().trim().min(1)).default(['Tự động gắn cờ bởi bộ lọc AI']),
    })
    .refine((data) => Boolean(data.postId || data.commentId), {
        message: 'Either postId or commentId must be provided',
    });

export const reviewModerationJobSchema = z.object({
    decision: z.enum(['APPROVE', 'REMOVE', 'ESCALATE']),
    note: z.string().trim().max(500).optional().nullable(),
});

// --- 6. AI Monitor (Logs & Metrics) ---
const isoDaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional();

export const aiMetricsQuerySchema = z.object({
    dateFrom: isoDaySchema,
    dateTo: isoDaySchema,
    feature: z.string().trim().max(100).optional(),
    modelName: z.string().trim().max(100).optional(),
});

export const listAiLogsQuerySchema = paginationQuerySchema.extend({
    modelName: z.string().trim().optional(),
    action: z.string().trim().optional(),
    feature: z.string().trim().optional(),
    kind: z.enum(['AI', 'ADMIN']).optional(),
    dateFrom: isoDaySchema,
    dateTo: isoDaySchema,
    status: z.enum(['SUCCESS', 'ERROR', 'FAILED', 'WARNING', 'RESOLVED_BY_ADMIN']).optional(),
});

export const createAiLogSchema = z.object({
    modelName: z.string().trim().min(2).max(100),
    action: z.string().trim().min(2).max(100),
    status: z.enum(['SUCCESS', 'ERROR', 'FAILED', 'WARNING', 'RESOLVED_BY_ADMIN']),
    kind: z.enum(['AI', 'ADMIN']).optional(),
    latencyMs: z.coerce.number().int().min(0).optional().nullable(),
    accuracyScore: z.coerce.number().min(0).max(1).optional().nullable(),
    errorFeedback: z.string().trim().max(1000).optional().nullable(),
});

export const updateAiLogSchema = z
    .object({
        status: z.enum(['SUCCESS', 'ERROR', 'FAILED', 'WARNING', 'RESOLVED_BY_ADMIN']).optional(),
        latencyMs: z.coerce.number().int().min(0).optional().nullable(),
        accuracyScore: z.coerce.number().min(0).max(1).optional().nullable(),
        errorFeedback: z.string().trim().max(1000).optional().nullable(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

// --- 7. AI Management (Models & Generations) ---
export const createAiModelSchema = z.object({
    key: z.string().trim().min(2).max(60),
    name: z.string().trim().min(2).max(120),
    modelName: z.string().trim().min(2).max(100),
    provider: z.string().trim().min(2).max(100),
    version: z.string().trim().min(1).max(50).default('1.0.0'),
    enabled: z.boolean().default(true),
    status: z.enum(['ACTIVE', 'PAUSED', 'MAINTENANCE']).default('ACTIVE'),
    accuracy: z.coerce.number().min(0).max(100).default(90),
    avgLatencyMs: z.coerce.number().int().min(0).default(300),
    temperature: z.coerce.number().min(0).max(2).optional().nullable(),
    maxTokens: z.coerce.number().int().positive().optional().nullable(),
    autoModerateThreshold: z.coerce.number().min(0).max(1).optional().nullable(),
    guestDailyLimit: z.coerce.number().int().positive().optional().nullable(),
    lastInterventionNote: z.string().trim().max(500).optional().nullable(),
});

export const updateAiModelSchema = z
    .object({
        name: z.string().trim().min(2).max(120).optional(),
        modelName: z.string().trim().min(2).max(100).optional(),
        provider: z.string().trim().min(2).max(100).optional(),
        version: z.string().trim().min(1).max(50).optional(),
        enabled: z.boolean().optional(),
        status: z.enum(['ACTIVE', 'PAUSED', 'MAINTENANCE']).optional(),
        accuracy: z.coerce.number().min(0).max(100).optional(),
        avgLatencyMs: z.coerce.number().int().min(0).optional(),
        temperature: z.coerce.number().min(0).max(2).optional().nullable(),
        maxTokens: z.coerce.number().int().positive().optional().nullable(),
        autoModerateThreshold: z.coerce.number().min(0).max(1).optional().nullable(),
        guestDailyLimit: z.coerce.number().int().positive().optional().nullable(),
        lastInterventionNote: z.string().trim().max(500).optional().nullable(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

export const listAiGenerationsQuerySchema = paginationQuerySchema.extend({
    type: z.enum(['CHAT', 'MEAL_PLAN', 'FOOD_SCAN']).optional(),
    status: z.enum(['PROCESSING', 'COMPLETED', 'FAILED']).optional(),
    userId: z.coerce.number().int().positive().optional(),
});

// --- 8. Reports CRUD ---
export const listReportsQuerySchema = paginationQuerySchema.extend({
    status: z.enum(['PENDING', 'REVIEWING', 'RESOLVED', 'DISMISSED']).optional(),
    targetType: z.enum(['POST', 'COMMENT']).optional(),
});

export const createReportSchema = z
    .object({
        reporter_id: z.coerce.number().int().positive(),
        post_id: z.coerce.number().int().positive().optional().nullable(),
        comment_id: z.coerce.number().int().positive().optional().nullable(),
        reason: z.string().trim().min(5).max(1000),
    })
    .refine((data) => Boolean(data.post_id || data.comment_id), {
        message: 'Either post_id or comment_id must be provided',
    });

export const updateReportSchema = z
    .object({
        status: z.enum(['PENDING', 'REVIEWING', 'RESOLVED', 'DISMISSED']).optional(),
        resolution_note: z.string().trim().max(500).optional().nullable(),
        actionOnTarget: z.enum(['NONE', 'HIDE_CONTENT', 'DELETE_CONTENT', 'SUSPEND_AUTHOR']).optional().default('NONE'),
    })
    .refine((data) => data.status !== undefined || data.resolution_note !== undefined || data.actionOnTarget !== 'NONE', {
        message: 'At least one field or actionOnTarget is required',
    });
