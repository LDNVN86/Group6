import { emitSyncEvent } from '../utils/syncEvents.js';

const BASE_URL = '/api/v1/admin';
const PUBLIC_BASE_URL = '/api/v1';

let currentMockRole = 'guest';

export function setApiMockRole(role) {
  currentMockRole = String(role);
}

export const publicApi = {
  async listPosts(params) {
    const url = new URL(`${PUBLIC_BASE_URL}/posts`, window.location.origin);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          url.searchParams.set(key, String(value));
        }
      });
    }
    const res = await fetch(url.toString());
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || payload.success === false) {
      throw new Error(payload.message || `HTTP ${res.status}`);
    }
    return payload.data;
  },
};

async function request(path, { method = 'GET', body, params } = {}) {
  const url = new URL(`${BASE_URL}${path}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  const res = await fetch(url.toString(), {
    method,
    headers: {
      'x-mock-role': currentMockRole,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || payload.success === false) {
    const err = new Error(payload.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.details = payload.details;
    throw err;
  }
  if (method !== 'GET') {
    emitSyncEvent('*');
  }
  return payload.data;
}

export const adminApi = {
  // Session & Mock reset
  getSession: () => request('/me'),
  resetMock: () => request('/mock/reset', { method: 'POST' }),

  // Tab 1: Dashboard
  getDashboard: () => request('/dashboard'),

  // Tab 2: Members
  listMembers: (params) => request('/members', { params }),
  getMember: (id) => request(`/members/${id}`),
  getMemberPosts: (id, params) => request(`/members/${id}/posts`, { params }),
  createMember: (body) => request('/members', { method: 'POST', body }),
  updateMember: (id, body) => request(`/members/${id}`, { method: 'PATCH', body }),
  updateMemberStatus: (id, status) => request(`/members/${id}/status`, { method: 'PATCH', body: { status } }),
  deleteMember: (id, hard = false) => request(`/members/${id}`, { method: 'DELETE', params: hard ? { hard: 'true' } : undefined }),

  // Tab 3: Posts (Blogs & Videos)
  listPosts: (params) => request('/posts', { params }),
  getPost: (id) => request(`/posts/${id}`),
  createPost: (body) => request('/posts', { method: 'POST', body }),
  updatePost: (id, body) => request(`/posts/${id}`, { method: 'PATCH', body }),
  updatePostStatus: (id, status) => request(`/posts/${id}/status`, { method: 'PATCH', body: { status } }),
  deletePost: (id, hard = false) => request(`/posts/${id}`, { method: 'DELETE', params: hard ? { hard: 'true' } : undefined }),

  // Tab 4: Comments
  listComments: (params) => request('/comments', { params }),
  getComment: (id) => request(`/comments/${id}`),
  createComment: (body) => request('/comments', { method: 'POST', body }),
  updateComment: (id, body) => request(`/comments/${id}`, { method: 'PATCH', body }),
  updateCommentStatus: (id, status) => request(`/comments/${id}/status`, { method: 'PATCH', body: { status } }),
  deleteComment: (id, hard = false) => request(`/comments/${id}`, { method: 'DELETE', params: hard ? { hard: 'true' } : undefined }),

  // Tab 5: Categories & Diet Types
  listCategories: (params) => request('/categories', { params }),
  createCategory: (body) => request('/categories', { method: 'POST', body }),
  updateCategory: (id, body) => request(`/categories/${id}`, { method: 'PATCH', body }),
  deleteCategory: (id) => request(`/categories/${id}`, { method: 'DELETE' }),

  listDietTypes: (params) => request('/diet-types', { params }),
  createDietType: (body) => request('/diet-types', { method: 'POST', body }),
  updateDietType: (id, body) => request(`/diet-types/${id}`, { method: 'PATCH', body }),
  deleteDietType: (id) => request(`/diet-types/${id}`, { method: 'DELETE' }),

  // Tab 6: AI Moderation
  listModerationJobs: (params) => request('/ai-moderation', { params }),
  createModerationJob: (body) => request('/ai-moderation', { method: 'POST', body }),
  reviewModerationJob: (id, body) => request(`/ai-moderation/${id}/review`, { method: 'PATCH', body }),
  deleteModerationJob: (id) => request(`/ai-moderation/${id}`, { method: 'DELETE' }),

  // Tab 7: AI Monitor
  getAiMetrics: () => request('/ai-monitor/metrics'),
  listAiLogs: (params) => request('/ai-monitor/logs', { params }),
  createAiLog: (body) => request('/ai-monitor/logs', { method: 'POST', body }),
  updateAiLog: (id, body) => request(`/ai-monitor/logs/${id}`, { method: 'PATCH', body }),
  deleteAiLog: (id) => request(`/ai-monitor/logs/${id}`, { method: 'DELETE' }),

  // Tab 8: AI Management
  listAiModels: () => request('/ai-models'),
  createAiModel: (body) => request('/ai-models', { method: 'POST', body }),
  updateAiModel: (id, body) => request(`/ai-models/${id}`, { method: 'PATCH', body }),
  deleteAiModel: (id) => request(`/ai-models/${id}`, { method: 'DELETE' }),
  listAiGenerations: (params) => request('/ai-generations', { params }),
  deleteAiGeneration: (id) => request(`/ai-generations/${id}`, { method: 'DELETE' }),

  // Tab 9: Reports
  listReports: (params) => request('/reports', { params }),
  createReport: (body) => request('/reports', { method: 'POST', body }),
  updateReport: (id, body) => request(`/reports/${id}`, { method: 'PATCH', body }),
  deleteReport: (id) => request(`/reports/${id}`, { method: 'DELETE' }),
};
