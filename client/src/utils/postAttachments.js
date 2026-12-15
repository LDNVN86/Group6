// client/src/utils/postAttachments.js
// Giới hạn phải khớp với server/src/middleware/upload.middleware.js (REQ-NFR-04).
const MAX_BYTES = 10 * 1024 ** 3;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const VIDEO_TYPES = ['video/mp4', 'video/webm'];
export const MAX_IMAGE_BYTES = MAX_BYTES;
export const MAX_VIDEO_BYTES = MAX_BYTES;
export const VIDEO_ACCEPT = VIDEO_TYPES.join(',');
export const IMAGE_ACCEPT = IMAGE_TYPES.join(',');
export const POST_MEDIA_ACCEPT = [...IMAGE_TYPES, ...VIDEO_TYPES].join(',');
export const MAX_POST_ATTACHMENTS = 6;

const imageTypes = new Set(IMAGE_TYPES);
const videoTypes = new Set(VIDEO_TYPES);

/** Kiểm tra một tệp video tải trực tiếp; trả về thông báo lỗi hoặc chuỗi rỗng. */
export function validateVideoFile(file) {
  if (!videoTypes.has(file.type))
    return `File “${file.name}” không được hỗ trợ. Vui lòng chọn video MP4 hoặc WebM.`;
  if (file.size > MAX_VIDEO_BYTES)
    return `File “${file.name}” quá lớn. Video tối đa 10 GB.`;
  return '';
}

/** Kiểm tra một tệp ảnh (ảnh bìa); trả về thông báo lỗi hoặc chuỗi rỗng. */
export function validateImageFile(file) {
  if (!imageTypes.has(file.type))
    return `File “${file.name}” không được hỗ trợ. Vui lòng chọn ảnh JPG, PNG, WebP hoặc GIF.`;
  if (file.size > MAX_IMAGE_BYTES)
    return `File “${file.name}” quá lớn. Ảnh tối đa 10 GB.`;
  return '';
}

export function validatePostAttachments(files, currentCount = 0) {
  if (currentCount + files.length > MAX_POST_ATTACHMENTS)
    return 'Mỗi bài viết được đính kèm tối đa 6 ảnh hoặc video.';
  for (const file of files) {
    const isVideo = videoTypes.has(file.type);
    if (!imageTypes.has(file.type) && !isVideo)
      return `File “${file.name}” không được hỗ trợ. Chọn ảnh JPG, PNG, WebP, GIF hoặc video MP4, WebM.`;
    const message = isVideo ? validateVideoFile(file) : validateImageFile(file);
    if (message) return message;
  }
  return '';
}
