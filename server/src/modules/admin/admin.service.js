import { AppError } from '../../middleware/error.middleware.js';
import { ROLES } from '../../middleware/rbac.middleware.js';
// import { mockStore, resetMockStore } from './admin.mock.data.js';
import { prisma } from '../../config/prisma.js';
import bcrypt from 'bcryptjs';
import {
    ERROR_STATUSES,
    FEATURE_ACTIONS,
    isAdminAuditAction,
    queryAiMetrics,
    resolveFeatureFilter,
} from '../ai/ai.metrics.js';

function paginate(items, page = 1, limit = 10) {
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    return {
        items: items.slice(start, start + limit),
        pagination: {
            page,
            limit,
            total,
            totalPages,
        },
    };
}

async function getMemberSummary(userId) {
    const user = await prisma.user.findUnique({ where: { user_id: userId } });
    if (!user) return null;
    return {
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        status: user.status,
    };
}

async function enrichPost(post) {
    const author = await getMemberSummary(post.author_id);
    // Callers include `post_categories: { include: { category: true } }`.
    const categories = (post.post_categories ?? [])
        .map((link) => link.category)
        .filter(Boolean)
        .map((c) => ({ category_id: c.category_id, name: c.name }));
    const commentsCount = await prisma.comment.count({
        where: {
            post_id: post.post_id,
            deleted_at: null
        }
    });
    const reportsCount = await prisma.report.count({
        where: {
            post_id: post.post_id
        }
    });

    return {
        ...post,
        title: post.blog?.title ?? post.video?.title ?? '',
        author,
        categories,
        _count: {
            comments: commentsCount,
            votes: post.votes_count ?? 0,
            reports: reportsCount,
        },
    };
}

async function enrichComment(comment) {
    const user = await getMemberSummary(comment.user_id);
    const post = await prisma.post.findUnique({
        where: { post_id: comment.post_id },
        include: { blog: true, video: true },
    });
    return {
        ...comment,
        user,
        post: post
            ? {
                post_id: post.post_id,
                post_type: post.post_type,
                title: post.blog?.title ?? post.video?.title ?? '',
                status: post.status,
            }
            : null,
    };
}

async function enrichMember(member) {
    const memberPosts = await prisma.post.findMany({
        where: {
            author_id: member.user_id,
            deleted_at: null
        }
    });
    const memberComments = await prisma.comment.findMany({
        where: {
            user_id: member.user_id,
            deleted_at: null
        }
    });
    return {
        ...member,
        roleName: member.role === ROLES.ADMIN ? 'ADMIN' : 'MEMBER',
        _count: {
            posts: memberPosts.length,
            blogs: memberPosts.filter((p) => p.post_type === 'BLOG').length,
            videos: memberPosts.filter((p) => p.post_type === 'VIDEO').length,
            comments: memberComments.length,
        },
    };
}

async function enrichModerationJob(job) {
    const user = await getMemberSummary(job.userId);
    const reviewer = job.reviewedBy ? await getMemberSummary(job.reviewedBy) : null;
    const post = job.postId
        ? await prisma.post.findUnique({ where: { post_id: job.postId }, include: { blog: true, video: true } })
        : null;
    const comment = job.commentId ? await prisma.comment.findUnique({ where: { comment_id: job.commentId } }) : null;
    return {
        ...job,
        user,
        reviewer,
        post: post
            ? { post_id: post.post_id, post_type: post.post_type, status: post.status, title: post.blog?.title ?? post.video?.title ?? '' }
            : null,
        comment: comment
            ? { comment_id: comment.comment_id, post_id: comment.post_id, status: comment.status, is_flagged_by_ai: comment.is_flagged_by_ai }
            : null,
    };
}

async function enrichReport(report) {
    const reporter = await getMemberSummary(report.reporter_id);
    const post = report.post_id
        ? await prisma.post.findUnique({ where: { post_id: report.post_id }, include: { blog: true, video: true } })
        : null;
    const comment = report.comment_id ? await prisma.comment.findUnique({ where: { comment_id: report.comment_id } }) : null;
    return {
        ...report,
        targetType: report.post_id ? 'POST' : 'COMMENT',
        reporter,
        post: post
            ? {
                post_id: post.post_id,
                author_id: post.author_id,
                post_type: post.post_type,
                status: post.status,
                title: post.blog?.title ?? post.video?.title ?? '',
            }
            : null,
        comment: comment
            ? {
                comment_id: comment.comment_id,
                user_id: comment.user_id,
                post_id: comment.post_id,
                status: comment.status,
                content: comment.content,
            }
            : null,
    };
}

async function appendAiAuditLog({
    modelName = 'system',
    action = 'ADMIN_ACTION',
    status = 'SUCCESS',
    kind,
    latencyMs = null,
    accuracyScore = null,
    errorFeedback = null,
}) {
    const resolvedKind = kind ?? (isAdminAuditAction(action, modelName) ? 'ADMIN' : 'AI');
    return prisma.aiLog.create({
        data: {
            modelName,
            action,
            status,
            kind: resolvedKind,
            latencyMs: latencyMs == null ? null : Math.max(0, Math.round(latencyMs)),
            accuracyScore: accuracyScore == null ? null : accuracyScore,
            errorFeedback,
        },
    });
}

// ==========================================
// 0. DASHBOARD & MOCK RESET
// ==========================================
export async function getDashboardOverview() {
    const activeMembers = await prisma.user.findMany({
        where: {
            deleted_at: null
        }
    });
    const activePosts = await prisma.post.findMany({
        where: {
            deleted_at: null
        }
    });
    const activeComments = await prisma.comment.findMany({
        where: {
            deleted_at: null
        }
    });

    const { summary: aiSummary } = await queryAiMetrics();
    const totalAiLogs = aiSummary.totalRequests;
    const aiErrorRate = aiSummary.errorRate ?? 0;
    // const avgModelAccuracy =
    //     prisma.aiGeneration.length > 0
    //         ? Number((prisma.aiGeneration.reduce((sum, g) => sum + g.accuracy, 0) / prisma.aiGeneration.length).toFixed(2))
    //         : 0;

    return {
        overview: {
            totalMembers: activeMembers.length,
            activeMembers: activeMembers.filter((m) => m.status === 'ACTIVE').length,
            suspendedMembers: activeMembers.filter((m) => m.status === 'SUSPENDED' || m.status === 'BANNED').length,
            totalPosts: activePosts.length,
            totalBlogs: activePosts.filter((p) => p.post_type === 'BLOG').length,
            totalVideos: activePosts.filter((p) => p.post_type === 'VIDEO').length,
            flaggedPosts: activePosts.filter((p) => p.status === 'FLAGGED').length,
            totalComments: activeComments.length,
            flaggedComments: activeComments.filter((c) => c.is_flagged_by_ai || c.status === 'FLAGGED').length,
            totalCategories: await prisma.category.count(),
            totalDietTypes: await prisma.dietType.count(),
            pendingModerationJobs: (await prisma.contentModerationJob.findMany()).filter(
                (job) => !job.result?.review,
            ).length,
            pendingReports: await prisma.report.count({
                where: {
                    status: {
                        in: ['PENDING', 'REVIEWING']
                    }
                }
            }),
            // activeAiModels: await prisma.aiModel.count({
            //     where: {
            //         enabled: true,
            //         status: 'ACTIVE'
            //     }
            // }),
            // totalAiModels: await prisma.aiModel.count(),
            aiTotalLogs: totalAiLogs,
            aiErrorRate,
            aiSuccessRate: aiSummary.successRate,
            aiAvgLatencyMs: aiSummary.avgLatencyMs,
            aiAvgAccuracy: aiSummary.avgAccuracy,
        },
        charts: {
            postsByType: {
                BLOG: activePosts.filter((p) => p.post_type === 'BLOG').length,
                VIDEO: activePosts.filter((p) => p.post_type === 'VIDEO').length,
            },
            postsByStatus: {
                PUBLISHED: activePosts.filter((p) => p.status === 'PUBLISHED').length,
                PENDING: activePosts.filter((p) => p.status === 'PENDING').length,
                FLAGGED: activePosts.filter((p) => p.status === 'FLAGGED').length,
                HIDDEN: activePosts.filter((p) => p.status === 'HIDDEN').length,
                REJECTED: activePosts.filter((p) => p.status === 'REJECTED').length,
            },
            reportsByStatus: {
                PENDING: await prisma.report.count({
                    where: {
                        status: 'PENDING'
                    }
                }),
                REVIEWING: await prisma.report.count({
                    where: {
                        status: 'REVIEWING'
                    }
                }),
                RESOLVED: await prisma.report.count({
                    where: {
                        status: 'RESOLVED'
                    }
                }),
                DISMISSED: await prisma.report.count({
                    where: {
                        status: 'DISMISSED'
                    }
                }),
            },
            // aiAccuracyByModel: mockStore.aiModels.map((m) => ({
            //     id: m.id,
            //     key: m.key,
            //     name: m.name,
            //     accuracy: m.accuracy,
            //     status: m.status,
            //     enabled: m.enabled,
            // })),
        },
        recentActivities: {
            latestPosts: await Promise.all(activePosts.slice(0, 5).map((post) => enrichPost(post))),
            pendingModerations: await Promise.all(
                (
                    await prisma.contentModerationJob.findMany({
                        where: { status: 'PENDING' },
                        orderBy: { createdAt: 'desc' },
                        take: 5,
                    })
                ).map((job) => enrichModerationJob(job)),
            ),
            pendingReports: await Promise.all(
                (
                    await prisma.report.findMany({
                        where: { status: { in: ['PENDING', 'REVIEWING'] } },
                        orderBy: { created_at: 'desc' },
                        take: 5,
                    })
                ).map((report) => enrichReport(report)),
            ),
            latestAiLogs: await prisma.aiLog.findMany({
                orderBy: { createdAt: 'desc' },
                take: 5,
            }),
        },
    };
}

// export async function resetAllMockData() {
//     resetMockStore();
//     return {
//         reset: true,
//         timestamp: new Date().toISOString(),
//     };
// }

// ==========================================
// 1. MEMBERS CRUD (AdminMembersTab)
// ==========================================
export async function listMembers(query) {
    const onlyDeleted = query.status === 'DELETED';
    let items = await prisma.user.findMany({
        where: onlyDeleted
            ? { deleted_at: { not: null } }
            : { deleted_at: query.includeDeleted ? undefined : null },
    });

    if (query.role !== undefined) {
        items = items.filter((m) => m.role === query.role);
    }
    if (query.status && !onlyDeleted) {
        items = items.filter((m) => m.status === query.status);
    }
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter(
            (m) => m.full_name.toLowerCase().includes(kw) || m.email.toLowerCase().includes(kw),
        );
    }

    const enriched = await Promise.all(
        items
            .slice()
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .map((m) => enrichMember(m)),
    );
    return paginate(enriched, query.page, query.limit);
}

export async function listFilteredMembers(query) {
    let items = await prisma.user.findMany({
        where: {
            deleted_at: query.includeDeleted ? undefined : null,
        }
    });

    // Filter by email (case-insensitive substring match)
    if (query.email) {
        const emailLower = query.email.toLowerCase();
        items = items.filter((m) => m.email.toLowerCase().includes(emailLower));
    }

    // Filter by full_name (case-insensitive substring match)
    if (query.full_name) {
        const nameLower = query.full_name.toLowerCase();
        items = items.filter((m) => m.full_name.toLowerCase().includes(nameLower));
    }

    // Filter by role (exact match)
    if (query.role !== undefined) {
        items = items.filter((m) => m.role === query.role);
    }

    // Filter by status (exact match)
    if (query.status) {
        items = items.filter((m) => m.status === query.status);
    }

    const enriched = await Promise.all(
        items
            .slice()
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .map((m) => enrichMember(m)),
    );

    return paginate(enriched, query.page, query.limit);
}

export async function getMemberById(memberId) {
    const member = await prisma.user.findUnique({
        where: {
            user_id: memberId,
            deleted_at: null,
        }
    });
    if (!member) {
        throw new AppError('Member not found', 404);
    }
    const [posts, comments] = await Promise.all([
        prisma.post.findMany({
            where: {
                author_id: memberId,
                deleted_at: null,
            },
            include: { blog: true, video: true, post_categories: { include: { category: true } } },
        }).then((rows) => Promise.all(rows.map((post) => enrichPost(post)))),
        prisma.comment.findMany({
            where: {
                user_id: memberId,
                deleted_at: null,
            }
        }).then((rows) => Promise.all(rows.map((comment) => enrichComment(comment)))),
    ]);
    return {
        ...(await enrichMember(member)),
        posts,
        comments,
    };
}

export async function getMemberPosts(memberId, query) {
    const member = await prisma.user.findUnique({
        where: {
            user_id: memberId,
            deleted_at: null,
        }
    });
    if (!member) {
        throw new AppError('Member not found', 404);
    }
    let items = await prisma.post.findMany({
        where: {
            author_id: memberId,
            deleted_at: null,
        },
        include: { blog: true, video: true, post_categories: { include: { category: true } } },
    });
    if (query.type) {
        items = items.filter((p) => p.post_type === query.type);
    }
    if (query.status) {
        items = items.filter((p) => p.status === query.status);
    }
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter((p) => (p.blog?.title ?? p.video?.title ?? '').toLowerCase().includes(kw));
    }
    const enriched = await Promise.all(items.map((post) => enrichPost(post)));
    return paginate(enriched, query.page, query.limit);
}

export async function createMember(input) {
    const exists = await prisma.user.findUnique({
        where: {
            email: input.email.toLowerCase(),
            deleted_at: null,
        }
    });
    if (exists) {
        throw new AppError('Email already exists', 409);
    }
    const created = await prisma.user.create({
        data: {
            email: input.email.toLowerCase(),
            full_name: input.full_name,
            password_hash: await bcrypt.hash(input.password ?? 'ChangeMe@123', 10),
            role: input.role ?? ROLES.MEMBER,
            status: input.status ?? 'ACTIVE',
        },
    });
    return enrichMember(created);
}

export async function updateMember(memberId, input, actorUserId) {
    const member = await prisma.user.findUnique({
        where: {
            user_id: memberId,
            deleted_at: null,
        }
    });
    if (!member) {
        throw new AppError('Member not found', 404);
    }
    if (memberId === actorUserId && input.status && input.status !== 'ACTIVE') {
        throw new AppError('Cannot suspend or deactivate your own admin account', 400);
    }
    if (input.email) {
        const duplicate = await prisma.user.findFirst({
            where: {
                user_id: { not: memberId },
                deleted_at: null,
                email: input.email.toLowerCase(),
            },
        });
        if (duplicate) {
            throw new AppError('Email already exists', 409);
        }
    }
    const updated = await prisma.user.update({
        where: { user_id: memberId },
        data: {
            ...(input.email !== undefined ? { email: input.email.toLowerCase() } : {}),
            ...(input.full_name !== undefined ? { full_name: input.full_name } : {}),
            ...(input.role !== undefined ? { role: input.role } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
        },
    });
    return enrichMember(updated);
}

export async function deleteMember(memberId, hard, actorUserId) {
    if (memberId === actorUserId) {
        throw new AppError('Cannot delete your own admin account', 400);
    }
    const member = await prisma.user.findUnique({
        where: {
            user_id: memberId,
            deleted_at: null,
        }
    });
    if (!member) {
        throw new AppError('Member not found', 404);
    }
    if (hard) {
        await prisma.user.delete({
            where: {
                user_id: memberId,
                deleted_at: null,
            }
        });
    } else {
        const now = new Date();
        await prisma.$transaction(async (tx) => {
            await tx.user.update({
                where: {
                    user_id: memberId,
                },
                data: {
                    deleted_at: now,
                    status: 'DELETED',
                },
            });
            const posts = await tx.post.findMany({
                where: { author_id: memberId, deleted_at: null },
            });
            for (const post of posts) {
                await tx.post.update({
                    where: { post_id: post.post_id },
                    data: {
                        statusBeforeAccountDeletion: post.status,
                        status: 'HIDDEN',
                        deleted_at: now,
                    },
                });
            }
            const comments = await tx.comment.findMany({
                where: { user_id: memberId, deleted_at: null },
            });
            for (const comment of comments) {
                await tx.comment.update({
                    where: { comment_id: comment.comment_id },
                    data: {
                        statusBeforeAccountDeletion: comment.status,
                        status: 'DELETED',
                        deleted_at: now,
                    },
                });
            }
        });
    }
    return { deletedId: memberId, hard };
}

export async function restoreMember(memberId) {
    const member = await prisma.user.findUnique({ where: { user_id: memberId } });
    if (!member) throw new AppError('Member not found', 404);

    await prisma.$transaction(async (tx) => {
        await tx.user.update({
            where: { user_id: memberId },
            data: { deleted_at: null, status: 'ACTIVE' },
        });
        const posts = await tx.post.findMany({
            where: { author_id: memberId, statusBeforeAccountDeletion: { not: null } },
        });
        for (const post of posts) {
            await tx.post.update({
                where: { post_id: post.post_id },
                data: {
                    status: post.statusBeforeAccountDeletion,
                    statusBeforeAccountDeletion: null,
                    deleted_at: null,
                },
            });
        }
        const comments = await tx.comment.findMany({
            where: { user_id: memberId, statusBeforeAccountDeletion: { not: null } },
        });
        for (const comment of comments) {
            await tx.comment.update({
                where: { comment_id: comment.comment_id },
                data: {
                    status: comment.statusBeforeAccountDeletion,
                    statusBeforeAccountDeletion: null,
                    deleted_at: null,
                },
            });
        }
    });

    return getMemberById(memberId);
}

// ==========================================
// 2. POSTS (BLOGS & VIDEOS) CRUD (AdminPostsTab)
// ==========================================
export async function listPosts(query) {
    const onlyDeleted = query.status === 'DELETED';
    let items = await prisma.post.findMany({
        where: onlyDeleted
            ? { deleted_at: { not: null } }
            : { deleted_at: query.includeDeleted ? undefined : null },
        include: { blog: true, video: true, post_categories: { include: { category: true } } },
    });

    if (query.type) {
        items = items.filter((p) => p.post_type === query.type);
    }
    if (query.status && !onlyDeleted) {
        items = items.filter((p) => p.status === query.status);
    }
    if (query.author_id) {
        items = items.filter((p) => p.author_id === query.author_id);
    }
    if (query.category_id) {
        items = items.filter((p) => (p.post_categories ?? []).some((link) => link.category_id === query.category_id));
    }
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter((p) => {
            const title = p.blog?.title ?? p.video?.title ?? '';
            const content = p.blog?.content ?? p.video?.transcript ?? '';
            return title.toLowerCase().includes(kw) || content.toLowerCase().includes(kw);
        });
    }

    const enriched = await Promise.all(
        items
            .slice()
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .map((p) => enrichPost(p)),
    );
    return paginate(enriched, query.page, query.limit);
}

export async function listFilteredPosts(query) {
    let items = await prisma.post.findMany({
        where: {
            deleted_at: query.includeDeleted ? undefined : null
        },
        include: { blog: true, video: true, post_categories: { include: { category: true } } },
    });

    // Filter by author_id (exact match)
    if (query.author_id !== undefined) {
        items = items.filter((p) => p.author_id === query.author_id);
    }

    // Filter by post_type (exact match: BLOG or VIDEO)
    if (query.post_type) {
        items = items.filter((p) => p.post_type === query.post_type);
    }

    // Filter by status (exact match)
    if (query.status) {
        items = items.filter((p) => p.status === query.status);
    }

    // Filter by post_categories (category_id must appear in the post's categories)
    if (query.post_categories !== undefined) {
        items = items.filter((p) => (p.post_categories ?? []).some((link) => link.category_id === query.post_categories));
    }

    const enriched = await Promise.all(
        items
            .slice()
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .map((p) => enrichPost(p)),
    );

    return paginate(enriched, query.page, query.limit);
}

export async function getPostById(postId) {
    const post = await prisma.post.findUnique({
        where: {
            post_id: postId,
            deleted_at: null
        },
        include: { blog: true, video: true, post_categories: { include: { category: true } } },
    });
    if (!post) {
        throw new AppError('Post not found', 404);
    }
    const comments = await prisma.comment.findMany({
        where: {
            post_id: postId,
            deleted_at: null
        }
    }).then((rows) => Promise.all(rows.map((comment) => enrichComment(comment))));
    const reports = await prisma.report.findMany({
        where: {
            post_id: postId
        }
    }).then((rows) => Promise.all(rows.map((report) => enrichReport(report))));
    return {
        ...(await enrichPost(post)),
        comments,
        reports,
    };
}

export async function createPost(input) {
    const author = await prisma.user.findUnique({
        where: {
            user_id: input.author_id,
            deleted_at: null
        }
    });
    if (!author) {
        throw new AppError('Author not found', 404);
    }
    const post = await prisma.post.create({
        data: {
            author_id: input.author_id,
            post_type: input.post_type,
            status: input.status ?? 'PUBLISHED',
            moderationVersion: 1,
            ...(input.post_type === 'BLOG'
                ? {
                    blog: {
                        create: {
                            title: input.title,
                            content: input.content ?? '',
                        },
                    },
                }
                : {
                    video: {
                        create: {
                            title: input.title,
                            video_url: input.video_url,
                            thumbnail_url: input.thumbnail_url ?? null,
                            duration: input.duration ?? 0,
                            transcript: input.transcript ?? null,
                        },
                    },
                }),
            ...(input.category_ids?.length
                ? { post_categories: { create: input.category_ids.map((category_id) => ({ category_id })) } }
                : {}),
        },
        include: { blog: true, video: true, post_categories: { include: { category: true } } },
    });
    return enrichPost(post);
}

export async function updatePost(postId, input) {
    const post = await prisma.post.findUnique({
        where: {
            post_id: postId,
            deleted_at: null
        },
        include: { blog: true, video: true },
    });
    if (!post) {
        throw new AppError('Post not found', 404);
    }
    await prisma.$transaction(async (tx) => {
        await tx.post.update({
            where: { post_id: postId },
            data: {
                ...(input.status !== undefined ? { status: input.status } : {}),
                moderationVersion: { increment: 1 },
            },
        });
        if (post.post_type === 'BLOG' && post.blog) {
            await tx.blog.update({
                where: { post_id: postId },
                data: {
                    ...(input.title !== undefined ? { title: input.title } : {}),
                    ...(input.content !== undefined ? { content: input.content } : {}),
                },
            });
        }
        if (post.post_type === 'VIDEO' && post.video) {
            await tx.video.update({
                where: { post_id: postId },
                data: {
                    ...(input.title !== undefined ? { title: input.title } : {}),
                    ...(input.video_url !== undefined ? { video_url: input.video_url } : {}),
                    ...(input.thumbnail_url !== undefined ? { thumbnail_url: input.thumbnail_url } : {}),
                    ...(input.duration !== undefined ? { duration: input.duration } : {}),
                    ...(input.transcript !== undefined ? { transcript: input.transcript } : {}),
                },
            });
        }
        if (input.category_ids !== undefined) {
            await tx.postCategory.deleteMany({ where: { post_id: postId } });
            if (input.category_ids.length) {
                await tx.postCategory.createMany({
                    data: input.category_ids.map((category_id) => ({ post_id: postId, category_id })),
                });
            }
        }
    });
    return getPostById(postId);
}

export async function deletePost(postId, hard) {
    const post = await prisma.post.findUnique({
        where: {
            post_id: postId,
            deleted_at: null
        }
    });
    if (!post) {
        throw new AppError('Post not found', 404);
    }
    if (hard) {
        await prisma.post.delete({
            where: {
                post_id: postId
            }
        });
    } else {
        await prisma.post.update({
            where: {
                post_id: postId
            },
            data: {
                deleted_at: new Date(),
                status: 'HIDDEN'
            }
        });
    }
    return { deletedId: postId, hard };
}

// ==========================================
// 3. COMMENTS CRUD (AdminCommentsTab)
// ==========================================
export async function listComments(query) {
    const onlyDeleted = query.status === 'DELETED';
    let items = await prisma.comment.findMany({
        where: onlyDeleted ? { deleted_at: { not: null } } : { deleted_at: null },
    });
    if (query.post_id) items = items.filter((c) => c.post_id === query.post_id);
    if (query.user_id) items = items.filter((c) => c.user_id === query.user_id);
    if (query.status && !onlyDeleted) items = items.filter((c) => c.status === query.status);
    if (query.is_flagged_by_ai !== undefined) {
        items = items.filter((c) => Boolean(c.is_flagged_by_ai) === query.is_flagged_by_ai);
    }
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter((c) => c.content.toLowerCase().includes(kw));
    }
    const enriched = await Promise.all(
        items
            .slice()
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .map((comment) => enrichComment(comment)),
    );
    return paginate(enriched, query.page, query.limit);
}

export async function listFilteredComments(query) {
    let items = await prisma.comment.findMany({
        where: {
            deleted_at: null
        }
    });

    // Filter by post_id (exact match)
    if (query.post_id !== undefined) {
        items = items.filter((c) => c.post_id === query.post_id);
    }

    // Filter by user_id (exact match)
    if (query.user_id !== undefined) {
        items = items.filter((c) => c.user_id === query.user_id);
    }

    // Filter by status (exact match)
    if (query.status) {
        items = items.filter((c) => c.status === query.status);
    }

    const enriched = await Promise.all(
        items
            .slice()
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .map((comment) => enrichComment(comment)),
    );

    return paginate(enriched, query.page, query.limit);
}

export async function getCommentById(commentId) {
    const comment = await prisma.comment.findUnique({
        where: {
            comment_id: commentId,
            deleted_at: null
        }
    });
    if (!comment) {
        throw new AppError('Comment not found', 404);
    }
    return enrichComment(comment);
}

export async function createComment(input) {
    const post = await prisma.post.findUnique({
        where: {
            post_id: input.post_id,
            deleted_at: null
        }
    });
    if (!post) throw new AppError('Post not found', 404);
    const user = await prisma.user.findUnique({
        where: {
            user_id: input.user_id,
            deleted_at: null
        }
    });
    if (!user) throw new AppError('User not found', 404);

    const comment = await prisma.comment.create({
        data: {
            post_id: input.post_id,
            user_id: input.user_id,
            content: input.content,
            is_flagged_by_ai: input.is_flagged_by_ai ?? false,
            status: input.status ?? 'ACTIVE',
            moderationVersion: 1,
        },
    });
    return enrichComment(comment);
}

export async function updateComment(commentId, input) {
    const comment = await prisma.comment.findUnique({
        where: {
            comment_id: commentId,
            deleted_at: null
        }
    });
    if (!comment) {
        throw new AppError('Comment not found', 404);
    }
    const updated = await prisma.comment.update({
        where: { comment_id: commentId },
        data: {
            ...(input.content !== undefined ? { content: input.content } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.is_flagged_by_ai !== undefined ? { is_flagged_by_ai: input.is_flagged_by_ai } : {}),
            moderationVersion: { increment: 1 },
        },
    });
    return enrichComment(updated);
}

export async function deleteComment(commentId, hard) {
    const comment = await prisma.comment.findUnique({
        where: {
            comment_id: commentId,
            deleted_at: null
        }
    });
    if (!comment) {
        throw new AppError('Comment not found', 404);
    }
    if (hard) {
        await prisma.comment.delete({
            where: {
                comment_id: commentId
            }
        });
    } else {
        await prisma.comment.update({
            where: {
                comment_id: commentId
            },
            data: {
                deleted_at: new Date(),
                status: 'DELETED'
            }
        });
    }
    return { deletedId: commentId, hard };
}

// ==========================================
// 4. CATEGORIES & DIET TYPES CRUD (AdminCategoriesTab)
// ==========================================
export async function listCategories(query) {
    let items = await prisma.category.findMany({
        include: { _count: { select: { post_categories: true, recipes: true } } },
    });
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter((c) => c.name.toLowerCase().includes(kw));
    }
    return items
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) => ({
            category_id: c.category_id,
            name: c.name,
            _count: {
                post_categories: c._count.post_categories,
                recipes: c._count.recipes,
            },
        }));
}

export async function getCategoryById(categoryId) {
    const category = await prisma.category.findUnique({
        where: {
            category_id: categoryId
        },
        include: { _count: { select: { post_categories: true, recipes: true } } },
    });
    if (!category) throw new AppError('Category not found', 404);
    return {
        category_id: category.category_id,
        name: category.name,
        _count: {
            post_categories: category._count.post_categories,
            recipes: category._count.recipes,
        },
    };
}

export async function createCategory(input) {
    const dup = await prisma.category.findUnique({
        where: {
            name: input.name
        }
    });
    if (dup) throw new AppError('Category name already exists', 409);

    const created = await prisma.category.create({
        data: { name: input.name },
    });
    return getCategoryById(created.category_id);
}

export async function updateCategory(categoryId, input) {
    const category = await prisma.category.findUnique({
        where: {
            category_id: categoryId
        }
    });
    if (!category) throw new AppError('Category not found', 404);

    if (input.name !== undefined) {
        const dup = await prisma.category.findFirst({
            where: {
                category_id: { not: categoryId },
                name: input.name,
            },
        });
        if (dup) throw new AppError('Category name already exists', 409);
        await prisma.category.update({
            where: { category_id: categoryId },
            data: { name: input.name },
        });
    }
    return getCategoryById(categoryId);
}

export async function deleteCategory(categoryId) {
    const category = await prisma.category.findUnique({
        where: {
            category_id: categoryId
        },
        include: { _count: { select: { post_categories: true, recipes: true } } },
    });
    if (!category) throw new AppError('Category not found', 404);

    const postCount = category._count.post_categories;
    const recipeCount = category._count.recipes;
    if (postCount > 0 || recipeCount > 0) {
        throw new AppError(
            `Không thể xóa danh mục "${category.name}" vì đang được ${postCount} bài viết và ${recipeCount} công thức sử dụng.`,
            409,
        );
    }

    await prisma.category.delete({
        where: {
            category_id: categoryId
        }
    });
    return { deletedId: categoryId };
}

export async function listDietTypes(query) {
    let items = await prisma.dietType.findMany({
        include: { _count: { select: { recipes: true, restaurants: true, health_profiles: true } } },
    });
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter(
            (d) => d.name.toLowerCase().includes(kw) || (d.description ?? '').toLowerCase().includes(kw),
        );
    }
    return items
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((d) => ({
            diet_type_id: d.diet_type_id,
            name: d.name,
            description: d.description ?? null,
            _count: {
                recipes: d._count.recipes,
                restaurants: d._count.restaurants,
                health_profiles: d._count.health_profiles,
            },
        }));
}

export async function getDietTypeById(dietTypeId) {
    const dietType = await prisma.dietType.findUnique({
        where: {
            diet_type_id: dietTypeId
        },
        include: { _count: { select: { recipes: true, restaurants: true, health_profiles: true } } },
    });
    if (!dietType) throw new AppError('Diet type not found', 404);
    return {
        diet_type_id: dietType.diet_type_id,
        name: dietType.name,
        description: dietType.description ?? null,
        _count: {
            recipes: dietType._count.recipes,
            restaurants: dietType._count.restaurants,
            health_profiles: dietType._count.health_profiles,
        },
    };
}

export async function createDietType(input) {
    const dup = await prisma.dietType.findUnique({
        where: {
            name: input.name
        }
    });
    if (dup) throw new AppError('Diet type name already exists', 409);

    const created = await prisma.dietType.create({
        data: {
            name: input.name,
            description: input.description ?? null,
        },
    });
    return getDietTypeById(created.diet_type_id);
}

export async function updateDietType(dietTypeId, input) {
    const dietType = await prisma.dietType.findUnique({
        where: {
            diet_type_id: dietTypeId
        }
    });
    if (!dietType) throw new AppError('Diet type not found', 404);

    if (input.name) {
        const dup = await prisma.dietType.findFirst({
            where: {
                diet_type_id: { not: dietTypeId },
                name: input.name,
            },
        });
        if (dup) throw new AppError('Diet type name already exists', 409);
    }
    await prisma.dietType.update({
        where: { diet_type_id: dietTypeId },
        data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
        },
    });
    return getDietTypeById(dietTypeId);
}

export async function deleteDietType(dietTypeId) {
    const dietType = await prisma.dietType.findUnique({
        where: {
            diet_type_id: dietTypeId
        },
        include: { _count: { select: { recipes: true, restaurants: true, health_profiles: true } } },
    });
    if (!dietType) throw new AppError('Diet type not found', 404);

    const { recipes: recipeCount, restaurants: restaurantCount, health_profiles: profileCount } = dietType._count;
    if (recipeCount > 0 || restaurantCount > 0 || profileCount > 0) {
        throw new AppError(
            `Không thể xóa chế độ ăn "${dietType.name}" vì đang được ${recipeCount} công thức, ${restaurantCount} quán ăn và ${profileCount} hồ sơ sức khỏe sử dụng.`,
            409,
        );
    }

    await prisma.dietType.delete({
        where: {
            diet_type_id: dietTypeId
        }
    });
    return { deletedId: dietTypeId };
}

// ==========================================
// 5. AI MODERATION QUEUE (AdminAiModerationTab)
// ==========================================
function withModerationReview(job) {
    const review = job.result?.review ?? null;
    return {
        ...job,
        targetType: job.postId ? 'POST' : 'COMMENT',
        reviewStatus: review?.status ?? (job.status === 'COMPLETED' ? 'PENDING_REVIEW' : 'PROCESSING'),
        reviewedBy: review?.reviewedBy ?? null,
        reviewedNote: review?.note ?? null,
        reviewedAt: review?.reviewedAt ?? null,
    };
}

export async function listModerationJobs(query) {
    let items = (await prisma.contentModerationJob.findMany()).map((job) => withModerationReview(job));
    if (query.reviewStatus) items = items.filter((j) => j.reviewStatus === query.reviewStatus);
    if (query.targetType) items = items.filter((j) => j.targetType === query.targetType);
    if (query.severity) items = items.filter((j) => j.result?.severity === query.severity);
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter(
            (j) =>
                (j.title ?? '').toLowerCase().includes(kw) ||
                j.content.toLowerCase().includes(kw) ||
                (j.result?.reasons ?? []).some((r) => String(r).toLowerCase().includes(kw)),
        );
    }
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const enriched = await Promise.all(items.map((job) => enrichModerationJob(job)));
    return paginate(enriched, query.page, query.limit);
}

export async function getModerationJobById(jobId) {
    const job = await prisma.contentModerationJob.findUnique({
        where: {
            id: jobId
        }
    });
    if (!job) throw new AppError('Moderation job not found', 404);
    return enrichModerationJob(withModerationReview(job));
}

export async function createModerationJob(input) {
    const job = await prisma.contentModerationJob.create({
        data: {
            userId: input.userId,
            postId: input.postId ?? null,
            commentId: input.commentId ?? null,
            contentVersion: 1,
            title: input.title ?? null,
            content: input.content,
            imageUrls: [],
            status: 'COMPLETED',
            applied: false,
            result: {
                flagged: true,
                severity: input.severity ?? null,
                confidence: input.confidence ?? null,
                categories: input.categories ?? [],
                reasons: input.reasons ?? [],
            },
        },
    });
    return enrichModerationJob(withModerationReview(job));
}

export async function reviewModerationJob(jobId, input, adminUserId) {
    const job = await prisma.contentModerationJob.findUnique({
        where: {
            id: jobId
        }
    });
    if (!job) throw new AppError('Moderation job not found', 404);

    const reviewStatus =
        input.decision === 'APPROVE' ? 'APPROVED' : input.decision === 'REMOVE' ? 'REMOVED' : 'ESCALATED';

    if (input.decision === 'APPROVE') {
        if (job.postId) {
            await prisma.post.update({
                where: { post_id: job.postId },
                data: { status: 'PUBLISHED' },
            });
        }
        if (job.commentId) {
            await prisma.comment.update({
                where: { comment_id: job.commentId },
                data: { status: 'ACTIVE', is_flagged_by_ai: false },
            });
        }
    } else if (input.decision === 'REMOVE') {
        if (job.postId) {
            await prisma.post.update({
                where: { post_id: job.postId },
                data: { status: 'HIDDEN' },
            });
        }
        if (job.commentId) {
            await prisma.comment.update({
                where: { comment_id: job.commentId },
                data: { status: 'HIDDEN' },
            });
        }
    }

    const result = {
        ...(job.result && typeof job.result === 'object' ? job.result : {}),
        review: {
            status: reviewStatus,
            reviewedBy: adminUserId,
            note: input.note ?? null,
            reviewedAt: new Date().toISOString(),
        },
    };

    const updated = await prisma.contentModerationJob.update({
        where: { id: jobId },
        data: { result, applied: input.decision !== 'ESCALATE' },
    });

    // Ground-truth accuracy signal for moderation AI: 1 = admin confirmed removal, 0 = admin restored content.
    if (input.decision === 'REMOVE' || input.decision === 'APPROVE') {
        const accuracyScore = input.decision === 'REMOVE' ? 1 : 0;
        const linkedLogId = Number(job.result?.aiLogId);
        if (Number.isInteger(linkedLogId) && linkedLogId > 0) {
            await prisma.aiLog.updateMany({
                where: { logId: linkedLogId, kind: 'AI' },
                data: { accuracyScore },
            });
        } else {
            const latestModerationLog = await prisma.aiLog.findFirst({
                where: {
                    kind: 'AI',
                    action: { in: FEATURE_ACTIONS.moderation },
                    accuracyScore: null,
                },
                orderBy: [{ createdAt: 'desc' }, { logId: 'desc' }],
            });
            if (latestModerationLog) {
                await prisma.aiLog.update({
                    where: { logId: latestModerationLog.logId },
                    data: { accuracyScore },
                });
            }
        }
    }

    await appendAiAuditLog({
        modelName: 'moderation-guard-v1',
        action: `ADMIN_REVIEW_${input.decision}`,
        status: 'RESOLVED_BY_ADMIN',
        kind: 'ADMIN',
        errorFeedback: input.note ?? `Admin reviewed moderation job ${jobId} -> ${input.decision}`,
    });

    return enrichModerationJob(withModerationReview(updated));
}

export async function deleteModerationJob(jobId) {
    const job = await prisma.contentModerationJob.findUnique({
        where: {
            id: jobId
        }
    });
    if (!job) throw new AppError('Moderation job not found', 404);
    await prisma.contentModerationJob.delete({
        where: {
            id: jobId
        }
    });
    return { deletedId: jobId };
}

// ==========================================
// 6. AI MONITOR - METRICS & LOGS (AdminAiMonitorTab)
// ==========================================
export async function getAiMonitorMetrics(filters = {}) {
    return queryAiMetrics(filters);
}

export async function listAiLogs(query) {
    const createdAt = {};
    if (query.dateFrom) createdAt.gte = new Date(`${query.dateFrom}T00:00:00+07:00`);
    if (query.dateTo) createdAt.lte = new Date(`${query.dateTo}T23:59:59.999+07:00`);

    const featureSpec = resolveFeatureFilter(query.feature ?? query.action);
    const actionWhere = featureSpec
        ? featureSpec.mode === 'in'
            ? { in: featureSpec.actions }
            : featureSpec.mode === 'notIn'
                ? { notIn: featureSpec.actions }
                : { contains: query.feature ?? query.action, mode: 'insensitive' }
        : undefined;

    const where = {
        ...(query.dateFrom || query.dateTo ? { createdAt } : {}),
        ...(query.kind ? { kind: query.kind } : {}),
        ...(query.modelName ? { modelName: { contains: query.modelName, mode: 'insensitive' } } : {}),
        ...(actionWhere ? { action: actionWhere } : {}),
        ...(query.status
            ? { status: ERROR_STATUSES.includes(query.status) ? { in: ERROR_STATUSES } : query.status }
            : {}),
        ...(query.search
            ? {
                  OR: [
                      { modelName: { contains: query.search, mode: 'insensitive' } },
                      { action: { contains: query.search, mode: 'insensitive' } },
                      { errorFeedback: { contains: query.search, mode: 'insensitive' } },
                  ],
              }
            : {}),
    };

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const [items, total] = await Promise.all([
        prisma.aiLog.findMany({
            where,
            orderBy: [{ createdAt: 'desc' }, { logId: 'desc' }],
            skip: (page - 1) * limit,
            take: limit,
        }),
        prisma.aiLog.count({ where }),
    ]);

    return {
        items,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        },
    };
}

export async function getAiLogById(logId) {
    const log = await prisma.aiLog.findUnique({
        where: {
            logId: logId
        }
    });
    if (!log) throw new AppError('AI log not found', 404);
    return log;
}

export async function createAiLog(input) {
    return appendAiAuditLog(input);
}

export async function updateAiLog(logId, input) {
    const log = await prisma.aiLog.findUnique({
        where: {
            logId: logId
        }
    });
    if (!log) throw new AppError('AI log not found', 404);
    return prisma.aiLog.update({
        where: { logId: logId },
        data: {
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.latencyMs !== undefined ? { latencyMs: input.latencyMs } : {}),
            ...(input.accuracyScore !== undefined ? { accuracyScore: input.accuracyScore } : {}),
            ...(input.errorFeedback !== undefined ? { errorFeedback: input.errorFeedback } : {}),
        },
    });
}

export async function deleteAiLog(logId) {
    const log = await prisma.aiLog.findUnique({
        where: {
            logId: logId
        }
    });
    if (!log) throw new AppError('AI log not found', 404);
    await prisma.aiLog.delete({
        where: {
            logId: logId
        }
    });
    // mockStore.aiLogs.splice(index, 1);
    return { deletedId: logId };
}

// ==========================================
// 7. AI MANAGEMENT - MODELS & GENERATIONS (AdminAi)
// ==========================================
// AI model configuration has no dedicated table in this schema. The read side is
// derived from the shared SQL metrics aggregation so model cards and KPI bar agree.
export async function listAiModels(filters = {}) {
    const { byModel } = await queryAiMetrics(filters);
    return byModel
        .map((entry) => ({
            id: entry.modelName,
            key: entry.modelName,
            modelName: entry.modelName,
            name: entry.modelName,
            totalRequests: entry.totalRequests,
            successCount: entry.successCount,
            warningCount: entry.warningCount,
            errorCount: entry.errorCount,
            successRate: entry.successRate,
            warningRate: entry.warningRate,
            errorRate: entry.errorRate,
            avgLatencyMs: entry.avgLatencyMs,
            p95LatencyMs: entry.p95LatencyMs,
            avgAccuracy: entry.avgAccuracy,
            accuracySampleCount: entry.accuracySampleCount,
            enabled: true,
            status: 'ACTIVE',
        }))
        .sort((a, b) => a.modelName.localeCompare(b.modelName));
}

export async function getAiModelById(modelId) {
    const models = await listAiModels();
    const model = models.find((m) => m.id === modelId || m.key === modelId);
    if (!model) throw new AppError('AI model configuration not found', 404);
    return model;
}

export async function createAiModel() {
    throw new AppError('AI model configuration is not persisted by this backend yet', 501);
}

export async function updateAiModel() {
    throw new AppError('AI model configuration is not persisted by this backend yet', 501);
}

export async function deleteAiModel() {
    throw new AppError('AI model configuration is not persisted by this backend yet', 501);
}

export async function listAiGenerations(query) {
    let items = await prisma.aiGeneration.findMany();
    if (query.type) items = items.filter((g) => g.type === query.type);
    if (query.status) items = items.filter((g) => g.status === query.status);
    if (query.userId) items = items.filter((g) => g.userId === query.userId);
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter(
            (g) =>
                g.modelName.toLowerCase().includes(kw) ||
                JSON.stringify(g.requestPayload).toLowerCase().includes(kw),
        );
    }
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const enriched = await Promise.all(
        items.map(async (g) => ({
            ...g,
            user: await getMemberSummary(g.userId),
        })),
    );
    return paginate(enriched, query.page, query.limit);
}

export async function deleteAiGeneration(genId) {
    const generation = await prisma.aiGeneration.findUnique({ where: { id: genId } });
    if (!generation) throw new AppError('AI generation record not found', 404);
    await prisma.aiGeneration.delete({ where: { id: genId } });
    return { deletedId: genId };
}

// ==========================================
// 8. REPORTS CRUD (AdminReportsTab)
// ==========================================
export async function listReports(query) {
    let items = await prisma.report.findMany();
    if (query.status) items = items.filter((r) => r.status === query.status);
    if (query.targetType === 'POST') items = items.filter((r) => Boolean(r.post_id));
    if (query.targetType === 'COMMENT') items = items.filter((r) => Boolean(r.comment_id));
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter((r) => r.reason.toLowerCase().includes(kw));
    }
    items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const enriched = await Promise.all(items.map((report) => enrichReport(report)));
    return paginate(enriched, query.page, query.limit);
}

export async function getReportById(reportId) {
    const report = await prisma.report.findUnique({ where: { report_id: reportId } });
    if (!report) throw new AppError('Report not found', 404);
    return enrichReport(report);
}

export async function createReport(input) {
    const reporter = await prisma.user.findUnique({ where: { user_id: input.reporter_id } });
    if (!reporter) throw new AppError('Reporter user not found', 404);
    if (input.post_id) {
        const post = await prisma.post.findUnique({ where: { post_id: input.post_id, deleted_at: null } });
        if (!post) throw new AppError('Target post not found', 404);
    }
    if (input.comment_id) {
        const comment = await prisma.comment.findUnique({ where: { comment_id: input.comment_id, deleted_at: null } });
        if (!comment) throw new AppError('Target comment not found', 404);
    }

    const report = await prisma.report.create({
        data: {
            reporter_id: input.reporter_id,
            post_id: input.post_id ?? null,
            comment_id: input.comment_id ?? null,
            reason: input.reason,
            status: 'PENDING',
        },
    });
    return enrichReport(report);
}

export async function updateReport(reportId, input) {
    const report = await prisma.report.findUnique({ where: { report_id: reportId } });
    if (!report) throw new AppError('Report not found', 404);

    if (input.actionOnTarget && input.actionOnTarget !== 'NONE') {
        const post = report.post_id
            ? await prisma.post.findUnique({ where: { post_id: report.post_id } })
            : null;
        const comment = report.comment_id
            ? await prisma.comment.findUnique({ where: { comment_id: report.comment_id } })
            : null;

        if (input.actionOnTarget === 'HIDE_CONTENT') {
            if (post) {
                await prisma.post.update({ where: { post_id: post.post_id }, data: { status: 'HIDDEN' } });
            }
            if (comment) {
                await prisma.comment.update({ where: { comment_id: comment.comment_id }, data: { status: 'HIDDEN' } });
            }
        } else if (input.actionOnTarget === 'DELETE_CONTENT') {
            const now = new Date();
            if (post) {
                await prisma.post.update({ where: { post_id: post.post_id }, data: { status: 'HIDDEN', deleted_at: now } });
            }
            if (comment) {
                await prisma.comment.update({ where: { comment_id: comment.comment_id }, data: { status: 'DELETED', deleted_at: now } });
            }
        } else if (input.actionOnTarget === 'SUSPEND_AUTHOR') {
            const authorId = post?.author_id ?? comment?.user_id;
            if (authorId) {
                const author = await prisma.user.findUnique({ where: { user_id: authorId } });
                if (author && author.role !== ROLES.ADMIN) {
                    await prisma.user.update({ where: { user_id: authorId }, data: { status: 'SUSPENDED' } });
                }
            }
        }
    }

    const nextStatus =
        input.status ??
        (input.actionOnTarget && input.actionOnTarget !== 'NONE' ? 'RESOLVED' : undefined);

    const updated = await prisma.report.update({
        where: { report_id: reportId },
        data: {
            ...(nextStatus !== undefined ? { status: nextStatus } : {}),
        },
    });
    return enrichReport(updated);
}

export async function deleteReport(reportId) {
    const report = await prisma.report.findUnique({ where: { report_id: reportId } });
    if (!report) throw new AppError('Report not found', 404);
    await prisma.report.delete({ where: { report_id: reportId } });
    return { deletedId: reportId };
}

// ==========================================
// 9. SYSTEM HEALTH & AI INTERVENTION
// ==========================================
export async function getSystemHealth() {
    let database = 'connected';
    try {
        await prisma.$queryRaw`SELECT 1`;
    } catch {
        database = 'unreachable';
    }
    return {
        status: database === 'connected' ? 'healthy' : 'degraded',
        database,
        services: [
            { name: 'API', status: 'healthy' },
            { name: 'Database', status: database === 'connected' ? 'healthy' : 'unreachable' },
        ],
        timestamp: new Date().toISOString(),
    };
}

export async function interveneAi(input = {}) {
    const targetLogId = Number(input.logId);
    if (Number.isInteger(targetLogId) && targetLogId > 0) {
        // Human correction means the original AI execution output was incorrect (accuracy = 0).
        await prisma.aiLog.updateMany({
            where: { logId: targetLogId, kind: 'AI' },
            data: { accuracyScore: 0 },
        });
    }
    return appendAiAuditLog({
        modelName: input.modelName ?? 'system',
        action: input.action
            ? `ADMIN_INTERVENTION_${String(input.action).toUpperCase()}`
            : 'ADMIN_INTERVENTION',
        status: 'RESOLVED_BY_ADMIN',
        kind: 'ADMIN',
        errorFeedback: input.note ?? null,
    });
}


