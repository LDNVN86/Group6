// client/src/services/aiGenerationApi.js
import apiClient from './apiClient.js';

const HISTORY_PATH = '/ai-generations';

function data(envelope) {
  if (!envelope?.success || envelope.data == null) throw new Error('Phản hồi lịch sử AI không hợp lệ.');
  return envelope.data;
}

/** Lịch sử AI của thành viên: câu hỏi chatbot và thực đơn đã tạo. */
export const aiGenerationApi = {
  async list(params = {}, signal) {
    const { items, meta } = data(await apiClient.get(HISTORY_PATH, { params, signal }));
    if (!Array.isArray(items)) throw new Error('Danh sách lịch sử AI không hợp lệ.');
    return { items, meta };
  },
  async get(id, signal) {
    return data(await apiClient.get(`${HISTORY_PATH}/${encodeURIComponent(id)}`, { signal }));
  },
};
