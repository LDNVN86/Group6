import bcrypt from 'bcryptjs';

const adminPasswordHash = bcrypt.hashSync('Admin123!', 10);
const memberPasswordHash = bcrypt.hashSync('Member123!', 10);

/**
 * In-memory mock data lists matching User, Post, Blog, and Video models in schema.prisma.
 */
export const MOCK_USERS = [
  {
    user_id: 1,
    email: 'admin@veganplatform.com',
    password_hash: adminPasswordHash,
    tokenVersion: 0,
    full_name: 'Platform Admin',
    role: 1,
    status: 'ACTIVE',
    deleted_at: null,
    created_at: '2026-11-01T08:00:00.000Z',
  },
  {
    user_id: 2,
    email: 'linh.nguyen@example.com',
    password_hash: memberPasswordHash,
    tokenVersion: 0,
    full_name: 'Linh Nguyen',
    role: 2,
    status: 'ACTIVE',
    deleted_at: null,
    created_at: '2026-11-10T09:15:00.000Z',
  },
  {
    user_id: 3,
    email: 'minh.tran@example.com',
    password_hash: memberPasswordHash,
    tokenVersion: 0,
    full_name: 'Minh Tran',
    role: 2,
    status: 'ACTIVE',
    deleted_at: null,
    created_at: '2026-11-15T14:30:00.000Z',
  },
  {
    user_id: 4,
    email: 'hoa.le@example.com',
    password_hash: memberPasswordHash,
    tokenVersion: 0,
    full_name: 'Hoa Le',
    role: 2,
    status: 'SUSPENDED',
    deleted_at: null,
    created_at: '2026-11-18T11:00:00.000Z',
  },
  {
    user_id: 5,
    email: 'an.pham@example.com',
    password_hash: memberPasswordHash,
    tokenVersion: 0,
    full_name: 'An Pham',
    role: 2,
    status: 'ACTIVE',
    deleted_at: null,
    created_at: '2026-11-22T16:45:00.000Z',
  },
];

export const MOCK_POSTS = [
  {
    post_id: 1,
    author_id: 2,
    post_type: 'BLOG',
    status: 'PUBLISHED',
    statusBeforeAccountDeletion: null,
    moderationVersion: 1,
    deleted_at: null,
    created_at: '2026-11-25T08:00:00.000Z',
  },
  {
    post_id: 2,
    author_id: 2,
    post_type: 'VIDEO',
    status: 'PUBLISHED',
    statusBeforeAccountDeletion: null,
    moderationVersion: 1,
    deleted_at: null,
    created_at: '2026-11-26T10:30:00.000Z',
  },
  {
    post_id: 3,
    author_id: 3,
    post_type: 'BLOG',
    status: 'PUBLISHED',
    statusBeforeAccountDeletion: null,
    moderationVersion: 1,
    deleted_at: null,
    created_at: '2026-11-27T07:20:00.000Z',
  },
  {
    post_id: 4,
    author_id: 3,
    post_type: 'VIDEO',
    status: 'PUBLISHED',
    statusBeforeAccountDeletion: null,
    moderationVersion: 1,
    deleted_at: null,
    created_at: '2026-11-28T13:10:00.000Z',
  },
  {
    post_id: 5,
    author_id: 4,
    post_type: 'BLOG',
    status: 'PUBLISHED',
    statusBeforeAccountDeletion: null,
    moderationVersion: 1,
    deleted_at: null,
    created_at: '2026-11-29T15:00:00.000Z',
  },
  {
    post_id: 6,
    author_id: 4,
    post_type: 'VIDEO',
    status: 'PUBLISHED',
    statusBeforeAccountDeletion: null,
    moderationVersion: 1,
    deleted_at: null,
    created_at: '2026-11-30T11:45:00.000Z',
  },
  {
    post_id: 7,
    author_id: 5,
    post_type: 'BLOG',
    status: 'PUBLISHED',
    statusBeforeAccountDeletion: null,
    moderationVersion: 1,
    deleted_at: null,
    created_at: '2026-12-01T09:00:00.000Z',
  },
];

export const MOCK_BLOGS = [
  {
    post_id: 1,
    title: '5 Quick 15-Minute Vegan Lunches for Busy Weekdays',
    content:
      'Try sesame tofu bowls, chickpea avocado wraps, miso soba noodles, creamy lentil soup, and roasted veggie quinoa.',
    attached_video_id: 2,
  },
  {
    post_id: 3,
    title: 'Complete Guide to Plant-Based Protein Sources',
    content:
      'Tempeh, edamame, lentils, seitan, hemp seeds, and nutritional yeast make hitting daily protein goals effortless.',
    attached_video_id: null,
  },
  {
    post_id: 5,
    title: 'Raw Vegan Dessert Ideas Without Refined Sugar',
    content:
      'Date-sweetened cacao truffles, chia berry parfaits, and cashew lemon tarts you can chill in 20 minutes.',
    attached_video_id: null,
  },
  {
    post_id: 7,
    title: 'Meal Prepping a 7-Day High-Fiber Vegetarian Menu',
    content:
      'Batch-cook brown rice, roast two trays of seasonal vegetables, and pair with three rotating tahini and herb dressings.',
    attached_video_id: null,
  },
];

export const MOCK_VIDEOS = [
  {
    post_id: 2,
    title: 'How to Make Rich Vegan Pho Broth from Roasted Veggies',
    video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    thumbnail_url: 'https://placehold.co/640x360?text=Vegan+Pho',
    duration: 480,
    transcript: 'Char ginger and onion, simmer with star anise, cinnamon, radish, and shiitake mushrooms for 45 minutes.',
  },
  {
    post_id: 4,
    title: 'Crispy Air-Fried Tofu & Broccoli Stir-Fry Tutorial',
    video_url: 'https://www.youtube.com/watch?v=oHg5SJYRHA0',
    thumbnail_url: 'https://placehold.co/640x360?text=Tofu+Stir+Fry',
    duration: 325,
    transcript: 'Press extra-firm tofu for 15 minutes, toss with cornstarch and tamari, air-fry at 200C for 14 minutes.',
  },
  {
    post_id: 6,
    title: '5-Minute Green Smoothie Bowl for Post-Workout Recovery',
    video_url: 'https://www.youtube.com/watch?v=ysz5S6PUM-U',
    thumbnail_url: 'https://placehold.co/640x360?text=Smoothie+Bowl',
    duration: 195,
    transcript: 'Blend frozen banana, baby spinach, pea protein, and oat milk until thick, then top with pumpkin seeds.',
  },
];

export function nextUserId() {
  return MOCK_USERS.reduce((max, u) => Math.max(max, u.user_id), 0) + 1;
}

export function nextPostId() {
  return MOCK_POSTS.reduce((max, p) => Math.max(max, p.post_id), 0) + 1;
}

export function hydratePost(post) {
  const author = MOCK_USERS.find((u) => u.user_id === post.author_id) ?? null;
  const blog = post.post_type === 'BLOG' ? MOCK_BLOGS.find((b) => b.post_id === post.post_id) ?? null : null;
  const video = post.post_type === 'VIDEO' ? MOCK_VIDEOS.find((v) => v.post_id === post.post_id) ?? null : null;

  return {
    ...post,
    author: author
      ? {
          user_id: author.user_id,
          full_name: author.full_name,
          email: author.email,
          status: author.status,
          role: author.role,
        }
      : null,
    blog,
    video,
  };
}
