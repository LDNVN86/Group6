// client/src/services/aiApi.js
import axios from 'axios';
import apiClient from './apiClient.js';

const GUEST_KEY = 'chayxanh-guest-id';
const AI_TIMEOUT_MS = 45000;
let memoryGuestId;

export class AiApiError extends Error {
  constructor({ status = 0, code = 'NETWORK_ERROR', message, details, requestId, resetAt, cause } = {}) {
    super(message || 'Không thể kết nối tới dịch vụ AI. Vui lòng thử lại sau.', { cause });
    this.name = 'AiApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
    this.resetAt = resetAt;
  }
}

/** Mã khách dạng guest:<UUID>, tạo một lần và nhớ lại; dùng cho hạn mức 3 lượt/ngày của khách (REQ-GST-02). */
export function getGuestId() {
  if (memoryGuestId) return memoryGuestId;
  try {
    memoryGuestId = localStorage.getItem(GUEST_KEY);
    if (!memoryGuestId?.startsWith('guest:')) {
      memoryGuestId = `guest:${crypto.randomUUID()}`;
      localStorage.setItem(GUEST_KEY, memoryGuestId);
    }
  } catch {
    memoryGuestId ??= `guest:${crypto.randomUUID()}`;
  }
  return memoryGuestId;
}

const STATUS_CODES = { 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 429: 'RATE_LIMIT_EXCEEDED', 503: 'SERVICE_UNAVAILABLE' };

function toAiError(failure) {
  if (failure instanceof AiApiError) return failure;
  const details = failure.details;
  let code = failure.errorCode || STATUS_CODES[failure.status] || (failure.status ? `HTTP_${failure.status}` : 'NETWORK_ERROR');
  if (code === 'GUEST_QUOTA_EXCEEDED') code = 'AI_QUOTA_EXCEEDED';
  if (failure.status >= 500 && !failure.errorCode) code = 'SERVICE_UNAVAILABLE';
  return new AiApiError({
    status: failure.status || 0,
    code,
    // Lỗi mạng: dùng thông báo mặc định thay cho "Network Error" của trình duyệt.
    message: failure.status ? failure.message : undefined,
    details,
    resetAt: details?.resetAt,
    requestId: failure.requestId,
    cause: failure,
  });
}

/** Gọi API AI qua apiClient (tự gắn token, tự làm mới phiên); trả về `data` của envelope. */
export async function aiRequest(path, { method = 'GET', body, params, signal } = {}) {
  signal?.throwIfAborted();
  try {
    const result = await apiClient.request({
      url: path,
      method,
      data: body,
      params,
      signal,
      timeout: AI_TIMEOUT_MS,
      headers: { 'X-Guest-Id': getGuestId() },
    });
    if (!result?.success) throw new AiApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Phản hồi không hợp lệ từ dịch vụ AI.' });
    return result.data;
  } catch (failure) {
    if (axios.isCancel(failure) || signal?.aborted) throw failure;
    throw toAiError(failure);
  }
}

/** Hạn mức chat: thành viên không giới hạn, khách 3 lượt/ngày. */
export const getChatUsage = (signal) => aiRequest('/ai/chat/usage', { signal });

/** Hỏi trợ lý dinh dưỡng. Trả về { remaining } (null với thành viên) khi xong. */
export async function streamChat({ message, history, dietaryType, menuContext, signal, onToken }) {
  const data = await aiRequest('/ai/chat', {
    method: 'POST',
    body: {
      message,
      ...(history?.length ? { history } : {}),
      ...(dietaryType ? { dietaryType } : {}),
      ...(menuContext ? { menuContext } : {}),
    },
    signal,
  });
  signal?.throwIfAborted();
  onToken?.(data.reply || '');
  return { remaining: data.quota?.remaining ?? null, disclaimer: data.disclaimer };
}

/** Tạo thực đơn tuần từ chỉ số cơ thể, mục tiêu, dị ứng và nguyên liệu sẵn có. Trả về thực đơn đầy đủ (có trường `chat`). */
export async function streamMealPlan({ request, signal, onProgress }) {
  onProgress?.({ stage: 'calculating', message: 'Đang tính nhu cầu năng lượng theo chỉ số của bạn' });
  onProgress?.({ stage: 'generating', message: 'Đang chọn món phù hợp chế độ ăn và loại trừ dị ứng' });
  const plan = await aiRequest('/ai/meal-planner/generate', { method: 'POST', body: request, signal });
  signal?.throwIfAborted();
  if (!Array.isArray(plan?.weeklyPlan) || !plan.weeklyPlan.length) {
    throw new AiApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Thực đơn trả về không hợp lệ. Vui lòng thử lại.' });
  }
  onProgress?.({ stage: 'validating', message: 'Đã hoàn tất thực đơn' });
  return { groceryShoppingList: [], nutritionistTips: [], ...plan };
}

// ----- Quản trị AI -----
export const adminListLogs = (params, signal) => aiRequest('/ai-logs', { params: clean(params), signal });
export const adminLogStats = (params, signal) => aiRequest('/ai-logs/stats', { params: clean(params), signal });
export const adminGetGuestQuota = (guestId, signal) =>
  aiRequest(`/guest-quotas/${encodeURIComponent(guestId)}`, { signal });
export const adminResetGuestQuota = (guestId) =>
  aiRequest(`/guest-quotas/${encodeURIComponent(guestId)}`, { method: 'DELETE' });

function clean(params) {
  return Object.fromEntries(Object.entries(params || {}).filter(([, value]) => value !== undefined && value !== null && value !== ''));
}
