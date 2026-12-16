// D:/SWP391/SWP391/client/src/services/foodScannerService.js
import apiClient from './apiClient.js';

// Give the gateway's default 180-second budget time to return a persisted outcome.
const FOOD_SCAN_TIMEOUT_MS = 190_000;

/**
 * Chuyển đổi File ảnh sang chuỗi Base64
 * @param {File} file
 * @returns {Promise<{ base64: string, mimeType: string }>}
 */
// Only the reduced image is converted to base64 or sent to the AI provider.
export async function preparePhoto(file) {
  if (file.size <= 8 * 1024 ** 2) return file;
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 2048 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) throw new Error('Không thể thu nhỏ ảnh.');
    return new File([blob], 'photo.jpg', { type: blob.type });
  } finally {
    image.close();
  }
}

export async function fileToBase64(input) {
  const file = await preparePhoto(input);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const [header, base64] = dataUrl.split(',');
      const mimeType = header.match(/:(.*?);/)?.[1] || file.type || 'image/jpeg';
      resolve({ base64, mimeType, dataUrl });
    };
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}

/**
 * Gửi yêu cầu phân tích hình ảnh món ăn hoặc bao bì tới AI API Gateway
 * @param {Object} params
 * @param {string} params.imageBase64
 * @param {string} [params.mimeType='image/jpeg']
 * @param {number} params.dietTypeId
 * @param {'AUTO'|'LABEL'|'DISH'} [params.scanType='AUTO']
 * @param {string} [params.dishName='']
 * @param {string[]} [params.allergies=[]]
 * @returns {Promise<Object>}
 */
export async function analyzeFoodImage({
  imageBase64,
  mimeType = 'image/jpeg',
  dietTypeId,
  scanType = 'AUTO',
  dishName = '',
  allergies = [],
}, signal) {
  const response = await apiClient.post('/ai/food-scanner/analyze', {
    imageBase64,
    mimeType,
    dietTypeId,
    scanType,
    dishName,
    allergies,
  }, { signal, timeout: FOOD_SCAN_TIMEOUT_MS });

  return response;
}
