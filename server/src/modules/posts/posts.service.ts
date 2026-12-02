import type { ListPostsQuery } from './posts.validation.js';

/**
 * Prototype mock data matching Post + Blog / Video models in server/prisma/schema.prisma.
 * Replace these arrays with Prisma queries (`prisma.post.findMany(...)`) once DB seed is ready.
 */
const MOCK_POSTS = [
  {
    post_id: 1,
    author_id: 1,
    post_type: 'BLOG',
    status: 'PUBLISHED',
    created_at: '2026-12-01T08:00:00.000Z',
    author: { user_id: 1, full_name: 'Group6 Admin' },
    blog: {
      post_id: 1,
      title: '5 Món Chay Thanh Đạm Dễ Làm Trong 15 Phút',
      content: 'Đậu hũ sốt cà chua, canh rong biển đậu hũ non, salad bơ hạt chia...',
      attached_video_id: null,
    },
    video: null,
    categories: ['Món chính (Main Course)'],
  },
  {
    post_id: 2,
    author_id: 1,
    post_type: 'VIDEO',
    status: 'PUBLISHED',
    created_at: '2026-12-02T09:30:00.000Z',
    author: { user_id: 1, full_name: 'Group6 Admin' },
    blog: null,
    video: {
      post_id: 2,
      title: 'Cách Nấu Phở Chay Nước Dùng Ngọt Tự Nhiên Từ Rau Củ',
      video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      thumbnail_url: 'https://placehold.co/640x360?text=Pho+Chay',
      duration: 480,
    },
    categories: ['Món chính (Main Course)', 'Món canh & Súp (Soup)'],
  },
];

export async function listPosts(query: ListPostsQuery) {
  let items = MOCK_POSTS.filter((p) => p.status === 'PUBLISHED');

  if (query.type) {
    items = items.filter((p) => p.post_type === query.type);
  }

  if (query.search) {
    const kw = query.search.toLowerCase();
    items = items.filter((p) => {
      const title = p.blog?.title ?? p.video?.title ?? '';
      const content = p.blog?.content ?? '';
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

export async function getPostById(postId: number) {
  return MOCK_POSTS.find((p) => p.post_id === postId && p.status === 'PUBLISHED') ?? null;
}
