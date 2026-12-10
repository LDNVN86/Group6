// D:/SWP391/SWP391/client/src/services/apiClient.js
import axios from 'axios';
// import { mockRequest } from './mockApi.js';
import { getSession, getSessionSnapshot, setSession } from '../utils/session.js';
const apiClient = axios.create({
  baseURL: '/api', timeout: 15000, withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  // Chuyển sang API thật bằng cách bỏ adapter này và dùng Axios mặc định.
  // adapter: async (config) => ({
  //   data: await mockRequest(config), status: 200, statusText: 'OK', headers: {}, config, request: {},
  // }),
});
const isAuthHandshake = (url = '') => /(?:^|\/)auth\/(login|register|refresh|logout)\/?$/.test(url);
let refreshFlight = null;
let lastRefresh = null;
/** Lấy thông báo lỗi đầu tiên từ `details` của server (zod fieldErrors: { field: [message] }). */
function firstFieldError(details) {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return null;
  for (const value of Object.values(details)) {
    if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  }
  return null;
}
function normalizeApiError(error) {
  const data = error.response?.data;
  const firstDetail = (Array.isArray(data?.errors) ? data.errors[0]?.message : null) || firstFieldError(data?.details);
  const message = firstDetail || data?.message || data?.error?.message ||
    (typeof data?.error === 'string' ? data.error : null) || error.message ||
    'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.';
  return Object.assign(new Error(message, { cause: error }), {
    status: error.response?.status, code: data?.errorCode || data?.details?.code || error.code || 'NETWORK_ERROR',
    errorCode: data?.errorCode || data?.details?.code, requestId: data?.meta?.requestId, details: data?.errors || data?.details,
  });
}
async function performRefresh(snapshot) {
  try {
    const result = await apiClient.post('/auth/refresh', undefined, { skipAuthRefresh: true });
    if (getSessionSnapshot().revision !== snapshot.revision) return null;
    const token = result?.data?.token || result?.data?.accessToken || result?.token || result?.accessToken;
    if (!result?.success || !token) throw new Error('Phản hồi làm mới phiên đăng nhập không hợp lệ.');
    if (!snapshot.userId || result.data?.userId !== snapshot.userId) {
      setSession(null);
      throw Object.assign(new Error('Tài khoản đăng nhập đã thay đổi ở tab khác. Vui lòng đăng nhập lại.'), { status: 401, code: 'SESSION_IDENTITY_CHANGED' });
    }
    setSession({ ...getSession(), token });
    const refreshed = getSessionSnapshot();
    lastRefresh = { source: snapshot.revision, target: refreshed.revision };
    return refreshed;
  } catch (error) {
    if ([401, 403].includes(error.status) && getSessionSnapshot().revision === snapshot.revision) setSession(null);
    throw error;
  }
}
export function refreshSession(snapshot = getSessionSnapshot()) {
  const current = getSessionSnapshot();
  if (!snapshot.token) return Promise.resolve(null);
  if (current.revision !== snapshot.revision) {
    const knownRefresh = lastRefresh?.source === snapshot.revision && lastRefresh.target === current.revision;
    return Promise.resolve(knownRefresh ? current : null);
  }
  if (refreshFlight?.revision === snapshot.revision) return refreshFlight.promise;
  const flight = { revision: snapshot.revision, promise: null };
  flight.promise = performRefresh(snapshot).finally(() => {
    if (refreshFlight === flight) refreshFlight = null;
  });
  refreshFlight = flight;
  return flight.promise;
}
apiClient.interceptors.request.use((config) => {
  const snapshot = getSessionSnapshot();
  config.sessionSnapshot = snapshot;
  if (snapshot.token) config.headers.Authorization = 'Bearer ' + snapshot.token;
  else delete config.headers.Authorization;
  return config;
});
apiClient.interceptors.response.use((response) => response.data, async (error) => {
  if (axios.isCancel(error)) throw error;
  const config = error.config;
  const snapshot = config?.sessionSnapshot;
  const protectedFailure = error.response?.status === 401 && snapshot?.token && !isAuthHandshake(config.url);
  if (protectedFailure && !config.skipAuthRefresh && !config.authRetried) {
    const refreshed = await refreshSession(snapshot);
    if (refreshed && refreshed.revision === getSessionSnapshot().revision) {
      return apiClient.request({ ...config, authRetried: true });
    }
  }
  if (protectedFailure && config.authRetried && snapshot.revision === getSessionSnapshot().revision) setSession(null);
  throw normalizeApiError(error);
});
export default apiClient;
