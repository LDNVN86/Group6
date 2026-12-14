import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { calculateHaversineKm } from '../src/modules/restaurants/restaurants.service.js';

let server;
let baseUrl;
let authHeaders;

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

describe('BE Cluster 2 APIs (posts, interactions, restaurants)', () => {
  before(async () => {
    const adminUser = await prisma.user.findFirst({
      where: { status: 'ACTIVE', deleted_at: null },
      orderBy: { user_id: 'asc' },
      select: { user_id: true, role: true, tokenVersion: true },
    });
    assert.ok(adminUser, 'At least one active user must exist in database');

    const token = jwt.sign(
      {
        userId: adminUser.user_id,
        role: adminUser.role,
        tokenVersion: adminUser.tokenVersion,
      },
      env.JWT_SECRET,
      { expiresIn: '10m' },
    );
    authHeaders = { Authorization: `Bearer ${token}` };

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
    await prisma.$disconnect();
  });

  describe('Module: posts (REQ-GST-01, REQ-USR-02, REQ-USR-03)', () => {
    it('lists public posts and filters by type=VIDEO', async () => {
      const allRes = await api('/posts');
      assert.equal(allRes.status, 200);
      assert.equal(allRes.body.success, true);
      assert.ok(Array.isArray(allRes.body.data.items));
      assert.ok(allRes.body.data.items.length >= 1);
      assert.ok(allRes.body.data.pagination);

      const videoRes = await api('/posts?type=VIDEO');
      assert.equal(videoRes.status, 200);
      assert.equal(videoRes.body.success, true);
      for (const item of videoRes.body.data.items) {
        assert.equal(item.post_type, 'VIDEO');
      }
    });

    it('rejects invalid post payload with 400 validation error', async () => {
      const res = await api('/posts', {
        method: 'POST',
        headers: authHeaders,
        body: { post_type: 'BLOG', title: '' },
      });
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
    });

    it('creates, updates, and soft-deletes a BLOG post', async () => {
      let createdId;
      try {
        const createRes = await api('/posts', {
          method: 'POST',
          headers: authHeaders,
          body: {
            post_type: 'BLOG',
            title: '__test_cluster2_blog__',
            content: 'Nội dung test tự động cho Cluster 2',
          },
        });
        assert.equal(createRes.status, 201);
        assert.equal(createRes.body.success, true);
        createdId = createRes.body.data.post_id;

        const updateRes = await api(`/posts/${createdId}`, {
          method: 'PUT',
          headers: authHeaders,
          body: { title: '__test_cluster2_blog_updated__' },
        });
        assert.equal(updateRes.status, 200);
        assert.equal(updateRes.body.data.blog.title, '__test_cluster2_blog_updated__');

        const deleteRes = await api(`/posts/${createdId}`, {
          method: 'DELETE',
          headers: authHeaders,
        });
        assert.equal(deleteRes.status, 200);
        assert.equal(deleteRes.body.data.status, 'DELETED');
      } finally {
        if (createdId) {
          await prisma.post.delete({ where: { post_id: createdId } }).catch(() => {});
        }
      }
    });
  });

  describe('Module: interactions (REQ-USR-01, REQ-USR-02)', () => {
    it('creates, lists, updates, reports, and soft-deletes a comment', async () => {
      let tempPostId;
      let commentId;
      let reportId;
      try {
        const postRes = await api('/posts', {
          method: 'POST',
          headers: authHeaders,
          body: {
            post_type: 'BLOG',
            title: '__test_interaction_post__',
            content: 'Post dùng để test comments',
          },
        });
        assert.equal(postRes.status, 201);
        tempPostId = postRes.body.data.post_id;

        const createRes = await api(`/posts/${tempPostId}/comments`, {
          method: 'POST',
          headers: authHeaders,
          body: { content: '__test_comment__' },
        });
        assert.equal(createRes.status, 201);
        commentId = createRes.body.data.comment_id;

        const listRes = await api(`/posts/${tempPostId}/comments`);
        assert.equal(listRes.status, 200);
        assert.ok(listRes.body.data.items.some((c) => c.comment_id === commentId));

        const updateRes = await api(`/comments/${commentId}`, {
          method: 'PUT',
          headers: authHeaders,
          body: { content: '__test_comment_updated__' },
        });
        assert.equal(updateRes.status, 200);
        assert.equal(updateRes.body.data.content, '__test_comment_updated__');

        const reportRes = await api('/reports', {
          method: 'POST',
          headers: authHeaders,
          body: { comment_id: commentId, reason: 'Automated test report check' },
        });
        assert.equal(reportRes.status, 201);
        reportId = reportRes.body.data.report_id;

        const delRes = await api(`/comments/${commentId}`, {
          method: 'DELETE',
          headers: authHeaders,
        });
        assert.equal(delRes.status, 200);
        assert.equal(delRes.body.data.status, 'DELETED');
      } finally {
        if (reportId) {
          await prisma.report.delete({ where: { report_id: reportId } }).catch(() => {});
        }
        if (commentId) {
          await prisma.comment.delete({ where: { comment_id: commentId } }).catch(() => {});
        }
        if (tempPostId) {
          await prisma.post.delete({ where: { post_id: tempPostId } }).catch(() => {});
        }
      }
    });

    it('toggles UPVOTE -> DOWNVOTE -> REMOVED once per user on a post', async () => {
      let tempPostId;
      try {
        const postRes = await api('/posts', {
          method: 'POST',
          headers: authHeaders,
          body: {
            post_type: 'BLOG',
            title: '__test_vote_post__',
            content: 'Post dùng để test toggle vote',
          },
        });
        assert.equal(postRes.status, 201);
        tempPostId = postRes.body.data.post_id;

        const v1 = await api(`/posts/${tempPostId}/vote`, {
          method: 'POST',
          headers: authHeaders,
          body: { vote_type: 'UPVOTE' },
        });
        assert.equal(v1.status, 200);
        assert.equal(v1.body.data.action, 'CREATED');
        assert.equal(v1.body.data.summary.upvotes, 1);
        assert.equal(v1.body.data.summary.downvotes, 0);

        const v2 = await api(`/posts/${tempPostId}/vote`, {
          method: 'POST',
          headers: authHeaders,
          body: { vote_type: 'DOWNVOTE' },
        });
        assert.equal(v2.status, 200);
        assert.equal(v2.body.data.action, 'UPDATED');
        assert.equal(v2.body.data.summary.upvotes, 0);
        assert.equal(v2.body.data.summary.downvotes, 1);

        const v3 = await api(`/posts/${tempPostId}/vote`, {
          method: 'POST',
          headers: authHeaders,
          body: { vote_type: 'DOWNVOTE' },
        });
        assert.equal(v3.status, 200);
        assert.equal(v3.body.data.action, 'REMOVED');
        assert.equal(v3.body.data.summary.upvotes, 0);
        assert.equal(v3.body.data.summary.downvotes, 0);
      } finally {
        if (tempPostId) {
          await prisma.post.delete({ where: { post_id: tempPostId } }).catch(() => {});
        }
      }
    });
  });

  describe('Module: restaurants (REQ-USR-05, REQ-USR-06)', () => {
    it('computes Haversine distance accurately in kilometers', () => {
      const km = calculateHaversineKm(10.7769, 106.6951, 10.7798, 106.6912);
      assert.ok(km > 0.3 && km < 1.0, `Expected ~0.53 km, got ${km}`);
    });

    it('lists approved restaurants, finds nearby shops sorted by distance, and suggests by food', async () => {
      const listRes = await api('/restaurants');
      assert.equal(listRes.status, 200);
      assert.ok(listRes.body.data.items.length >= 1);

      const nearbyRes = await api('/restaurants/nearby?lat=10.7769&lng=106.6951&radius=15');
      assert.equal(nearbyRes.status, 200);
      const nearbyItems = nearbyRes.body.data.items;
      assert.ok(nearbyItems.length >= 1);
      for (let i = 1; i < nearbyItems.length; i += 1) {
        assert.ok(nearbyItems[i - 1].distance_km <= nearbyItems[i].distance_km);
      }

      const suggestRes = await api(`/restaurants/suggest?food=${encodeURIComponent('Phở')}`);
      assert.equal(suggestRes.status, 200);
      assert.ok(suggestRes.body.data.items.length >= 1);
      assert.ok(Array.isArray(suggestRes.body.data.items[0].matched_dishes));
      assert.ok(suggestRes.body.data.items[0].matched_dishes.length >= 1);

      const targetId = listRes.body.data.items[0].restaurant_id;
      const detailRes = await api(`/restaurants/${targetId}`);
      assert.equal(detailRes.status, 200);
      assert.ok(Array.isArray(detailRes.body.data.menu));
      assert.ok(Array.isArray(detailRes.body.data.best_sellers));
      assert.ok(detailRes.body.data.best_sellers.every((d) => d.is_best_seller === true));
      assert.ok(Array.isArray(detailRes.body.data.related_restaurants));
      assert.ok(detailRes.body.data.related_restaurants.every((r) => r.restaurant_id !== targetId));
    });

    it('submits a restaurant review and recalculates average rating', async () => {
      const listRes = await api('/restaurants');
      const target = listRes.body.data.items[0];
      assert.ok(target, 'Expected at least one seeded restaurant');

      let reviewId;
      try {
        const revRes = await api(`/restaurants/${target.restaurant_id}/reviews`, {
          method: 'POST',
          headers: authHeaders,
          body: { stars: 5, content: '__test_restaurant_review__' },
        });
        assert.equal(revRes.status, 201);
        assert.equal(revRes.body.success, true);
        assert.ok(typeof revRes.body.data.updated_rating === 'number');
        reviewId = revRes.body.data.review.review_id;
      } finally {
        if (reviewId) {
          await prisma.restaurantReview.delete({ where: { review_id: reviewId } }).catch(() => {});
          await prisma.restaurant.update({
            where: { restaurant_id: target.restaurant_id },
            data: { rating: target.rating },
          });
        }
      }
    });
  });
});
