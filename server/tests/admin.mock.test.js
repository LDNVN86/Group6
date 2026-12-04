import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createApp } from '../src/app.js';

let server;
let baseUrl;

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

describe('Admin Portal Mock CRUD API (all 9 tabs)', () => {
  before(async () => {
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
  });

  beforeEach(async () => {
    const res = await api('/admin/mock/reset', { method: 'POST' });
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
  });

  it('enforces Admin RBAC (Role 1) in mock mode', async () => {
    const guestRes = await api('/admin/dashboard', { headers: { 'x-mock-role': 'guest' } });
    assert.equal(guestRes.status, 401);

    const memberRes = await api('/admin/dashboard', { headers: { 'x-mock-role': '2' } });
    assert.equal(memberRes.status, 403);

    const memberTokenRes = await api('/admin/dashboard', {
      headers: { Authorization: 'Bearer mock-member-token' },
    });
    assert.equal(memberTokenRes.status, 403);

    const adminRes = await api('/admin/me', { headers: { 'x-mock-role': '1' } });
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.data.user.role, 1);
    assert.equal(adminRes.body.data.mockMode, true);
  });

  it('Tab 1 (dashboard): returns live aggregated overview and charts', async () => {
    const res = await api('/admin/dashboard');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.overview.totalMembers, 5);
    assert.equal(res.body.data.overview.totalPosts, 6);
    assert.equal(res.body.data.overview.totalCategories, 6);
    assert.equal(res.body.data.overview.pendingModerationJobs, 3);
    assert.ok(Array.isArray(res.body.data.charts.aiAccuracyByModel));
  });

  it('Tab 2 (members): full CRUD + list member posts + self-delete protection', async () => {
    // List
    const listRes = await api('/admin/members?search=Lan');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.items.length, 1);

    // Member posts
    const memberPosts = await api('/admin/members/2/posts');
    assert.equal(memberPosts.status, 200);
    assert.ok(memberPosts.body.data.items.length >= 2);

    // Create
    const created = await api('/admin/members', {
      method: 'POST',
      body: { email: 'new.vegan@example.com', full_name: 'Đỗ Hoàng Nam', role: 2, status: 'ACTIVE' },
    });
    assert.equal(created.status, 201);
    const id = created.body.data.user_id;

    // Duplicate email -> 409
    const dup = await api('/admin/members', {
      method: 'POST',
      body: { email: 'new.vegan@example.com', full_name: 'Duplicate', role: 2 },
    });
    assert.equal(dup.status, 409);

    // Read detail
    const detail = await api(`/admin/members/${id}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.full_name, 'Đỗ Hoàng Nam');

    // Update + status patch
    const updated = await api(`/admin/members/${id}`, {
      method: 'PATCH',
      body: { full_name: 'Đỗ Hoàng Nam Updated' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.full_name, 'Đỗ Hoàng Nam Updated');

    const statusRes = await api(`/admin/members/${id}/status`, {
      method: 'PATCH',
      body: { status: 'SUSPENDED' },
    });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.status, 'SUSPENDED');

    // Self-delete guard
    const selfDel = await api('/admin/members/1', { method: 'DELETE' });
    assert.equal(selfDel.status, 400);

    // Delete
    const deleted = await api(`/admin/members/${id}`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);
    const afterDel = await api(`/admin/members/${id}`);
    assert.equal(afterDel.status, 404);
  });

  it('Tab 3 (posts): full CRUD for BLOG and VIDEO posts', async () => {
    const listVideos = await api('/admin/posts?type=VIDEO');
    assert.equal(listVideos.status, 200);
    assert.ok(listVideos.body.data.items.every((p) => p.post_type === 'VIDEO'));

    const createdBlog = await api('/admin/posts', {
      method: 'POST',
      body: {
        author_id: 2,
        post_type: 'BLOG',
        title: 'Cách Làm Sữa Hạt Điều Không Tách Nước',
        content: 'Ngâm hạt điều 2 giờ, xay cùng nước ấm và một chút muối hồng...',
        category_ids: [6],
      },
    });
    assert.equal(createdBlog.status, 201);
    const postId = createdBlog.body.data.post_id;

    const updated = await api(`/admin/posts/${postId}`, {
      method: 'PATCH',
      body: { title: 'Cách Làm Sữa Hạt Điều Siêu Mịn', status: 'HIDDEN' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.blog.title, 'Cách Làm Sữa Hạt Điều Siêu Mịn');
    assert.equal(updated.body.data.status, 'HIDDEN');

    const statusPatch = await api(`/admin/posts/${postId}/status`, {
      method: 'PATCH',
      body: { status: 'PUBLISHED' },
    });
    assert.equal(statusPatch.status, 200);
    assert.equal(statusPatch.body.data.status, 'PUBLISHED');

    const del = await api(`/admin/posts/${postId}`, { method: 'DELETE' });
    assert.equal(del.status, 200);
  });

  it('Tab 4 (comments): full CRUD + filter by AI flag', async () => {
    const flagged = await api('/admin/comments?is_flagged_by_ai=true');
    assert.equal(flagged.status, 200);
    assert.ok(flagged.body.data.items.length >= 2);

    const created = await api('/admin/comments', {
      method: 'POST',
      body: { post_id: 1, user_id: 2, content: 'Rất hữu ích!' },
    });
    assert.equal(created.status, 201);
    const commentId = created.body.data.comment_id;

    const updated = await api(`/admin/comments/${commentId}`, {
      method: 'PATCH',
      body: { content: 'Rất hữu ích và dễ nấu!', status: 'HIDDEN' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.status, 'HIDDEN');

    const del = await api(`/admin/comments/${commentId}`, { method: 'DELETE' });
    assert.equal(del.status, 200);
  });

  it('Tab 5 (categories & diet-types): full CRUD', async () => {
    const createCat = await api('/admin/categories', {
      method: 'POST',
      body: { name: 'Món cuốn chay (Vegan Rolls)' },
    });
    assert.equal(createCat.status, 201);
    const catId = createCat.body.data.category_id;

    const updateCat = await api(`/admin/categories/${catId}`, {
      method: 'PATCH',
      body: { name: 'Gỏi & Món cuốn chay' },
    });
    assert.equal(updateCat.status, 200);
    assert.equal(updateCat.body.data.name, 'Gỏi & Món cuốn chay');

    const delCat = await api(`/admin/categories/${catId}`, { method: 'DELETE' });
    assert.equal(delCat.status, 200);

    const createDiet = await api('/admin/diet-types', {
      method: 'POST',
      body: { name: 'Ăn chay thô (Raw Vegan)', description: 'Không nấu chín quá 48°C.' },
    });
    assert.equal(createDiet.status, 201);
    const dietId = createDiet.body.data.diet_type_id;

    const updateDiet = await api(`/admin/diet-types/${dietId}`, {
      method: 'PATCH',
      body: { description: 'Chế độ ăn thực vật tươi sống.' },
    });
    assert.equal(updateDiet.status, 200);

    const delDiet = await api(`/admin/diet-types/${dietId}`, { method: 'DELETE' });
    assert.equal(delDiet.status, 200);
  });

  it('Tab 6 (ai-moderation): list, create, review (updates linked Post/Comment), delete', async () => {
    const queue = await api('/admin/ai-moderation?reviewStatus=PENDING_REVIEW');
    assert.equal(queue.status, 200);
    assert.equal(queue.body.data.items.length, 3);

    // Admin removes flagged post #4 via moderation job mod-job-1
    const reviewed = await api('/admin/ai-moderation/mod-job-1/review', {
      method: 'PATCH',
      body: { decision: 'REMOVE', note: 'Xác nhận quảng cáo spam' },
    });
    assert.equal(reviewed.status, 200);
    assert.equal(reviewed.body.data.reviewStatus, 'REMOVED');
    assert.equal(reviewed.body.data.applied, true);

    // Verify linked post #4 is now HIDDEN
    const post4 = await api('/admin/posts/4');
    assert.equal(post4.status, 200);
    assert.equal(post4.body.data.status, 'HIDDEN');

    // Create & delete a moderation job
    const createdJob = await api('/admin/ai-moderation', {
      method: 'POST',
      body: {
        userId: 3,
        commentId: 1,
        content: 'Mock flagged comment for test',
        severity: 'LOW',
      },
    });
    assert.equal(createdJob.status, 201);

    const delJob = await api(`/admin/ai-moderation/${createdJob.body.data.id}`, { method: 'DELETE' });
    assert.equal(delJob.status, 200);
  });

  it('Tab 7 (ai-monitor): metrics + full CRUD on AI logs', async () => {
    const metrics = await api('/admin/ai-monitor/metrics');
    assert.equal(metrics.status, 200);
    assert.ok(metrics.body.data.summary.totalRequests >= 8);
    assert.ok(metrics.body.data.byModel.length >= 4);

    const createdLog = await api('/admin/ai-monitor/logs', {
      method: 'POST',
      body: {
        modelName: 'gemini-2.0-flash',
        action: 'CHAT_TEST',
        status: 'WARNING',
        latencyMs: 950,
        accuracyScore: 0.82,
        errorFeedback: 'Slow response during peak load',
      },
    });
    assert.equal(createdLog.status, 201);
    const logId = createdLog.body.data.logId;

    const updatedLog = await api(`/admin/ai-monitor/logs/${logId}`, {
      method: 'PATCH',
      body: { status: 'SUCCESS', errorFeedback: 'Resolved after prompt tuning' },
    });
    assert.equal(updatedLog.status, 200);
    assert.equal(updatedLog.body.data.status, 'SUCCESS');

    const delLog = await api(`/admin/ai-monitor/logs/${logId}`, { method: 'DELETE' });
    assert.equal(delLog.status, 200);
  });

  it('Tab 8 (ai-management): full CRUD on AI models + AI generations listing/deletion', async () => {
    const models = await api('/admin/ai-models');
    assert.equal(models.status, 200);
    assert.equal(models.body.data.length, 5);

    const createdModel = await api('/admin/ai-models', {
      method: 'POST',
      body: {
        key: 'video_summarizer',
        name: 'Auto Video Recipe Summarizer',
        modelName: 'whisper-v3 + gemini-2.0-flash',
        provider: 'OpenAI / Google',
        version: '1.0.0',
      },
    });
    assert.equal(createdModel.status, 201);
    const modelId = createdModel.body.data.id;

    const updatedModel = await api(`/admin/ai-models/${modelId}`, {
      method: 'PATCH',
      body: { enabled: false, status: 'PAUSED', lastInterventionNote: 'Tạm dừng để kiểm thử batch queue' },
    });
    assert.equal(updatedModel.status, 200);
    assert.equal(updatedModel.body.data.enabled, false);
    assert.equal(updatedModel.body.data.status, 'PAUSED');

    const delModel = await api(`/admin/ai-models/${modelId}`, { method: 'DELETE' });
    assert.equal(delModel.status, 200);

    const gens = await api('/admin/ai-generations?type=CHAT');
    assert.equal(gens.status, 200);
    assert.ok(gens.body.data.items.length >= 1);

    const delGen = await api('/admin/ai-generations/gen-4', { method: 'DELETE' });
    assert.equal(delGen.status, 200);
  });

  it('Tab 9 (reports): full CRUD + resolution action on target content', async () => {
    const created = await api('/admin/reports', {
      method: 'POST',
      body: { reporter_id: 4, comment_id: 2, reason: 'Test report for verification' },
    });
    assert.equal(created.status, 201);
    const reportId = created.body.data.report_id;

    // Resolve report & hide target comment #2
    const resolved = await api(`/admin/reports/${reportId}`, {
      method: 'PATCH',
      body: {
        status: 'RESOLVED',
        resolution_note: 'Đã kiểm tra và ẩn bình luận',
        actionOnTarget: 'HIDE_CONTENT',
      },
    });
    assert.equal(resolved.status, 200);
    assert.equal(resolved.body.data.status, 'RESOLVED');

    const comment2 = await api('/admin/comments/2');
    assert.equal(comment2.status, 200);
    assert.equal(comment2.body.data.status, 'HIDDEN');

    const del = await api(`/admin/reports/${reportId}`, { method: 'DELETE' });
    assert.equal(del.status, 200);
  });
});
