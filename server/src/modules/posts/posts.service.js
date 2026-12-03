import {
  MOCK_BLOGS,
  MOCK_POSTS,
  MOCK_USERS,
  MOCK_VIDEOS,
  hydratePost,
  nextPostId,
} from '../../data/mockStore.js';
import { AppError } from '../../middleware/error.middleware.js';

function isAuthorActive(authorId) {
  const author = MOCK_USERS.find((u) => u.user_id === authorId);
  return Boolean(author && !author.deleted_at && author.status === 'ACTIVE');
}

export async function listPosts(query) {
  let items = MOCK_POSTS
    .filter((p) => p.status === 'PUBLISHED' && !p.deleted_at && isAuthorActive(p.author_id))
    .map(hydratePost);

  if (query.type) {
    items = items.filter((p) => p.post_type === query.type);
  }

  if (query.authorId) {
    items = items.filter((p) => p.author_id === query.authorId);
  }

  if (query.search) {
    const kw = query.search.toLowerCase();
    items = items.filter((p) => {
      const title = p.blog?.title ?? p.video?.title ?? '';
      const content = p.blog?.content ?? p.video?.transcript ?? '';
      return title.toLowerCase().includes(kw) || content.toLowerCase().includes(kw);
    });
  }

  const total = items.length;
  const start = (query.page - 1) * query.limit;
  const paginated = items.slice(start, start + query.limit);

  return {
    items: paginated,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getPostById(postId) {
  const post = MOCK_POSTS.find(
    (p) => p.post_id === postId && p.status === 'PUBLISHED' && !p.deleted_at && isAuthorActive(p.author_id),
  );
  return post ? hydratePost(post) : null;
}

export async function listMyPosts(userId) {
  return MOCK_POSTS
    .filter((p) => p.author_id === userId && !p.deleted_at)
    .map(hydratePost);
}

export async function createBlog(userId, input) {
  if (!isAuthorActive(userId)) {
    throw new AppError('Suspended or inactive users cannot create posts', 403);
  }

  const postId = nextPostId();
  const post = {
    post_id: postId,
    author_id: userId,
    post_type: 'BLOG',
    status: 'PUBLISHED',
    statusBeforeAccountDeletion: null,
    moderationVersion: 0,
    deleted_at: null,
    created_at: new Date().toISOString(),
  };
  const blog = {
    post_id: postId,
    title: input.title,
    content: input.content,
    attached_video_id: input.attached_video_id ?? null,
  };

  MOCK_POSTS.push(post);
  MOCK_BLOGS.push(blog);

  return hydratePost(post);
}

export async function createVideo(userId, input) {
  if (!isAuthorActive(userId)) {
    throw new AppError('Suspended or inactive users cannot create posts', 403);
  }

  const postId = nextPostId();
  const post = {
    post_id: postId,
    author_id: userId,
    post_type: 'VIDEO',
    status: 'PUBLISHED',
    statusBeforeAccountDeletion: null,
    moderationVersion: 0,
    deleted_at: null,
    created_at: new Date().toISOString(),
  };
  const video = {
    post_id: postId,
    title: input.title,
    video_url: input.video_url,
    thumbnail_url: input.thumbnail_url ?? null,
    duration: input.duration ?? 0,
    transcript: input.transcript ?? null,
  };

  MOCK_POSTS.push(post);
  MOCK_VIDEOS.push(video);

  return hydratePost(post);
}
