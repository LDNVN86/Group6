const API_BASE = '/api/v1';

const TOKEN_KEY = 'swp391_access_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers ?? {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const err = new Error(payload.message || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return payload.data;
}

export const api = {
  login(email, password) {
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  logout() {
    return request('/auth/logout', { method: 'POST' });
  },
  getMe() {
    return request('/auth/me');
  },
  getPublicPosts(params = {}) {
    const qs = new URLSearchParams();
    if (params.type) qs.set('type', params.type);
    if (params.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/posts${suffix}`);
  },
  createBlog(data) {
    return request('/posts/blogs', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  createVideo(data) {
    return request('/posts/videos', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  adminListMembers(params = {}) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.status) qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/admin/users${suffix}`);
  },
  adminGetMember(userId) {
    return request(`/admin/users/${userId}`);
  },
  adminToggleMemberStatus(userId, status) {
    return request(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(status ? { status } : {}),
    });
  },
};
