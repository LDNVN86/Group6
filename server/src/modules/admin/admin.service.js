import { AppError } from '../../middleware/error.middleware.js';
import { ROLES } from '../../middleware/rbac.middleware.js';
import { mockStore, resetMockStore } from './admin.mock.data.js';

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

function getMemberSummary(userId) {
    const user = mockStore.members.find((m) => m.user_id === userId);
    if (!user) return null;
    return {
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        status: user.status,
    };
}

function enrichPost(post) {
    const author = getMemberSummary(post.author_id);
    const categories = (post.category_ids ?? [])
        .map((cid) => mockStore.categories.find((c) => c.category_id === cid))
        .filter(Boolean)
        .map((c) => ({ category_id: c.category_id, name: c.name }));
    const commentsCount = mockStore.comments.filter((c) => c.post_id === post.post_id && !c.deleted_at).length;
    const reportsCount = mockStore.reports.filter((r) => r.post_id === post.post_id).length;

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

function enrichComment(comment) {
    const user = getMemberSummary(comment.user_id);
    const post = mockStore.posts.find((p) => p.post_id === comment.post_id);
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

function enrichMember(member) {
    const memberPosts = mockStore.posts.filter((p) => p.author_id === member.user_id && !p.deleted_at);
    const memberComments = mockStore.comments.filter((c) => c.user_id === member.user_id && !c.deleted_at);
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

function enrichModerationJob(job) {
    const user = getMemberSummary(job.userId);
    const reviewer = job.reviewedBy ? getMemberSummary(job.reviewedBy) : null;
    const post = job.postId ? mockStore.posts.find((p) => p.post_id === job.postId) : null;
    const comment = job.commentId ? mockStore.comments.find((c) => c.comment_id === job.commentId) : null;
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

function enrichReport(report) {
    const reporter = getMemberSummary(report.reporter_id);
    const post = report.post_id ? mockStore.posts.find((p) => p.post_id === report.post_id) : null;
    const comment = report.comment_id ? mockStore.comments.find((c) => c.comment_id === report.comment_id) : null;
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

function appendAiAuditLog({ modelName, action, status = 'SUCCESS', latencyMs = 0, accuracyScore = 1, errorFeedback = null }) {
    const log = {
        logId: mockStore.counters.aiLog++,
        modelName,
        action,
        status,
        latencyMs,
        accuracyScore,
        errorFeedback,
        createdAt: new Date().toISOString(),
    };
    mockStore.aiLogs.unshift(log);
    return log;
}

// ==========================================
// 0. DASHBOARD & MOCK RESET
// ==========================================
export async function getDashboardOverview() {
    const activeMembers = mockStore.members.filter((m) => !m.deleted_at);
    const activePosts = mockStore.posts.filter((p) => !p.deleted_at);
    const activeComments = mockStore.comments.filter((c) => !c.deleted_at);

    const totalAiLogs = mockStore.aiLogs.length;
    const errorAiLogs = mockStore.aiLogs.filter((l) => l.status === 'ERROR').length;
    const avgModelAccuracy =
        mockStore.aiModels.length > 0
            ? Number((mockStore.aiModels.reduce((sum, m) => sum + m.accuracy, 0) / mockStore.aiModels.length).toFixed(2))
            : 0;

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
            totalCategories: mockStore.categories.length,
            totalDietTypes: mockStore.dietTypes.length,
            pendingModerationJobs: mockStore.moderationJobs.filter((j) => j.reviewStatus === 'PENDING_REVIEW').length,
            pendingReports: mockStore.reports.filter((r) => r.status === 'PENDING' || r.status === 'REVIEWING').length,
            activeAiModels: mockStore.aiModels.filter((m) => m.enabled && m.status === 'ACTIVE').length,
            totalAiModels: mockStore.aiModels.length,
            aiTotalLogs: totalAiLogs,
            aiErrorRate: totalAiLogs > 0 ? Number(((errorAiLogs / totalAiLogs) * 100).toFixed(2)) : 0,
            aiAverageAccuracy: avgModelAccuracy,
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
                PENDING: mockStore.reports.filter((r) => r.status === 'PENDING').length,
                REVIEWING: mockStore.reports.filter((r) => r.status === 'REVIEWING').length,
                RESOLVED: mockStore.reports.filter((r) => r.status === 'RESOLVED').length,
                DISMISSED: mockStore.reports.filter((r) => r.status === 'DISMISSED').length,
            },
            aiAccuracyByModel: mockStore.aiModels.map((m) => ({
                id: m.id,
                key: m.key,
                name: m.name,
                accuracy: m.accuracy,
                status: m.status,
                enabled: m.enabled,
            })),
        },
        recentActivities: {
            latestPosts: activePosts.slice(0, 5).map(enrichPost),
            pendingModerations: mockStore.moderationJobs
                .filter((j) => j.reviewStatus === 'PENDING_REVIEW')
                .slice(0, 5)
                .map(enrichModerationJob),
            pendingReports: mockStore.reports
                .filter((r) => r.status === 'PENDING' || r.status === 'REVIEWING')
                .slice(0, 5)
                .map(enrichReport),
            latestAiLogs: mockStore.aiLogs.slice(0, 5),
        },
    };
}

export async function resetAllMockData() {
    resetMockStore();
    return {
        reset: true,
        timestamp: new Date().toISOString(),
    };
}

// ==========================================
// 1. MEMBERS CRUD (AdminMembersTab)
// ==========================================
export async function listMembers(query) {
    let items = mockStore.members.filter((m) => (query.includeDeleted ? true : !m.deleted_at));

    if (query.role !== undefined) {
        items = items.filter((m) => m.role === query.role);
    }
    if (query.status) {
        items = items.filter((m) => m.status === query.status);
    }
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter(
            (m) => m.full_name.toLowerCase().includes(kw) || m.email.toLowerCase().includes(kw),
        );
    }

    const enriched = items
        .slice()
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map(enrichMember);
    return paginate(enriched, query.page, query.limit);
}

export async function listFilteredMembers(query) {
    let items = mockStore.members.filter((m) => (query.includeDeleted ? true : !m.deleted_at));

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

    const enriched = items
        .slice()
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map(enrichMember);

    return paginate(enriched, query.page, query.limit);
}

export async function getMemberById(memberId) {
    const member = mockStore.members.find((m) => m.user_id === memberId && !m.deleted_at);
    if (!member) {
        throw new AppError('Member not found', 404);
    }
    const posts = mockStore.posts.filter((p) => p.author_id === memberId && !p.deleted_at).map(enrichPost);
    const comments = mockStore.comments.filter((c) => c.user_id === memberId && !c.deleted_at).map(enrichComment);
    return {
        ...enrichMember(member),
        posts,
        comments,
    };
}

export async function getMemberPosts(memberId, query) {
    const member = mockStore.members.find((m) => m.user_id === memberId && !m.deleted_at);
    if (!member) {
        throw new AppError('Member not found', 404);
    }
    let items = mockStore.posts.filter((p) => p.author_id === memberId && !p.deleted_at);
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
    return paginate(items.map(enrichPost), query.page, query.limit);
}

export async function createMember(input) {
    const exists = mockStore.members.find(
        (m) => m.email.toLowerCase() === input.email.toLowerCase() && !m.deleted_at,
    );
    if (exists) {
        throw new AppError('Email already exists', 409);
    }
    const newMember = {
        user_id: mockStore.counters.member++,
        email: input.email.toLowerCase(),
        full_name: input.full_name,
        role: input.role,
        status: input.status,
        deleted_at: null,
        created_at: new Date().toISOString(),
    };
    mockStore.members.unshift(newMember);
    return enrichMember(newMember);
}

export async function updateMember(memberId, input, actorUserId) {
    const member = mockStore.members.find((m) => m.user_id === memberId && !m.deleted_at);
    if (!member) {
        throw new AppError('Member not found', 404);
    }
    if (memberId === actorUserId && input.status && input.status !== 'ACTIVE') {
        throw new AppError('Cannot suspend or deactivate your own admin account', 400);
    }
    if (input.email) {
        const duplicate = mockStore.members.find(
            (m) => m.user_id !== memberId && !m.deleted_at && m.email.toLowerCase() === input.email.toLowerCase(),
        );
        if (duplicate) {
            throw new AppError('Email already exists', 409);
        }
        member.email = input.email.toLowerCase();
    }
    if (input.full_name !== undefined) member.full_name = input.full_name;
    if (input.role !== undefined) member.role = input.role;
    if (input.status !== undefined) member.status = input.status;
    return enrichMember(member);
}

export async function deleteMember(memberId, hard, actorUserId) {
    if (memberId === actorUserId) {
        throw new AppError('Cannot delete your own admin account', 400);
    }
    const index = mockStore.members.findIndex((m) => m.user_id === memberId && !m.deleted_at);
    if (index === -1) {
        throw new AppError('Member not found', 404);
    }
    if (hard) {
        mockStore.members.splice(index, 1);
    } else {
        mockStore.members[index].deleted_at = new Date().toISOString();
        mockStore.members[index].status = 'INACTIVE';
    }
    return { deletedId: memberId, hard };
}

// ==========================================
// 2. POSTS (BLOGS & VIDEOS) CRUD (AdminPostsTab)
// ==========================================
export async function listPosts(query) {
    let items = mockStore.posts.filter((p) => (query.includeDeleted ? true : !p.deleted_at));

    if (query.type) {
        items = items.filter((p) => p.post_type === query.type);
    }
    if (query.status) {
        items = items.filter((p) => p.status === query.status);
    }
    if (query.author_id) {
        items = items.filter((p) => p.author_id === query.author_id);
    }
    if (query.category_id) {
        items = items.filter((p) => (p.category_ids ?? []).includes(query.category_id));
    }
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter((p) => {
            const title = p.blog?.title ?? p.video?.title ?? '';
            const content = p.blog?.content ?? p.video?.transcript ?? '';
            return title.toLowerCase().includes(kw) || content.toLowerCase().includes(kw);
        });
    }

    const enriched = items
        .slice()
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map(enrichPost);
    return paginate(enriched, query.page, query.limit);
}

export async function listFilteredPosts(query) {
    let items = mockStore.posts.filter((p) => (query.includeDeleted ? true : !p.deleted_at));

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

    // Filter by post_categories (category_id must be in the post's category_ids array)
    if (query.post_categories !== undefined) {
        items = items.filter((p) => (p.category_ids ?? []).includes(query.post_categories));
    }

    const enriched = items
        .slice()
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map(enrichPost);

    return paginate(enriched, query.page, query.limit);
}

export async function getPostById(postId) {
    const post = mockStore.posts.find((p) => p.post_id === postId && !p.deleted_at);
    if (!post) {
        throw new AppError('Post not found', 404);
    }
    const comments = mockStore.comments.filter((c) => c.post_id === postId && !c.deleted_at).map(enrichComment);
    const reports = mockStore.reports.filter((r) => r.post_id === postId).map(enrichReport);
    return {
        ...enrichPost(post),
        comments,
        reports,
    };
}

export async function createPost(input) {
    const author = mockStore.members.find((m) => m.user_id === input.author_id && !m.deleted_at);
    if (!author) {
        throw new AppError('Author not found', 404);
    }
    const postId = mockStore.counters.post++;
    const newPost = {
        post_id: postId,
        author_id: input.author_id,
        post_type: input.post_type,
        status: input.status,
        moderationVersion: 1,
        deleted_at: null,
        created_at: new Date().toISOString(),
        category_ids: input.category_ids ?? [],
        votes_count: 0,
        blog:
            input.post_type === 'BLOG'
                ? {
                    post_id: postId,
                    title: input.title,
                    content: input.content,
                    attached_video_id: null,
                }
                : null,
        video:
            input.post_type === 'VIDEO'
                ? {
                    post_id: postId,
                    title: input.title,
                    video_url: input.video_url,
                    thumbnail_url: input.thumbnail_url ?? null,
                    duration: input.duration ?? 0,
                    transcript: input.transcript ?? null,
                }
                : null,
    };
    mockStore.posts.unshift(newPost);
    return enrichPost(newPost);
}

export async function updatePost(postId, input) {
    const post = mockStore.posts.find((p) => p.post_id === postId && !p.deleted_at);
    if (!post) {
        throw new AppError('Post not found', 404);
    }
    if (input.status !== undefined) post.status = input.status;
    if (input.category_ids !== undefined) post.category_ids = input.category_ids;
    if (post.post_type === 'BLOG' && post.blog) {
        if (input.title !== undefined) post.blog.title = input.title;
        if (input.content !== undefined) post.blog.content = input.content;
    }
    if (post.post_type === 'VIDEO' && post.video) {
        if (input.title !== undefined) post.video.title = input.title;
        if (input.video_url !== undefined) post.video.video_url = input.video_url;
        if (input.thumbnail_url !== undefined) post.video.thumbnail_url = input.thumbnail_url;
        if (input.duration !== undefined) post.video.duration = input.duration;
        if (input.transcript !== undefined) post.video.transcript = input.transcript;
    }
    post.moderationVersion += 1;
    return enrichPost(post);
}

export async function deletePost(postId, hard) {
    const index = mockStore.posts.findIndex((p) => p.post_id === postId && !p.deleted_at);
    if (index === -1) {
        throw new AppError('Post not found', 404);
    }
    if (hard) {
        mockStore.posts.splice(index, 1);
    } else {
        mockStore.posts[index].deleted_at = new Date().toISOString();
        mockStore.posts[index].status = 'HIDDEN';
    }
    return { deletedId: postId, hard };
}

// ==========================================
// 3. COMMENTS CRUD (AdminCommentsTab)
// ==========================================
export async function listComments(query) {
    let items = mockStore.comments.filter((c) => !c.deleted_at);
    if (query.post_id) items = items.filter((c) => c.post_id === query.post_id);
    if (query.user_id) items = items.filter((c) => c.user_id === query.user_id);
    if (query.status) items = items.filter((c) => c.status === query.status);
    if (query.is_flagged_by_ai !== undefined) {
        items = items.filter((c) => Boolean(c.is_flagged_by_ai) === query.is_flagged_by_ai);
    }
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter((c) => c.content.toLowerCase().includes(kw));
    }
    const enriched = items
        .slice()
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map(enrichComment);
    return paginate(enriched, query.page, query.limit);
}

export async function listFilteredComments(query) {
    let items = mockStore.comments.filter((c) => !c.deleted_at);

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

    const enriched = items
        .slice()
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map(enrichComment);

    return paginate(enriched, query.page, query.limit);
}

export async function getCommentById(commentId) {
    const comment = mockStore.comments.find((c) => c.comment_id === commentId && !c.deleted_at);
    if (!comment) {
        throw new AppError('Comment not found', 404);
    }
    return enrichComment(comment);
}

export async function createComment(input) {
    const post = mockStore.posts.find((p) => p.post_id === input.post_id && !p.deleted_at);
    if (!post) throw new AppError('Post not found', 404);
    const user = mockStore.members.find((m) => m.user_id === input.user_id && !m.deleted_at);
    if (!user) throw new AppError('User not found', 404);

    const comment = {
        comment_id: mockStore.counters.comment++,
        post_id: input.post_id,
        user_id: input.user_id,
        content: input.content,
        is_flagged_by_ai: input.is_flagged_by_ai,
        status: input.status,
        moderationVersion: 1,
        deleted_at: null,
        created_at: new Date().toISOString(),
    };
    mockStore.comments.unshift(comment);
    return enrichComment(comment);
}

export async function updateComment(commentId, input) {
    const comment = mockStore.comments.find((c) => c.comment_id === commentId && !c.deleted_at);
    if (!comment) {
        throw new AppError('Comment not found', 404);
    }
    if (input.content !== undefined) comment.content = input.content;
    if (input.status !== undefined) comment.status = input.status;
    if (input.is_flagged_by_ai !== undefined) comment.is_flagged_by_ai = input.is_flagged_by_ai;
    comment.moderationVersion += 1;
    return enrichComment(comment);
}

export async function deleteComment(commentId, hard) {
    const index = mockStore.comments.findIndex((c) => c.comment_id === commentId && !c.deleted_at);
    if (index === -1) {
        throw new AppError('Comment not found', 404);
    }
    if (hard) {
        mockStore.comments.splice(index, 1);
    } else {
        mockStore.comments[index].deleted_at = new Date().toISOString();
        mockStore.comments[index].status = 'DELETED';
    }
    return { deletedId: commentId, hard };
}

// ==========================================
// 4. CATEGORIES & DIET TYPES CRUD (AdminCategoriesTab)
// ==========================================
export async function listCategories(query) {
    let items = mockStore.categories.slice();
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
                post_categories: mockStore.posts.filter((p) => !p.deleted_at && (p.category_ids ?? []).includes(c.category_id))
                    .length,
                recipes: c.recipe_count ?? 0,
            },
        }));
}

export async function getCategoryById(categoryId) {
    const category = mockStore.categories.find((c) => c.category_id === categoryId);
    if (!category) throw new AppError('Category not found', 404);
    return {
        category_id: category.category_id,
        name: category.name,
        _count: {
            post_categories: mockStore.posts.filter(
                (p) => !p.deleted_at && (p.category_ids ?? []).includes(category.category_id),
            ).length,
            recipes: category.recipe_count ?? 0,
        },
    };
}

export async function createCategory(input) {
    const dup = mockStore.categories.find((c) => c.name.toLowerCase() === input.name.toLowerCase());
    if (dup) throw new AppError('Category name already exists', 409);

    const created = {
        category_id: mockStore.counters.category++,
        name: input.name,
        recipe_count: 0,
    };
    mockStore.categories.push(created);
    return getCategoryById(created.category_id);
}

export async function updateCategory(categoryId, input) {
    const category = mockStore.categories.find((c) => c.category_id === categoryId);
    if (!category) throw new AppError('Category not found', 404);

    const dup = mockStore.categories.find(
        (c) => c.category_id !== categoryId && c.name.toLowerCase() === input.name.toLowerCase(),
    );
    if (dup) throw new AppError('Category name already exists', 409);

    category.name = input.name;
    return getCategoryById(categoryId);
}

export async function deleteCategory(categoryId) {
    const index = mockStore.categories.findIndex((c) => c.category_id === categoryId);
    if (index === -1) throw new AppError('Category not found', 404);
    mockStore.categories.splice(index, 1);
    // Detach from mock posts
    mockStore.posts.forEach((p) => {
        if (p.category_ids) {
            p.category_ids = p.category_ids.filter((id) => id !== categoryId);
        }
    });
    return { deletedId: categoryId };
}

export async function listDietTypes(query) {
    let items = mockStore.dietTypes.slice();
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
                recipes: d.recipe_count ?? 0,
                restaurants: d.restaurant_count ?? 0,
            },
        }));
}

export async function getDietTypeById(dietTypeId) {
    const dietType = mockStore.dietTypes.find((d) => d.diet_type_id === dietTypeId);
    if (!dietType) throw new AppError('Diet type not found', 404);
    return {
        diet_type_id: dietType.diet_type_id,
        name: dietType.name,
        description: dietType.description ?? null,
        _count: {
            recipes: dietType.recipe_count ?? 0,
            restaurants: dietType.restaurant_count ?? 0,
        },
    };
}

export async function createDietType(input) {
    const dup = mockStore.dietTypes.find((d) => d.name.toLowerCase() === input.name.toLowerCase());
    if (dup) throw new AppError('Diet type name already exists', 409);

    const created = {
        diet_type_id: mockStore.counters.dietType++,
        name: input.name,
        description: input.description ?? null,
        recipe_count: 0,
        restaurant_count: 0,
    };
    mockStore.dietTypes.push(created);
    return getDietTypeById(created.diet_type_id);
}

export async function updateDietType(dietTypeId, input) {
    const dietType = mockStore.dietTypes.find((d) => d.diet_type_id === dietTypeId);
    if (!dietType) throw new AppError('Diet type not found', 404);

    if (input.name) {
        const dup = mockStore.dietTypes.find(
            (d) => d.diet_type_id !== dietTypeId && d.name.toLowerCase() === input.name.toLowerCase(),
        );
        if (dup) throw new AppError('Diet type name already exists', 409);
        dietType.name = input.name;
    }
    if (input.description !== undefined) {
        dietType.description = input.description;
    }
    return getDietTypeById(dietTypeId);
}

export async function deleteDietType(dietTypeId) {
    const index = mockStore.dietTypes.findIndex((d) => d.diet_type_id === dietTypeId);
    if (index === -1) throw new AppError('Diet type not found', 404);
    mockStore.dietTypes.splice(index, 1);
    return { deletedId: dietTypeId };
}

// ==========================================
// 5. AI MODERATION QUEUE (AdminAiModerationTab)
// ==========================================
export async function listModerationJobs(query) {
    let items = mockStore.moderationJobs.slice();
    if (query.reviewStatus) items = items.filter((j) => j.reviewStatus === query.reviewStatus);
    if (query.targetType) items = items.filter((j) => j.targetType === query.targetType);
    if (query.severity) items = items.filter((j) => j.result?.severity === query.severity);
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter(
            (j) =>
                (j.title ?? '').toLowerCase().includes(kw) ||
                j.content.toLowerCase().includes(kw) ||
                (j.result?.reasons ?? []).some((r) => r.toLowerCase().includes(kw)),
        );
    }
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return paginate(items.map(enrichModerationJob), query.page, query.limit);
}

export async function getModerationJobById(jobId) {
    const job = mockStore.moderationJobs.find((j) => j.id === jobId);
    if (!job) throw new AppError('Moderation job not found', 404);
    return enrichModerationJob(job);
}

export async function createModerationJob(input) {
    const now = new Date().toISOString();
    const job = {
        id: `mod-job-${mockStore.counters.moderation++}`,
        userId: input.userId,
        postId: input.postId ?? null,
        commentId: input.commentId ?? null,
        targetType: input.postId ? 'POST' : 'COMMENT',
        contentVersion: 1,
        title: input.title ?? null,
        content: input.content,
        imageUrls: [],
        status: 'COMPLETED',
        reviewStatus: 'PENDING_REVIEW',
        reviewedBy: null,
        reviewedNote: null,
        reviewedAt: null,
        applied: false,
        result: {
            flagged: true,
            severity: input.severity,
            confidence: input.confidence,
            categories: input.categories,
            reasons: input.reasons,
        },
        createdAt: now,
        updatedAt: now,
    };
    mockStore.moderationJobs.unshift(job);
    return enrichModerationJob(job);
}

export async function reviewModerationJob(jobId, input, adminUserId) {
    const job = mockStore.moderationJobs.find((j) => j.id === jobId);
    if (!job) throw new AppError('Moderation job not found', 404);

    const now = new Date().toISOString();
    job.reviewedBy = adminUserId;
    job.reviewedNote = input.note ?? null;
    job.reviewedAt = now;
    job.updatedAt = now;

    if (input.decision === 'APPROVE') {
        job.reviewStatus = 'APPROVED';
        job.applied = true;
        if (job.postId) {
            const post = mockStore.posts.find((p) => p.post_id === job.postId);
            if (post) post.status = 'PUBLISHED';
        }
        if (job.commentId) {
            const comment = mockStore.comments.find((c) => c.comment_id === job.commentId);
            if (comment) {
                comment.status = 'ACTIVE';
                comment.is_flagged_by_ai = false;
            }
        }
    } else if (input.decision === 'REMOVE') {
        job.reviewStatus = 'REMOVED';
        job.applied = true;
        if (job.postId) {
            const post = mockStore.posts.find((p) => p.post_id === job.postId);
            if (post) post.status = 'HIDDEN';
        }
        if (job.commentId) {
            const comment = mockStore.comments.find((c) => c.comment_id === job.commentId);
            if (comment) comment.status = 'HIDDEN';
        }
    } else {
        job.reviewStatus = 'ESCALATED';
        job.applied = false;
    }

    appendAiAuditLog({
        modelName: 'moderation-guard-v1',
        action: `ADMIN_REVIEW_${input.decision}`,
        status: 'SUCCESS',
        latencyMs: 0,
        accuracyScore: input.decision === 'REMOVE' ? 1 : 0,
        errorFeedback: input.note ?? `Admin reviewed moderation job ${job.id} -> ${input.decision}`,
    });

    return enrichModerationJob(job);
}

export async function deleteModerationJob(jobId) {
    const index = mockStore.moderationJobs.findIndex((j) => j.id === jobId);
    if (index === -1) throw new AppError('Moderation job not found', 404);
    mockStore.moderationJobs.splice(index, 1);
    return { deletedId: jobId };
}

// ==========================================
// 6. AI MONITOR - METRICS & LOGS (AdminAiMonitorTab)
// ==========================================
export async function getAiMonitorMetrics() {
    const logs = mockStore.aiLogs;
    const totalRequests = logs.length;
    const successCount = logs.filter((l) => l.status === 'SUCCESS').length;
    const warningCount = logs.filter((l) => l.status === 'WARNING').length;
    const errorCount = logs.filter((l) => l.status === 'ERROR').length;
    const avgLatencyMs =
        totalRequests > 0 ? Math.round(logs.reduce((acc, l) => acc + (l.latencyMs ?? 0), 0) / totalRequests) : 0;
    const avgAccuracy =
        totalRequests > 0
            ? Number(((logs.reduce((acc, l) => acc + (l.accuracyScore ?? 0), 0) / totalRequests) * 100).toFixed(2))
            : 0;

    const byModelMap = new Map();
    for (const log of logs) {
        const entry = byModelMap.get(log.modelName) ?? {
            modelName: log.modelName,
            total: 0,
            success: 0,
            warning: 0,
            error: 0,
            latencySum: 0,
            accuracySum: 0,
        };
        entry.total += 1;
        if (log.status === 'SUCCESS') entry.success += 1;
        if (log.status === 'WARNING') entry.warning += 1;
        if (log.status === 'ERROR') entry.error += 1;
        entry.latencySum += log.latencyMs ?? 0;
        entry.accuracySum += log.accuracyScore ?? 0;
        byModelMap.set(log.modelName, entry);
    }

    const byModel = Array.from(byModelMap.values()).map((entry) => ({
        modelName: entry.modelName,
        totalRequests: entry.total,
        successCount: entry.success,
        warningCount: entry.warning,
        errorCount: entry.error,
        successRate: Number(((entry.success / entry.total) * 100).toFixed(2)),
        avgLatencyMs: Math.round(entry.latencySum / entry.total),
        avgAccuracy: Number(((entry.accuracySum / entry.total) * 100).toFixed(2)),
    }));

    return {
        summary: {
            totalRequests,
            successCount,
            warningCount,
            errorCount,
            successRate: totalRequests > 0 ? Number(((successCount / totalRequests) * 100).toFixed(2)) : 0,
            errorRate: totalRequests > 0 ? Number(((errorCount / totalRequests) * 100).toFixed(2)) : 0,
            avgLatencyMs,
            avgAccuracy,
        },
        byModel,
    };
}

export async function listAiLogs(query) {
    let items = mockStore.aiLogs.slice();
    if (query.modelName) {
        const kw = query.modelName.toLowerCase();
        items = items.filter((l) => l.modelName.toLowerCase().includes(kw));
    }
    if (query.action) {
        const kw = query.action.toLowerCase();
        items = items.filter((l) => l.action.toLowerCase().includes(kw));
    }
    if (query.status) {
        items = items.filter((l) => l.status === query.status);
    }
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter(
            (l) =>
                l.modelName.toLowerCase().includes(kw) ||
                l.action.toLowerCase().includes(kw) ||
                (l.errorFeedback ?? '').toLowerCase().includes(kw),
        );
    }
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return paginate(items, query.page, query.limit);
}

export async function getAiLogById(logId) {
    const log = mockStore.aiLogs.find((l) => l.logId === logId);
    if (!log) throw new AppError('AI log not found', 404);
    return log;
}

export async function createAiLog(input) {
    return appendAiAuditLog(input);
}

export async function updateAiLog(logId, input) {
    const log = mockStore.aiLogs.find((l) => l.logId === logId);
    if (!log) throw new AppError('AI log not found', 404);
    if (input.status !== undefined) log.status = input.status;
    if (input.accuracyScore !== undefined) log.accuracyScore = input.accuracyScore;
    if (input.errorFeedback !== undefined) log.errorFeedback = input.errorFeedback;
    return log;
}

export async function deleteAiLog(logId) {
    const index = mockStore.aiLogs.findIndex((l) => l.logId === logId);
    if (index === -1) throw new AppError('AI log not found', 404);
    mockStore.aiLogs.splice(index, 1);
    return { deletedId: logId };
}

// ==========================================
// 7. AI MANAGEMENT - MODELS & GENERATIONS (AdminAi)
// ==========================================
export async function listAiModels() {
    return mockStore.aiModels.slice();
}

export async function getAiModelById(modelId) {
    const model = mockStore.aiModels.find((m) => m.id === modelId || m.key === modelId);
    if (!model) throw new AppError('AI model configuration not found', 404);
    return model;
}

export async function createAiModel(input) {
    const dup = mockStore.aiModels.find((m) => m.key.toLowerCase() === input.key.toLowerCase());
    if (dup) throw new AppError('AI model key already exists', 409);

    const model = {
        id: `model-${mockStore.counters.aiModel++}`,
        ...input,
        updatedAt: new Date().toISOString(),
    };
    mockStore.aiModels.push(model);
    appendAiAuditLog({
        modelName: model.modelName,
        action: 'ADMIN_CREATE_MODEL',
        status: 'SUCCESS',
        errorFeedback: `Registered AI model ${model.name} (${model.key})`,
    });
    return model;
}

export async function updateAiModel(modelId, input) {
    const model = mockStore.aiModels.find((m) => m.id === modelId || m.key === modelId);
    if (!model) throw new AppError('AI model configuration not found', 404);

    Object.entries(input).forEach(([key, value]) => {
        if (value !== undefined) {
            model[key] = value;
        }
    });
    model.updatedAt = new Date().toISOString();

    appendAiAuditLog({
        modelName: model.modelName,
        action: 'ADMIN_INTERVENTION_UPDATE_MODEL',
        status: 'SUCCESS',
        errorFeedback: input.lastInterventionNote ?? `Updated configuration for ${model.name}`,
    });

    return model;
}

export async function deleteAiModel(modelId) {
    const index = mockStore.aiModels.findIndex((m) => m.id === modelId || m.key === modelId);
    if (index === -1) throw new AppError('AI model configuration not found', 404);
    const [removed] = mockStore.aiModels.splice(index, 1);
    return { deletedId: removed.id };
}

export async function listAiGenerations(query) {
    let items = mockStore.aiGenerations.slice();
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
    const enriched = items.map((g) => ({
        ...g,
        user: getMemberSummary(g.userId),
    }));
    return paginate(enriched, query.page, query.limit);
}

export async function deleteAiGeneration(genId) {
    const index = mockStore.aiGenerations.findIndex((g) => g.id === genId);
    if (index === -1) throw new AppError('AI generation record not found', 404);
    mockStore.aiGenerations.splice(index, 1);
    return { deletedId: genId };
}

// ==========================================
// 8. REPORTS CRUD (AdminReportsTab)
// ==========================================
export async function listReports(query) {
    let items = mockStore.reports.slice();
    if (query.status) items = items.filter((r) => r.status === query.status);
    if (query.targetType === 'POST') items = items.filter((r) => Boolean(r.post_id));
    if (query.targetType === 'COMMENT') items = items.filter((r) => Boolean(r.comment_id));
    if (query.search) {
        const kw = query.search.toLowerCase();
        items = items.filter(
            (r) =>
                r.reason.toLowerCase().includes(kw) ||
                (r.resolution_note ?? '').toLowerCase().includes(kw),
        );
    }
    items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return paginate(items.map(enrichReport), query.page, query.limit);
}

export async function getReportById(reportId) {
    const report = mockStore.reports.find((r) => r.report_id === reportId);
    if (!report) throw new AppError('Report not found', 404);
    return enrichReport(report);
}

export async function createReport(input) {
    const reporter = mockStore.members.find((m) => m.user_id === input.reporter_id && !m.deleted_at);
    if (!reporter) throw new AppError('Reporter user not found', 404);
    if (input.post_id) {
        const post = mockStore.posts.find((p) => p.post_id === input.post_id && !p.deleted_at);
        if (!post) throw new AppError('Target post not found', 404);
    }
    if (input.comment_id) {
        const comment = mockStore.comments.find((c) => c.comment_id === input.comment_id && !c.deleted_at);
        if (!comment) throw new AppError('Target comment not found', 404);
    }

    const report = {
        report_id: mockStore.counters.report++,
        reporter_id: input.reporter_id,
        post_id: input.post_id ?? null,
        comment_id: input.comment_id ?? null,
        reason: input.reason,
        status: 'PENDING',
        resolution_note: null,
        created_at: new Date().toISOString(),
    };
    mockStore.reports.unshift(report);
    return enrichReport(report);
}

export async function updateReport(reportId, input) {
    const report = mockStore.reports.find((r) => r.report_id === reportId);
    if (!report) throw new AppError('Report not found', 404);

    if (input.status !== undefined) report.status = input.status;
    if (input.resolution_note !== undefined) report.resolution_note = input.resolution_note;

    if (input.actionOnTarget && input.actionOnTarget !== 'NONE') {
        const targetPost = report.post_id ? mockStore.posts.find((p) => p.post_id === report.post_id) : null;
        const targetComment = report.comment_id
            ? mockStore.comments.find((c) => c.comment_id === report.comment_id)
            : null;

        if (input.actionOnTarget === 'HIDE_CONTENT') {
            if (targetPost) targetPost.status = 'HIDDEN';
            if (targetComment) targetComment.status = 'HIDDEN';
        } else if (input.actionOnTarget === 'DELETE_CONTENT') {
            const now = new Date().toISOString();
            if (targetPost) {
                targetPost.status = 'HIDDEN';
                targetPost.deleted_at = now;
            }
            if (targetComment) {
                targetComment.status = 'DELETED';
                targetComment.deleted_at = now;
            }
        } else if (input.actionOnTarget === 'SUSPEND_AUTHOR') {
            const authorId = targetPost?.author_id ?? targetComment?.user_id;
            const author = mockStore.members.find((m) => m.user_id === authorId);
            if (author && author.role !== ROLES.ADMIN) {
                author.status = 'SUSPENDED';
            }
        }

        if (!input.status) {
            report.status = 'RESOLVED';
        }
    }

    return enrichReport(report);
}

export async function deleteReport(reportId) {
    const index = mockStore.reports.findIndex((r) => r.report_id === reportId);
    if (index === -1) throw new AppError('Report not found', 404);
    mockStore.reports.splice(index, 1);
    return { deletedId: reportId };
}


