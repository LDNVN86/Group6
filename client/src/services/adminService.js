// client/src/services/adminService.js
// Admin API client. Talks to the real backend (/api/admin/*) through apiClient,
// and adapts the backend envelopes to the shapes the admin UI already consumes.
import apiClient from './apiClient.js';

/**
 * Backend paginated endpoints return `{ items, pagination }`; the admin UI
 * pagination hook expects `{ data: [...], meta: { total } }`.
 */
function page(response) {
  const payload = response?.data;
  const items = Array.isArray(payload?.items) ? payload.items : [];
  const pagination = payload?.pagination ?? {};
  return {
    data: items,
    meta: {
      total: pagination.total ?? items.length,
      page: pagination.page ?? 1,
      limit: pagination.limit ?? items.length,
      totalPages: pagination.totalPages ?? 1,
    },
  };
}

// Backend enums are stricter than the UI labels: an empty filter means "all"
// and must be omitted, and a few UI status labels map to different values.
const POST_STATUS_MAP = { PENDING_MODERATION: 'PENDING', HIDDEN_BY_AI: 'FLAGGED' };
const COMMENT_STATUS_MAP = { HIDDEN_BY_AI: 'HIDDEN' };

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined),
  );
}

function moderationSummary(job) {
  return {
    status: job.status,
    result: job.result,
    applied: job.applied,
    errorMessage: job.errorMessage,
    contentVersion: job.contentVersion,
  };
}

async function fetchModerationJobs({ signal, ...params } = {}) {
  const response = await apiClient.get('/admin/ai-moderation', {
    params: { limit: 100, ...params },
    signal,
  });
  return response?.data?.items ?? [];
}

export const adminService = {
  // FE-10: Dashboard tổng quan
  getDashboardStats: async () => {
    const response = await apiClient.get('/admin/dashboard');
    const payload = response?.data ?? {};
    const overview = payload.overview ?? {};
    const recent = payload.recentActivities ?? {};
    const totalRequests = overview.aiTotalLogs ?? 0;
    const errorRate = overview.aiErrorRate ?? 0;
    const errorRequests = Math.round((totalRequests * errorRate) / 100);

    return {
      data: {
        members: {
          total: overview.totalMembers ?? 0,
          active: overview.activeMembers ?? 0,
          locked: overview.suspendedMembers ?? 0,
        },
        reports: {
          pending: overview.pendingReports ?? 0,
          recent: recent.pendingReports ?? [],
        },
        content: {
          posts: overview.totalPosts ?? 0,
          blogs: overview.totalBlogs ?? 0,
          videos: overview.totalVideos ?? 0,
          comments: overview.totalComments ?? 0,
          hiddenByAi: (overview.flaggedPosts ?? 0) + (overview.flaggedComments ?? 0),
        },
        moderation: { pending: overview.pendingModerationJobs ?? 0 },
        ai: {
          totalRequests,
          errorRequests,
          successRequests: Math.max(0, totalRequests - errorRequests),
          accuracyRate: Math.max(0, Math.min(100, Math.round(100 - errorRate))),
          recentLogs: recent.latestAiLogs ?? [],
        },
      },
    };
  },

  getSystemHealth: async (signal) => {
    const response = await apiClient.get('/admin/system-health', { signal });
    const payload = response?.data ?? {};
    return { data: { ...payload, checkedAt: payload.timestamp ?? new Date().toISOString() } };
  },

  // FE-01: Quản lý thành viên
  getUsers: async (params = {}) => page(await apiClient.get('/admin/members', { params: cleanParams(params) })),

  getUserContent: async (userId) => {
    const [member, posts, comments] = await Promise.all([
      apiClient.get(`/admin/members/${userId}`),
      apiClient.get(`/admin/members/${userId}/posts`, { params: { limit: 100 } }),
      apiClient.get('/admin/comments', { params: { user_id: userId, limit: 100 } }),
    ]);
    const commentItems = (comments?.data?.items ?? []).map((comment) => ({
      ...comment,
      // The backend enriches comments with a flat post title, the modal expects blog/video.
      post: { ...(comment.post ?? {}), blog: { title: comment.post?.title ?? '' } },
    }));
    return {
      data: {
        user: member?.data ?? null,
        posts: posts?.data?.items ?? [],
        comments: commentItems,
      },
    };
  },

  updateUserStatus: (userId, status) => apiClient.patch(`/admin/members/${userId}/status`, { status }),
  deleteUser: (userId) => apiClient.delete(`/admin/members/${userId}`),
  restoreUser: (userId) => apiClient.post(`/admin/members/${userId}/restore`),

  // FE-02: Quản lý bài viết & video
  getPosts: async (params = {}) => {
    const { postType, status, ...rest } = params;
    return page(
      await apiClient.get('/admin/posts', {
        params: cleanParams({
          ...rest,
          ...(postType ? { type: postType } : {}),
          ...(status ? { status: POST_STATUS_MAP[status] ?? status } : {}),
        }),
      }),
    );
  },
  updatePostStatus: (postId, status) => apiClient.patch(`/admin/posts/${postId}/status`, { status }),
  updatePost: (postId, data) => apiClient.patch(`/admin/posts/${postId}`, data),
  deletePost: (postId, { permanent = true } = {}) =>
    apiClient.delete(`/admin/posts/${postId}`, { params: { hard: permanent } }),

  // FE-03: Quản lý bình luận
  getComments: async (params = {}) => {
    const { isFlagged, status, ...rest } = params;
    const flagged =
      isFlagged === undefined || isFlagged === '' || isFlagged === null
        ? {}
        : { is_flagged_by_ai: String(isFlagged) };
    return page(
      await apiClient.get('/admin/comments', {
        params: cleanParams({
          ...rest,
          ...flagged,
          ...(status ? { status: COMMENT_STATUS_MAP[status] ?? status } : {}),
        }),
      }),
    );
  },
  updateCommentStatus: (commentId, status) => apiClient.patch(`/admin/comments/${commentId}/status`, { status }),
  deleteComment: (commentId) => apiClient.delete(`/admin/comments/${commentId}`),

  // FE-04: Quản lý danh mục
  getCategories: async () => ({ data: (await apiClient.get('/admin/categories'))?.data ?? [] }),
  createCategory: (data) => apiClient.post('/admin/categories', data),
  updateCategory: (categoryId, data) => apiClient.patch(`/admin/categories/${categoryId}`, data),
  deleteCategory: (categoryId) => apiClient.delete(`/admin/categories/${categoryId}`),

  // Danh mục & chế độ ăn: DietType (kiểu ăn chay)
  getDietTypes: async (params = {}) => ({
    data: (await apiClient.get('/admin/diet-types', { params: cleanParams(params) }))?.data ?? [],
  }),
  createDietType: (data) => apiClient.post('/admin/diet-types', data),
  updateDietType: (dietTypeId, data) => apiClient.patch(`/admin/diet-types/${dietTypeId}`, data),
  deleteDietType: (dietTypeId) => apiClient.delete(`/admin/diet-types/${dietTypeId}`),

  // FE-05: Kiểm duyệt nội dung gắn cờ AI
  getAiFlaggedContent: async (signal) => {
    const jobs = await fetchModerationJobs({ reviewStatus: 'PENDING_REVIEW', signal });
    const posts = jobs
      .filter((job) => job.postId)
      .map((job) => ({
        post_id: job.postId,
        post_type: job.post?.post_type ?? 'BLOG',
        blog: { title: job.post?.title ?? job.title ?? '', content: job.content },
        video: null,
        author: job.user,
        moderationVersion: job.contentVersion,
        moderation: moderationSummary(job),
      }));
    const comments = jobs
      .filter((job) => job.commentId)
      .map((job) => ({
        comment_id: job.commentId,
        content: job.content,
        user: job.user,
        post: { blog: { title: job.post?.title ?? '' } },
        moderationVersion: job.contentVersion,
        moderation: moderationSummary(job),
      }));
    return { data: { posts, comments, totalFlagged: posts.length + comments.length } };
  },

  resolveAiFlaggedItem: async ({ entityType, entityId, action, contentVersion }) => {
    const jobs = await fetchModerationJobs();
    const job = jobs.find(
      (item) =>
        (entityType === 'POST' ? item.postId : item.commentId) === entityId &&
        (contentVersion === undefined || item.contentVersion === contentVersion),
    );
    if (!job) throw new Error('Không tìm thấy nội dung đang chờ kiểm duyệt.');
    return apiClient.patch(`/admin/ai-moderation/${job.id}/review`, {
      decision: action === 'APPROVE' ? 'APPROVE' : 'REMOVE',
      note: null,
    });
  },

  // FE-06 & FE-07: Giám sát AI models, logs và metrics
  getAiModels: async () => ({ data: (await apiClient.get('/admin/ai-models'))?.data ?? [] }),

  getAiLogs: async (params = {}) => {
    const { feature, ...rest } = params;
    return page(
      await apiClient.get('/admin/ai-monitor/logs', {
        params: cleanParams({ ...rest, ...(feature ? { action: feature } : {}) }),
      }),
    );
  },

  getAiMetrics: async () => ({ data: (await apiClient.get('/admin/ai-monitor/metrics'))?.data ?? {} }),

  // FE-08: Can thiệp thủ công AI
  interveneAi: (data = {}) =>
    apiClient.post('/admin/ai/intervene', {
      modelName: data.modelName,
      action: data.action,
      note: [data.correctionType, data.feedback].filter(Boolean).join(': ') || null,
    }),

  // FE-09: Quản lý báo cáo vi phạm
  getReports: async (params = {}) => page(await apiClient.get('/admin/reports', { params: cleanParams(params) })),
  updateReportStatus: (reportId, data = {}) =>
    apiClient.patch(`/admin/reports/${reportId}`, {
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.resolution_note !== undefined ? { resolution_note: data.resolution_note } : {}),
      actionOnTarget: data.actionOnTarget ?? data.resolutionAction ?? 'NONE',
    }),
};
