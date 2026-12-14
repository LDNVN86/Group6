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

const AI_OVERRIDE_STORAGE_KEY = 'chayxanh-admin-ai-model-overrides';

function readAiModelOverrides() {
  try {
    return JSON.parse(localStorage.getItem(AI_OVERRIDE_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeAiModelOverride(modelKey, enabled) {
  try {
    const current = readAiModelOverrides();
    current[modelKey] = { enabled: Boolean(enabled), updatedAt: new Date().toISOString() };
    localStorage.setItem(AI_OVERRIDE_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
}

function inferModelMeta(modelName = '') {
  const lower = String(modelName).toLowerCase();
  if (lower.includes('moderat') || lower.includes('guard')) {
    return {
      type: 'Kiểm duyệt nội dung (Moderation)',
      provider: 'ChayXanh Guard',
      latencyLabel: 'Độ trễ mô hình',
    };
  }
  if (lower.includes('rec') || lower.includes('suggest')) {
    return {
      type: 'Gợi ý món ăn & quán chay (Recommendation)',
      provider: 'ChayXanh Rec Engine',
      latencyLabel: 'Độ trễ mô hình',
    };
  }
  if (lower.includes('vision') || lower.includes('scan')) {
    return {
      type: 'Nhận diện nguyên liệu (Vision)',
      provider: 'Google Gemini Vision',
      latencyLabel: 'Độ trễ mô hình',
    };
  }
  if (lower.includes('recipe-planner')) {
    return {
      type: 'Lập thực đơn theo quy tắc (Deterministic Planner)',
      provider: 'ChayXanh Planner Engine',
      latencyLabel: 'Thời gian tạo thực đơn',
    };
  }
  if (lower.includes('planner') || lower.includes('meal')) {
    return {
      type: 'Lập thực đơn cá nhân hóa (Meal Planner)',
      provider: 'Google Gemini',
      latencyLabel: 'Độ trễ mô hình',
    };
  }
  if (lower.includes('fallback')) {
    return {
      type: 'Trợ lý dự phòng (Rule-based Fallback)',
      provider: 'ChayXanh Fallback',
      latencyLabel: 'Thời gian phản hồi',
    };
  }
  return {
    type: 'Trợ lý dinh dưỡng (Chatbot)',
    provider: lower.includes('deepseek') ? 'DeepSeek AI' : 'Google Gemini',
    latencyLabel: 'Độ trễ mô hình',
  };
}

function normalizeAiModel(model, overrides = {}) {
  const key = model.key || model.id || model.modelName || model.name;
  const totalCalls = model.totalCalls ?? model.totalRequests ?? 0;
  const successCount = model.successCount ?? 0;
  const warningCount = model.warningCount ?? 0;
  const errorCount = model.errorCount ?? 0;
  // Always trust the server-computed successRate so model cards match the KPI metrics bar.
  const successRate = Number.isFinite(model.successRate) ? model.successRate : null;
  const avgLatencyMs = Number.isFinite(model.avgLatencyMs) ? model.avgLatencyMs : null;
  const p95LatencyMs = Number.isFinite(model.p95LatencyMs) ? model.p95LatencyMs : null;
  const avgAccuracy = Number.isFinite(model.avgAccuracy) ? model.avgAccuracy : null;
  const override = overrides[key];
  const enabled = override !== undefined ? override.enabled : model.enabled !== false;
  const inferred = inferModelMeta(model.modelName || model.name || key);

  let status = 'UNKNOWN';
  if (!enabled) {
    status = 'DISABLED';
  } else if (totalCalls > 0 && successRate !== null) {
    status = successRate >= 80 ? 'HEALTHY' : 'DEGRADED';
  }

  return {
    ...model,
    id: model.id || key,
    key,
    name: model.name || model.modelName || key,
    modelName: model.modelName || model.name || key,
    type: model.type || inferred.type,
    provider: model.provider || inferred.provider,
    latencyLabel: model.latencyLabel || inferred.latencyLabel,
    totalCalls,
    successCount,
    warningCount,
    errorCount,
    successRate,
    avgLatencyMs,
    p95LatencyMs,
    avgAccuracy,
    enabled,
    status,
  };
}

function normalizeAiLog(log) {
  const logId = log.logId ?? log.log_id;
  const modelName = log.modelName ?? log.model_name ?? '';
  const errorFeedback = log.errorFeedback ?? log.error_feedback ?? null;
  const createdAt = log.createdAt ?? log.created_at ?? null;
  const latencyMs = log.latencyMs ?? log.latency_ms ?? null;
  const accuracyScore = log.accuracyScore ?? log.accuracy_score ?? null;
  const kind = log.kind ?? 'AI';
  return {
    ...log,
    logId,
    log_id: logId,
    modelName,
    model_name: modelName,
    errorFeedback,
    error_feedback: errorFeedback,
    latencyMs,
    latency_ms: latencyMs,
    accuracyScore,
    accuracy_score: accuracyScore,
    kind,
    createdAt,
    created_at: createdAt,
  };
}

function moderationSummary(job) {
  const result = job.result && typeof job.result === 'object' ? job.result : {};
  const reasons = Array.isArray(result.reasons)
    ? result.reasons
    : result.reason
      ? [result.reason]
      : [];
  const categories = Array.isArray(result.categories) ? result.categories : [];
  const severity = result.severity ?? (result.flagged ? 'MEDIUM' : 'LOW');
  const confidence = typeof result.confidence === 'number' ? result.confidence : null;

  return {
    jobId: job.id,
    status: job.status,
    reviewStatus: job.reviewStatus ?? result.review?.status ?? 'PENDING_REVIEW',
    reviewedNote: job.reviewedNote ?? result.review?.note ?? null,
    reviewedAt: job.reviewedAt ?? result.review?.reviewedAt ?? null,
    createdAt: job.createdAt ?? null,
    applied: job.applied,
    errorMessage: job.errorMessage,
    contentVersion: job.contentVersion,
    severity,
    confidence,
    categories,
    reasons,
    result: {
      ...result,
      reason: result.reason || reasons.join(' · ') || null,
      reasons,
      categories,
      severity,
      confidence,
    },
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
          accuracyRate:
            overview.aiSuccessRate != null
              ? Math.round(overview.aiSuccessRate)
              : Math.max(0, Math.min(100, Math.round(100 - errorRate))),
          avgLatencyMs: overview.aiAvgLatencyMs ?? null,
          avgAccuracy: overview.aiAvgAccuracy ?? null,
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

<<<<<<< HEAD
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
=======
  // FE-05: Kiểm duyệt nội dung gắn cờ AI (REQ-ADM-05)
  getAiFlaggedContent: async (signal, { reviewStatus = 'PENDING_REVIEW', severity = '', search = '' } = {}) => {
    const jobs = await fetchModerationJobs({
      ...cleanParams({ reviewStatus, severity, search }),
      signal,
    });
>>>>>>> origin/main
    const posts = jobs
      .filter((job) => job.postId)
      .map((job) => {
        const postType = job.post?.post_type ?? 'BLOG';
        const title = job.post?.title ?? job.title ?? '';
        return {
          jobId: job.id,
          post_id: job.postId,
          post_type: postType,
          blog: postType === 'BLOG' ? { title, content: job.content } : null,
          video: postType === 'VIDEO' ? { title, transcript: job.content } : null,
          author: job.user,
          moderationVersion: job.contentVersion,
          createdAt: job.createdAt,
          moderation: moderationSummary(job),
        };
      });
    const comments = jobs
      .filter((job) => job.commentId)
      .map((job) => ({
        jobId: job.id,
        comment_id: job.commentId,
        content: job.content,
        user: job.user,
        post: { blog: { title: job.post?.title ?? '' } },
        moderationVersion: job.contentVersion,
        createdAt: job.createdAt,
        moderation: moderationSummary(job),
      }));
    return { data: { posts, comments, totalFlagged: posts.length + comments.length } };
  },

  resolveAiFlaggedItem: async ({ jobId, entityType, entityId, action, contentVersion, notes = '' }) => {
    let targetJobId = jobId;
    if (!targetJobId) {
      const jobs = await fetchModerationJobs();
      const job = jobs.find(
        (item) =>
          (entityType === 'POST' ? item.postId : item.commentId) === entityId &&
          (contentVersion === undefined || item.contentVersion === contentVersion),
      );
      if (!job) throw new Error('Không tìm thấy nội dung đang chờ kiểm duyệt.');
      targetJobId = job.id;
    }
    const decision = action === 'APPROVE' ? 'APPROVE' : action === 'ESCALATE' ? 'ESCALATE' : 'REMOVE';
    return apiClient.patch(`/admin/ai-moderation/${targetJobId}/review`, {
      decision,
      note: notes?.trim() || null,
    });
  },

  // FE-06 & FE-07: Giám sát AI models, logs, metrics & generations (REQ-ADM-04)
  getAiModels: async (params = {}) => {
    const raw = (await apiClient.get('/admin/ai-models', { params: cleanParams(params) }))?.data ?? [];
    const overrides = readAiModelOverrides();
    return { data: raw.map((model) => normalizeAiModel(model, overrides)) };
  },

  toggleAiModel: async (model, enabled, note = '') => {
    const key = model.key || model.id || model.modelName;
    const modelName = model.modelName || model.name || key;
    const overrideNote = note?.trim() || (enabled ? `Admin kích hoạt lại mô hình ${modelName}` : `Admin tạm vô hiệu hóa mô hình ${modelName}`);
    try {
      await apiClient.patch(`/admin/ai-models/${encodeURIComponent(key)}`, {
        enabled: Boolean(enabled),
        status: enabled ? 'ACTIVE' : 'PAUSED',
        lastInterventionNote: overrideNote,
      });
    } catch (err) {
      // Backend returns 501 if model configs are derived from AiLog; log manual override instead.
      if (err?.status === 501 || err?.status === 404) {
        await apiClient.post('/admin/ai/intervene', {
          modelName,
          action: enabled ? 'ADMIN_ENABLE_MODEL' : 'ADMIN_DISABLE_MODEL',
          note: overrideNote,
        });
      } else {
        throw err;
      }
    }
    writeAiModelOverride(key, enabled);
    return { data: { key, enabled: Boolean(enabled) } };
  },

  getAiLogs: async (params = {}) => {
    const paged = page(
      await apiClient.get('/admin/ai-monitor/logs', {
        params: cleanParams(params),
      }),
    );
    return {
      ...paged,
      data: paged.data.map(normalizeAiLog),
    };
  },

  getAiMetrics: async (params = {}) => ({
    data: (await apiClient.get('/admin/ai-monitor/metrics', { params: cleanParams(params) }))?.data ?? {},
  }),

  getAiGenerations: async (params = {}) =>
    page(await apiClient.get('/admin/ai-generations', { params: cleanParams(params) })),

  deleteAiGeneration: (id) => apiClient.delete(`/admin/ai-generations/${encodeURIComponent(id)}`),

  // FE-08: Can thiệp thủ công AI
  interveneAi: (data = {}) =>
    apiClient.post('/admin/ai/intervene', {
      ...(data.logId ? { logId: data.logId } : {}),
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
