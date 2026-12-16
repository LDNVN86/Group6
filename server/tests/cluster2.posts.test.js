import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { scoreRelatedPost } from '../src/modules/posts/posts.service.js';
import {
  addAttachmentSchema,
  createPostSchema,
  listMyPostsQuerySchema,
  listPostsQuerySchema,
  relatedPostsQuerySchema,
  trendingPostsQuerySchema,
  updatePostSchema,
} from '../src/modules/posts/posts.validation.js';

let server;
let baseUrl;
let ownerUser;
let otherUser;
let ownerHeaders;
let otherHeaders;

async function api(path, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, body: json };
}

function makeAuthHeaders(user) {
  const token = jwt.sign(
    {
      userId: user.user_id,
      role: user.role,
      tokenVersion: user.tokenVersion,
    },
    env.JWT_SECRET,
    { expiresIn: '15m' },
  );
  return { Authorization: `Bearer ${token}` };
}

describe('Posts Module — Unit & Integration Suite (REQ-GST-01, REQ-USR-02, REQ-USR-03)', () => {
  before(async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    ownerUser = await prisma.user.create({
      data: {
        email: `__c2_posts_owner_${suffix}@example.local`,
        password_hash: 'test-hash-not-used',
        full_name: 'Posts Test Owner',
        role: 2,
        status: 'ACTIVE',
      },
    });
    otherUser = await prisma.user.create({
      data: {
        email: `__c2_posts_other_${suffix}@example.local`,
        password_hash: 'test-hash-not-used',
        full_name: 'Posts Test Other',
        role: 2,
        status: 'ACTIVE',
      },
    });
    ownerHeaders = makeAuthHeaders(ownerUser);
    otherHeaders = makeAuthHeaders(otherUser);

    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api/v1`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (ownerUser) {
      await prisma.user.delete({ where: { user_id: ownerUser.user_id } }).catch(() => {});
    }
    if (otherUser) {
      await prisma.user.delete({ where: { user_id: otherUser.user_id } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  describe('Unit: Validation schemas & related-post scoring', () => {
    it('applies default pagination and sort values in listPostsQuerySchema', () => {
      const parsed = listPostsQuerySchema.parse({});
      assert.equal(parsed.page, 1);
      assert.equal(parsed.limit, 10);
      assert.equal(parsed.sort, 'latest');
    });

    it('rejects minDuration > maxDuration and out-of-range limit', () => {
      assert.throws(() =>
        listPostsQuerySchema.parse({ minDuration: '300', maxDuration: '120' }),
      );
      assert.throws(() => listPostsQuerySchema.parse({ limit: '999' }));
      assert.throws(() => relatedPostsQuerySchema.parse({ limit: '0' }));
      assert.throws(() => trendingPostsQuerySchema.parse({ days: '999' }));
    });

    it('validates discriminatedUnion for BLOG vs VIDEO createPostSchema', () => {
      const blog = createPostSchema.parse({
        post_type: 'BLOG',
        title: 'Salad bơ chay',
        content: 'Công thức nhanh 10 phút',
      });
      assert.equal(blog.post_type, 'BLOG');

      const video = createPostSchema.parse({
        post_type: 'VIDEO',
        title: 'Video nấu bún chay',
        video_url: 'https://www.youtube.com/watch?v=abc12345',
        duration: 240,
      });
      assert.equal(video.post_type, 'VIDEO');
      assert.equal(video.duration, 240);

      assert.throws(() =>
        createPostSchema.parse({
          post_type: 'VIDEO',
          title: 'Missing URL',
          video_url: 'not-a-url',
        }),
      );
    });

    it('requires at least one field in updatePostSchema and validates attachment URL', () => {
      assert.throws(() => updatePostSchema.parse({}));
      assert.throws(() =>
        addAttachmentSchema.parse({ file_url: 'invalid-url', file_type: 'IMAGE' }),
      );
      const validAtt = addAttachmentSchema.parse({
        file_url: 'https://example.com/photo.jpg',
      });
      assert.equal(validAtt.file_type, 'IMAGE');

      const myQuery = listMyPostsQuerySchema.parse({ status: 'PUBLISHED' });
      assert.equal(myQuery.status, 'PUBLISHED');
    });

    it('ranks candidate with shared categories higher in scoreRelatedPost', () => {
      const highMatch = {
        author_id: 99,
        post_type: 'BLOG',
        post_categories: [{ category_id: 1 }, { category_id: 2 }],
        _count: { post_votes: 5, comments: 2 },
      };
      const lowMatch = {
        author_id: 1,
        post_type: 'VIDEO',
        post_categories: [{ category_id: 99 }],
        _count: { post_votes: 0, comments: 0 },
      };

      const highScore = scoreRelatedPost(highMatch, [1, 2], 1, 'BLOG');
      const lowScore = scoreRelatedPost(lowMatch, [1, 2], 1, 'BLOG');
      assert.ok(highScore > lowScore);
    });
  });

  describe('Integration: Authentication, ownership, attachments, trending & related APIs', () => {
    it('rejects unauthenticated access to protected post endpoints with 401', async () => {
      const meRes = await api('/posts/me');
      assert.equal(meRes.status, 401);

      const statsRes = await api('/posts/me/stats');
      assert.equal(statsRes.status, 401);

      const createRes = await api('/posts', {
        method: 'POST',
        body: { post_type: 'BLOG', title: 'Unauth', content: 'Blocked' },
      });
      assert.equal(createRes.status, 401);
    });

    it('supports full VIDEO CRUD, attachment add/delete, and forbids non-owner edits with 403', async () => {
      let videoPostId;
      try {
        const createRes = await api('/posts', {
          method: 'POST',
          headers: ownerHeaders,
          body: {
            post_type: 'VIDEO',
            title: '__c2_video_pho_chay__',
            video_url: 'https://www.youtube.com/watch?v=c2videotest',
            thumbnail_url: 'https://example.com/thumb.jpg',
            duration: 185,
            transcript: 'Ninh củ cải trắng và nấm đông cô',
          },
        });
        assert.equal(createRes.status, 201);
        videoPostId = createRes.body.data.post_id;
        assert.equal(createRes.body.data.video.duration, 185);

        // Non-owner cannot update or delete
        const forbiddenUpdate = await api(`/posts/${videoPostId}`, {
          method: 'PUT',
          headers: otherHeaders,
          body: { title: 'Hacked title' },
        });
        assert.equal(forbiddenUpdate.status, 403);

        const forbiddenDelete = await api(`/posts/${videoPostId}`, {
          method: 'DELETE',
          headers: otherHeaders,
        });
        assert.equal(forbiddenDelete.status, 403);

        // Owner adds an attachment
        const addAttRes = await api(`/posts/${videoPostId}/attachments`, {
          method: 'POST',
          headers: ownerHeaders,
          body: {
            file_url: 'https://example.com/recipe-step.jpg',
            file_type: 'IMAGE',
            file_name: 'step-1.jpg',
          },
        });
        assert.equal(addAttRes.status, 201);
        const attachmentId = addAttRes.body.data.attachment_id;

        // Non-owner cannot delete attachment
        const forbiddenAttDel = await api(`/posts/${videoPostId}/attachments/${attachmentId}`, {
          method: 'DELETE',
          headers: otherHeaders,
        });
        assert.equal(forbiddenAttDel.status, 403);

        // Owner deletes attachment
        const delAttRes = await api(`/posts/${videoPostId}/attachments/${attachmentId}`, {
          method: 'DELETE',
          headers: ownerHeaders,
        });
        assert.equal(delAttRes.status, 200);
        assert.equal(delAttRes.body.data.deleted, true);

        // Filter by authorId and duration window
        const filterRes = await api(
          `/posts?authorId=${ownerUser.user_id}&minDuration=100&maxDuration=200`,
        );
        assert.equal(filterRes.status, 200);
        assert.ok(filterRes.body.data.items.some((p) => p.post_id === videoPostId));

        // Soft-delete post and verify public GET returns 404
        const ownerDel = await api(`/posts/${videoPostId}`, {
          method: 'DELETE',
          headers: ownerHeaders,
        });
        assert.equal(ownerDel.status, 200);

        const afterDelGet = await api(`/posts/${videoPostId}`);
        assert.equal(afterDelGet.status, 404);
      } finally {
        if (videoPostId) {
          await prisma.post.delete({ where: { post_id: videoPostId } }).catch(() => {});
        }
      }
    });

    it('returns trending posts, related posts, and accurate /posts/me/stats', async () => {
      const createdIds = [];
      try {
        const categories = await prisma.category.findMany({ take: 2, orderBy: { category_id: 'asc' } });
        const catIds = categories.map((c) => c.category_id);

        const p1 = await api('/posts', {
          method: 'POST',
          headers: ownerHeaders,
          body: {
            post_type: 'BLOG',
            title: '__c2_stats_blog_1__',
            content: 'Bài blog chay dùng để test related và stats',
            ...(catIds.length > 0 ? { categoryIds: [catIds[0]] } : {}),
          },
        });
        assert.equal(p1.status, 201);
        createdIds.push(p1.body.data.post_id);

        const p2 = await api('/posts', {
          method: 'POST',
          headers: ownerHeaders,
          body: {
            post_type: 'VIDEO',
            title: '__c2_stats_video_2__',
            video_url: 'https://www.youtube.com/watch?v=c2relatedvideo',
            duration: 95,
            ...(catIds.length > 0 ? { categoryIds: [catIds[0]] } : {}),
          },
        });
        assert.equal(p2.status, 201);
        createdIds.push(p2.body.data.post_id);

        // Add engagement from otherUser to p1
        const voteRes = await api(`/posts/${createdIds[0]}/vote`, {
          method: 'POST',
          headers: otherHeaders,
          body: { vote_type: 'UPVOTE' },
        });
        assert.equal(voteRes.status, 200);

        const cmtRes = await api(`/posts/${createdIds[0]}/comments`, {
          method: 'POST',
          headers: otherHeaders,
          body: { content: 'Bài viết rất hữu ích!' },
        });
        assert.equal(cmtRes.status, 201);

        const statsRes = await api('/posts/me/stats', { headers: ownerHeaders });
        assert.equal(statsRes.status, 200);
        assert.equal(statsRes.body.data.total_posts, 2);
        assert.equal(statsRes.body.data.by_type.BLOG, 1);
        assert.equal(statsRes.body.data.by_type.VIDEO, 1);
        assert.equal(statsRes.body.data.total_upvotes_received, 1);
        assert.equal(statsRes.body.data.total_comments_received, 1);

        const relatedRes = await api(`/posts/${createdIds[0]}/related?limit=5`);
        assert.equal(relatedRes.status, 200);
        assert.equal(relatedRes.body.data.source_post_id, createdIds[0]);
        assert.ok(relatedRes.body.data.items.every((item) => item.post_id !== createdIds[0]));
        assert.ok(relatedRes.body.data.items.some((item) => item.post_id === createdIds[1]));

        const trendingRes = await api('/posts/trending?days=30&limit=5');
        assert.equal(trendingRes.status, 200);
        assert.ok(Array.isArray(trendingRes.body.data.items));
        assert.ok(trendingRes.body.data.items.length >= 1);
        assert.equal(typeof trendingRes.body.data.items[0].engagement_score, 'number');

        const popularRes = await api('/posts?sort=popular&limit=5');
        assert.equal(popularRes.status, 200);
        assert.ok(Array.isArray(popularRes.body.data.items));
      } finally {
        for (const id of createdIds) {
          await prisma.post.delete({ where: { post_id: id } }).catch(() => {});
        }
        await prisma.notification
          .deleteMany({ where: { user_id: ownerUser.user_id } })
          .catch(() => {});
      }
    });
  });
});
