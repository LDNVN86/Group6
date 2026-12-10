// client/src/services/communityService.js
import apiClient from './apiClient.js';

const UPLOAD_TIMEOUT_MS = 120000;

/** Đưa bài viết từ /posts (blog / video lồng nhau) về dạng phẳng mà giao diện cộng đồng dùng. */
export function flattenPost(post) {
  if (!post) return post;
  const category = post.post_categories?.[0];
  return {
    ...post,
    title: post.blog?.title ?? post.video?.title ?? post.title ?? '',
    content: post.blog?.content ?? post.video?.transcript ?? post.content ?? '',
    video_url: post.video?.video_url ?? post.video_url ?? null,
    thumbnail_url: post.video?.thumbnail_url ?? post.thumbnail_url ?? null,
    transcript: post.video?.transcript ?? '',
    author_full_name: post.author?.full_name ?? post.author_full_name ?? '',
    category_id: category?.category_id ?? null,
    category: category?.category ?? null,
    attachments: (post.attachments || []).map((item) => ({
      id: item.attachment_id ?? item.id,
      url: item.file_url ?? item.url,
      type: String(item.file_type ?? item.type ?? 'image').toLowerCase(),
      name: item.file_name ?? item.name ?? '',
    })),
  };
}

/** Trạng thái kiểm duyệt AI cho nội dung của thành viên: { data: { items }, meta }. */
export async function getContentModerationJobs({ page = 1, limit = 5 } = {}, signal) {
  const response = await apiClient.get('/workspace/moderation-jobs', { params: { page, limit }, signal });
  return { data: { items: response?.data?.items }, meta: response?.data?.meta };
}

export async function getMyPosts(signal) {
  const response = await apiClient.get('/workspace/mine', { signal });
  return response.data;
}

/** Tải ảnh / video lên máy chủ (MP4, WebM ≤ 50 MB; ảnh ≤ 10 MB) — REQ-NFR-04. */
export async function uploadPostMedia(files, onUploadProgress) {
  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));

  const response = await apiClient.post('/upload/post-media', formData, {
    // Để trình duyệt tự đặt Content-Type kèm boundary của multipart.
    headers: { 'Content-Type': undefined },
    onUploadProgress,
    timeout: UPLOAD_TIMEOUT_MS,
  });

  return response?.data?.files || response?.files || [];
}

export async function savePost({ postId, values, attachments = [], postType }) {
  const resolvedType = postType || values.postType || values.post_type || 'BLOG';
  const categoryIds = values.categoryId ? [Number(values.categoryId)] : [];
  const title = values.title?.trim() || '';

  const payload = resolvedType === 'VIDEO'
    ? {
        title,
        video_url: values.videoUrl?.trim() || values.video_url?.trim() || '',
        thumbnail_url: values.thumbnailUrl?.trim() || values.thumbnail_url?.trim() || null,
        transcript: values.transcript?.trim() || values.content?.trim() || '',
        categoryIds,
      }
    : {
        title,
        content: values.content?.trim() || '',
        categoryIds,
        attachments: attachments.map((item) => ({
          file_url: item.url,
          file_type: String(item.type || 'image').toUpperCase() === 'VIDEO' ? 'VIDEO' : 'IMAGE',
          ...(item.name ? { file_name: item.name.slice(0, 255) } : {}),
        })),
      };

  const response = await apiClient.request({
    url: postId ? `/posts/${postId}` : '/posts',
    method: postId ? 'PUT' : 'POST',
    // Loại bài viết chỉ gửi khi tạo mới; máy chủ không cho đổi loại khi sửa.
    data: postId ? payload : { post_type: resolvedType, ...payload },
    timeout: UPLOAD_TIMEOUT_MS,
  });

  return flattenPost(response?.data ?? response);
}

export function deletePost(postId) {
  return apiClient.delete(`/posts/${postId}`);
}

export function addPostComment(postId, content) {
  return apiClient.post(`/posts/${postId}/comments`, { content });
}

/** Máy chủ tự bật / tắt lượt thích: gửi lại cùng loại vote sẽ gỡ vote (mỗi người một vote). */
export function togglePostVote({ postId }) {
  return apiClient.post(`/posts/${postId}/vote`, { vote_type: 'UPVOTE' });
}

export function createReport({ postId, commentId, reason }) {
  return apiClient.post('/reports', {
    // Máy chủ chỉ nhận một đối tượng: bình luận được ưu tiên khi báo cáo bình luận.
    ...(commentId ? { comment_id: commentId } : { post_id: postId }),
    reason,
  });
}
