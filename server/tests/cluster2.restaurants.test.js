import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import {
  calculateHaversineKm,
  computeDishMatchScore,
  computeRatingBreakdown,
} from '../src/modules/restaurants/restaurants.service.js';
import {
  createReviewSchema,
  listRestaurantReviewsQuerySchema,
  listRestaurantsQuerySchema,
  nearbyRestaurantsQuerySchema,
  suggestRestaurantsQuerySchema,
  updateReviewSchema,
} from '../src/modules/restaurants/restaurants.validation.js';

let server;
let baseUrl;
let reviewerUser;
let otherUser;
let reviewerHeaders;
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

describe('Restaurants Module — Unit & Integration Suite (REQ-USR-05, REQ-USR-06)', () => {
  before(async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    reviewerUser = await prisma.user.create({
      data: {
        email: `__c2_rest_reviewer_${suffix}@example.local`,
        password_hash: 'test-hash-not-used',
        full_name: 'Restaurant Reviewer',
        role: 2,
        status: 'ACTIVE',
      },
    });
    otherUser = await prisma.user.create({
      data: {
        email: `__c2_rest_other_${suffix}@example.local`,
        password_hash: 'test-hash-not-used',
        full_name: 'Restaurant Other Member',
        role: 2,
        status: 'ACTIVE',
      },
    });
    reviewerHeaders = makeAuthHeaders(reviewerUser);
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
    if (reviewerUser) {
      await prisma.user.delete({ where: { user_id: reviewerUser.user_id } }).catch(() => {});
    }
    if (otherUser) {
      await prisma.user.delete({ where: { user_id: otherUser.user_id } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  describe('Unit: Haversine math, rating breakdown, dish scoring & Zod validation', () => {
    it('computes 0 km for identical coordinates and symmetric distance for HCM-Hanoi', () => {
      assert.equal(calculateHaversineKm(10.7769, 106.6951, 10.7769, 106.6951), 0);

      const d1 = calculateHaversineKm(10.7769, 106.6951, 21.0285, 105.8542);
      const d2 = calculateHaversineKm(21.0285, 105.8542, 10.7769, 106.6951);
      assert.equal(d1, d2);
      assert.ok(d1 > 1100 && d1 < 1200, `Expected ~1140 km between HCM and Hanoi, got ${d1}`);
    });

    it('aggregates 1..5 star distribution in computeRatingBreakdown', () => {
      const breakdown = computeRatingBreakdown([
        { stars: 5 },
        { stars: 5 },
        { stars: 4 },
        { stars: 2 },
      ]);
      assert.deepEqual(breakdown, { 1: 0, 2: 1, 3: 0, 4: 1, 5: 2, total: 4 });
    });

    it('ranks exact dish matches above partial matches and best-sellers above regular items', () => {
      const exactBestSeller = computeDishMatchScore(
        { recipe_name: 'Phở Chay', description: '', is_best_seller: true },
        'phở chay',
      );
      const partial = computeDishMatchScore(
        { recipe_name: 'Đặc sản Phở Chay Huế', description: '', is_best_seller: false },
        'phở chay',
      );
      const descOnly = computeDishMatchScore(
        { recipe_name: 'Bún Huế', description: 'Nước dùng kiểu phở chay', is_best_seller: false },
        'phở chay',
      );
      assert.ok(exactBestSeller > partial);
      assert.ok(partial > descOnly);
    });

    it('validates query and review schemas cleanly', () => {
      const listQ = listRestaurantsQuerySchema.parse({
        isIngredientShop: 'false',
        separateKitchen: 'true',
        minRating: '4',
        sort: 'name_asc',
      });
      assert.equal(listQ.isIngredientShop, false);
      assert.equal(listQ.separateKitchen, true);
      assert.equal(listQ.minRating, 4);
      assert.equal(listQ.sort, 'name_asc');

      assert.throws(() => nearbyRestaurantsQuerySchema.parse({ lat: 200, lng: 106 }));
      assert.throws(() => suggestRestaurantsQuerySchema.parse({ food: '  ' }));
      assert.throws(() => createReviewSchema.parse({ stars: 6, content: 'Quá 5 sao' }));
      assert.throws(() => updateReviewSchema.parse({}));

      const revQ = listRestaurantReviewsQuerySchema.parse({ stars: '5', sort: 'highest' });
      assert.equal(revQ.stars, 5);
      assert.equal(revQ.sort, 'highest');
    });
  });

  describe('Integration: Cities, filtered search/suggest, and review CRUD', () => {
    it('lists cities summary and applies minRating/separateKitchen/sort filters', async () => {
      const citiesRes = await api('/restaurants/cities');
      assert.equal(citiesRes.status, 200);
      assert.ok(citiesRes.body.data.total_cities >= 1);
      assert.ok(Array.isArray(citiesRes.body.data.items));
      assert.equal(typeof citiesRes.body.data.items[0].total, 'number');

      const filteredRes = await api('/restaurants?minRating=4&sort=name_asc&limit=5');
      assert.equal(filteredRes.status, 200);
      const items = filteredRes.body.data.items;
      assert.ok(items.every((r) => (r.rating ?? 0) >= 4));
      for (let i = 1; i < items.length; i += 1) {
        assert.ok(items[i - 1].name.localeCompare(items[i].name) <= 0);
      }
    });

    it('filters food-to-shop suggestions by maxPrice and returns match_score', async () => {
      const suggestRes = await api(`/restaurants/suggest?food=${encodeURIComponent('Phở')}&maxPrice=150000`);
      assert.equal(suggestRes.status, 200);
      for (const shop of suggestRes.body.data.items) {
        assert.equal(typeof shop.match_score, 'number');
        assert.ok(shop.matched_dishes.length >= 1);
        for (const dish of shop.matched_dishes) {
          assert.ok(dish.price !== null && dish.price <= 150000);
        }
      }
    });

    it('lists paginated reviews with breakdown and allows author PUT/DELETE with rating recalculation', async () => {
      const listRes = await api('/restaurants');
      const target = listRes.body.data.items[0];
      assert.ok(target, 'Expected at least one seeded restaurant');
      const originalRating = target.rating;

      let reviewId;
      try {
        const createRes = await api(`/restaurants/${target.restaurant_id}/reviews`, {
          method: 'POST',
          headers: reviewerHeaders,
          body: { stars: 3, content: '__c2_review_initial__' },
        });
        assert.equal(createRes.status, 201);
        reviewId = createRes.body.data.review.review_id;

        const reviewsList = await api(`/restaurants/${target.restaurant_id}/reviews?sort=newest`);
        assert.equal(reviewsList.status, 200);
        assert.ok(reviewsList.body.data.rating_breakdown);
        assert.ok(reviewsList.body.data.items.some((r) => r.review_id === reviewId));

        // Non-owner cannot edit or delete someone else's review
        const forbiddenEdit = await api(`/restaurants/${target.restaurant_id}/reviews/${reviewId}`, {
          method: 'PUT',
          headers: otherHeaders,
          body: { stars: 1, content: 'Cố sửa review của người khác' },
        });
        assert.equal(forbiddenEdit.status, 403);

        const forbiddenDelete = await api(`/restaurants/${target.restaurant_id}/reviews/${reviewId}`, {
          method: 'DELETE',
          headers: otherHeaders,
        });
        assert.equal(forbiddenDelete.status, 403);

        // Author updates review
        const updateRes = await api(`/restaurants/${target.restaurant_id}/reviews/${reviewId}`, {
          method: 'PUT',
          headers: reviewerHeaders,
          body: { stars: 5, content: '__c2_review_updated__' },
        });
        assert.equal(updateRes.status, 200);
        assert.equal(updateRes.body.data.review.stars, 5);
        assert.equal(updateRes.body.data.review.content, '__c2_review_updated__');
        assert.equal(typeof updateRes.body.data.updated_rating, 'number');

        // Author deletes review
        const deleteRes = await api(`/restaurants/${target.restaurant_id}/reviews/${reviewId}`, {
          method: 'DELETE',
          headers: reviewerHeaders,
        });
        assert.equal(deleteRes.status, 200);
        assert.equal(deleteRes.body.data.deleted, true);
        reviewId = null;

        // Deleting again returns 404
        const deleteMissing = await api(
          `/restaurants/${target.restaurant_id}/reviews/99999999`,
          {
            method: 'DELETE',
            headers: reviewerHeaders,
          },
        );
        assert.equal(deleteMissing.status, 404);
      } finally {
        if (reviewId) {
          await prisma.restaurantReview.delete({ where: { review_id: reviewId } }).catch(() => {});
        }
        await prisma.restaurant
          .update({
            where: { restaurant_id: target.restaurant_id },
            data: { rating: originalRating },
          })
          .catch(() => {});
      }
    });
  });
});
