import { mockStore } from '../admin/admin.mock.data.js';

function formatPublicPost(post) {
  const author = mockStore.members.find((m) => m.user_id === post.author_id);
  const categories = (post.category_ids ?? [])
    .map((cid) => mockStore.categories.find((c) => c.category_id === cid)?.name)
    .filter(Boolean);

  return {
    post_id: post.post_id,
    author_id: post.author_id,
    post_type: post.post_type,
    status: post.status,
    created_at: post.created_at,
    votes_count: post.votes_count ?? 0,
    author: author
      ? { user_id: author.user_id, full_name: author.full_name }
      : { user_id: post.author_id, full_name: 'Group6 Member' },
    blog: post.blog,
    video: post.video,
    categories,
  };
}

export async function listPosts(query) {
  let items = mockStore.posts
    .filter((p) => p.status === 'PUBLISHED' && !p.deleted_at)
    .map(formatPublicPost);

  if (query.type) {
    items = items.filter((p) => p.post_type === query.type);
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
  const post = mockStore.posts.find(
    (p) => p.post_id === postId && p.status === 'PUBLISHED' && !p.deleted_at,
  );
  return post ? formatPublicPost(post) : null;
}
