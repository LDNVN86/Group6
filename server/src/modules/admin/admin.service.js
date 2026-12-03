import { MOCK_POSTS, MOCK_USERS, hydratePost } from '../../data/mockStore.js';
import { AppError } from '../../middleware/error.middleware.js';
import { ROLES } from '../../middleware/rbac.middleware.js';
import { formatUser } from '../auth/auth.service.js';

function summarizeMember(user) {
  const posts = MOCK_POSTS.filter((p) => p.author_id === user.user_id && !p.deleted_at);
  return {
    ...formatUser(user),
    postCount: posts.length,
    blogCount: posts.filter((p) => p.post_type === 'BLOG').length,
    videoCount: posts.filter((p) => p.post_type === 'VIDEO').length,
  };
}

export async function listMembers(query) {
  let members = MOCK_USERS.filter((u) => u.role === ROLES.MEMBER && !u.deleted_at);

  if (query.status) {
    members = members.filter((u) => u.status === query.status);
  }

  if (query.q) {
    const kw = query.q.toLowerCase();
    members = members.filter(
      (u) =>
        u.full_name.toLowerCase().includes(kw) ||
        u.email.toLowerCase().includes(kw) ||
        String(u.user_id) === kw,
    );
  }

  const total = members.length;
  const start = (query.page - 1) * query.limit;
  const items = members.slice(start, start + query.limit).map(summarizeMember);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getMemberDetail(userId) {
  const user = MOCK_USERS.find((u) => u.user_id === userId && u.role === ROLES.MEMBER && !u.deleted_at);
  if (!user) {
    throw new AppError('Member not found', 404);
  }

  const posts = MOCK_POSTS
    .filter((p) => p.author_id === user.user_id && !p.deleted_at)
    .map(hydratePost);

  return {
    ...formatUser(user),
    posts,
    blogs: posts.filter((p) => p.post_type === 'BLOG').map((p) => ({ ...p.blog, post: p })),
    videos: posts.filter((p) => p.post_type === 'VIDEO').map((p) => ({ ...p.video, post: p })),
  };
}

export async function updateMemberStatus(userId, nextStatus) {
  const user = MOCK_USERS.find((u) => u.user_id === userId && u.role === ROLES.MEMBER && !u.deleted_at);
  if (!user) {
    throw new AppError('Member not found', 404);
  }

  const resolvedStatus = nextStatus ?? (user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE');
  user.status = resolvedStatus;

  // Revoke active sessions immediately when suspending a member.
  if (resolvedStatus === 'SUSPENDED') {
    user.tokenVersion += 1;
  }

  return summarizeMember(user);
}
