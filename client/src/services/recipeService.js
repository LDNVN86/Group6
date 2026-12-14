// client/src/services/recipeService.js
import apiClient from './apiClient.js';

export const recipeService = {
  /** Video hướng dẫn và bài viết liên quan tới từ khóa công thức (REQ-USR-07). */
  async getContentSuggestions(keyword, { limit = 4, signal } = {}) {
    const response = await apiClient.get('/recipes/suggestions', { params: { q: keyword, limit }, signal });
    const data = response?.data || {};
    const toItem = (post) => ({
      id: post.post_id,
      type: post.post_type,
      title: post.video?.title || post.blog?.title || 'Bài viết',
      url: post.video?.video_url || null,
      thumbnail: post.video?.thumbnail_url || null,
      author: post.author?.full_name || '',
    });
    return {
      videos: (data.suggestedVideos || []).map(toItem),
      blogs: (data.suggestedBlogs || []).map(toItem),
    };
  },
};
