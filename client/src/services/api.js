import { mockRequest } from './mockApi.js';

export async function api(path, { method = 'GET', body, signal, includeMeta = false } = {}) {
  const result = await mockRequest({ url: path, method, data: body, signal });
  if (!result?.success) throw new Error(result?.message || 'Không thể tải dữ liệu.');
  return includeMeta ? result : result.data ?? result;
}
