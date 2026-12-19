import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import {
  createCommentSchema,
  createReportSchema,
  listCommentsQuerySchema,
  listMyReportsQuerySchema,
  listMyVotesQuerySchema,
  votePostSchema,
} from '../src/modules/interactions/interactions.validation.js';

let server;
let baseUrl;
let authorUser;
let memberUser;
let authorHeaders;
let memberHeaders;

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

describe('Interactions Module — Unit & Integration Suite (REQ-USR-01, REQ-USR-02)', () => {
  before(async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    authorUser = await prisma.user.create({
      data: {
        email: `__c2_inter_author_${suffix}@example.local`,
        password_hash: 'test-hash-not-used',
        full_name: 'Interactions Author',
        role: 2,
        status: 'ACTIVE',
      },
    });
    memberUser = await prisma.user.create({
      data: {
        email: `__c2_inter_member_${suffix}@example.local`,
        password_hash: 'test-hash-not-used',
        full_name: 'Interactions Member',
        role: 2,
        status: 'ACTIVE',
      },
    });
    authorHeaders = makeAuthHeaders(authorUser);
    memberHeaders = makeAuthHeaders(memberUser);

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
    if (authorUser) {
      await prisma.user.delete({ where: { user_id: authorUser.user_id } }).catch(() => {});
    }
    if (memberUser) {
      await prisma.user.delete({ where: { user_id: memberUser.user_id } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  describe('Unit: Interactions validation schemas', () => {
    it('enforces createCommentSchema and listCommentsQuerySchema rules', () => {
      assert.throws(() => createCommentSchema.parse({ content: '   ' }));
      assert.throws(() => createCommentSchema.parse({ content: 'a'.repeat(2001) }));

      const validComment = createCommentSchema.parse({ content: 'Món chay rất ngon!' });
      assert.equal(validComment.content, 'Món chay rất ngon!');

      const qDefault = listCommentsQuerySchema.parse({});
      assert.equal(qDefault.sort, 'newest');
      assert.equal(listCommentsQuerySchema.parse({ sort: 'oldest' }).sort, 'oldest');
    });

    it('rejects ambiguous or missing target in createReportSchema', () => {
      assert.throws(() => createReportSchema.parse({ reason: 'Thiếu đối tượng' }));
      assert.throws(() =>
        createReportSchema.parse({
          post_id: 1,
          comment_id: 2,
          reason: 'Không được gửi cả post_id và comment_id',
        }),
      );
      assert.throws(() =>
        createReportSchema.parse({
          post_id: 1,
          reason: 'abc',
        }),
      );

      const valid = createReportSchema.parse({
        post_id: '10',
        reason: 'Nội dung spam quảng cáo không phù hợp',
      });
      assert.equal(valid.post_id, 10);
    });

    it('validates votePostSchema, listMyVotesQuerySchema, and listMyReportsQuerySchema', () => {
      assert.equal(votePostSchema.parse({ vote_type: 'UPVOTE' }).vote_type, 'UPVOTE');
      assert.throws(() => votePostSchema.parse({ vote_type: 'LIKE' }));

      const myVotesQuery = listMyVotesQuerySchema.parse({ vote_type: 'DOWNVOTE' });
      assert.equal(myVotesQuery.vote_type, 'DOWNVOTE');

      const myReportsQuery = listMyReportsQuerySchema.parse({ status: 'REVIEWING' });
      assert.equal(myReportsQuery.status, 'REVIEWING');
      assert.throws(() => listMyReportsQuerySchema.parse({ status: 'REJECTED' }));
    });
  });

  describe('Integration: Comments, personal history, vote notifications & duplicate report guards', () => {
    it('creates comments, blocks non-owner edits with 403, and lists /comments/me', async () => {
      let postId;
      let c1Id;
      let c2Id;
      try {
        const postRes = await api('/posts', {
          method: 'POST',
          headers: authorHeaders,
          body: {
            post_type: 'BLOG',
            title: '__c2_inter_comment_post__',
            content: 'Bài viết test tương tác bình luận',
          },
        });
        assert.equal(postRes.status, 201);
        postId = postRes.body.data.post_id;

        const c1 = await api(`/posts/${postId}/comments`, {
          method: 'POST',
          headers: memberHeaders,
          body: { content: 'Bình luận đầu tiên' },
        });
        assert.equal(c1.status, 201);
        c1Id = c1.body.data.comment_id;

        const c2 = await api(`/posts/${postId}/comments`, {
          method: 'POST',
          headers: memberHeaders,
          body: { content: 'Bình luận thứ hai' },
        });
        assert.equal(c2.status, 201);
        c2Id = c2.body.data.comment_id;

        // Check oldest sort ordering
        const oldestRes = await api(`/posts/${postId}/comments?sort=oldest`);
        assert.equal(oldestRes.status, 200);
        assert.equal(oldestRes.body.data.items.length, 2);
        assert.equal(oldestRes.body.data.items[0].comment_id, c1Id);

        // Author (not comment owner, role=2) cannot edit or delete member's comment
        const forbiddenEdit = await api(`/comments/${c1Id}`, {
          method: 'PUT',
          headers: authorHeaders,
          body: { content: 'Cố sửa bình luận người khác' },
        });
        assert.equal(forbiddenEdit.status, 403);

        const forbiddenDelete = await api(`/comments/${c1Id}`, {
          method: 'DELETE',
          headers: authorHeaders,
        });
        assert.equal(forbiddenDelete.status, 403);

        // Member inspects /comments/me
        const myComments = await api('/comments/me', { headers: memberHeaders });
        assert.equal(myComments.status, 200);
        assert.ok(myComments.body.data.items.some((c) => c.comment_id === c1Id));
        assert.ok(myComments.body.data.items.some((c) => c.comment_id === c2Id));

        // Notification created for post author
        const authorNotifs = await prisma.notification.findMany({
          where: { user_id: authorUser.user_id },
        });
        assert.ok(authorNotifs.length >= 2);
      } finally {
        if (c1Id) await prisma.comment.delete({ where: { comment_id: c1Id } }).catch(() => {});
        if (c2Id) await prisma.comment.delete({ where: { comment_id: c2Id } }).catch(() => {});
        if (postId) await prisma.post.delete({ where: { post_id: postId } }).catch(() => {});
        await prisma.notification
          .deleteMany({ where: { user_id: authorUser.user_id } })
          .catch(() => {});
      }
    });

    it('tracks /posts/:postId/vote/me, /votes/me, and notifies post author on UPVOTE', async () => {
      let postId;
      try {
        const postRes = await api('/posts', {
          method: 'POST',
          headers: authorHeaders,
          body: {
            post_type: 'BLOG',
            title: '__c2_inter_vote_post__',
            content: 'Bài viết test vote cá nhân',
          },
        });
        assert.equal(postRes.status, 201);
        postId = postRes.body.data.post_id;

        const beforeVote = await api(`/posts/${postId}/vote/me`, { headers: memberHeaders });
        assert.equal(beforeVote.status, 200);
        assert.equal(beforeVote.body.data.vote_type, null);

        const upvote = await api(`/posts/${postId}/vote`, {
          method: 'POST',
          headers: memberHeaders,
          body: { vote_type: 'UPVOTE' },
        });
        assert.equal(upvote.status, 200);
        assert.equal(upvote.body.data.action, 'CREATED');

        const afterVote = await api(`/posts/${postId}/vote/me`, { headers: memberHeaders });
        assert.equal(afterVote.status, 200);
        assert.equal(afterVote.body.data.vote_type, 'UPVOTE');
        assert.equal(afterVote.body.data.summary.upvotes, 1);

        const myVotes = await api('/votes/me?vote_type=UPVOTE', { headers: memberHeaders });
        assert.equal(myVotes.status, 200);
        assert.ok(myVotes.body.data.items.some((v) => v.post_id === postId));

        const upvoteNotifs = await prisma.notification.findMany({
          where: { user_id: authorUser.user_id },
        });
        assert.ok(upvoteNotifs.some((n) => n.content.includes('thích')));
      } finally {
        if (postId) await prisma.post.delete({ where: { post_id: postId } }).catch(() => {});
        await prisma.notification
          .deleteMany({ where: { user_id: authorUser.user_id } })
          .catch(() => {});
      }
    });

    it('prevents duplicate PENDING reports (409), lists /reports/me, and allows withdrawing own report', async () => {
      let postId;
      let reportId;
      try {
        const postRes = await api('/posts', {
          method: 'POST',
          headers: authorHeaders,
          body: {
            post_type: 'BLOG',
            title: '__c2_inter_report_post__',
            content: 'Bài viết test report',
          },
        });
        assert.equal(postRes.status, 201);
        postId = postRes.body.data.post_id;

        const firstReport = await api('/reports', {
          method: 'POST',
          headers: memberHeaders,
          body: { post_id: postId, reason: 'Bài viết chứa thông tin sai lệch về dinh dưỡng' },
        });
        assert.equal(firstReport.status, 201);
        reportId = firstReport.body.data.report_id;

        // Duplicate PENDING report by same user must return 409 Conflict
        const dupReport = await api('/reports', {
          method: 'POST',
          headers: memberHeaders,
          body: { post_id: postId, reason: 'Báo cáo trùng lần hai' },
        });
        assert.equal(dupReport.status, 409);

        const myReports = await api('/reports/me?status=PENDING', { headers: memberHeaders });
        assert.equal(myReports.status, 200);
        assert.ok(myReports.body.data.items.some((r) => r.report_id === reportId));

        // Another user cannot withdraw someone else's report
        const forbiddenWithdraw = await api(`/reports/${reportId}`, {
          method: 'DELETE',
          headers: authorHeaders,
        });
        assert.equal(forbiddenWithdraw.status, 403);

        // Reporter withdraws their own pending report
        const withdrawRes = await api(`/reports/${reportId}`, {
          method: 'DELETE',
          headers: memberHeaders,
        });
        assert.equal(withdrawRes.status, 200);
        assert.equal(withdrawRes.body.data.cancelled, true);
        reportId = null;
      } finally {
        if (reportId) await prisma.report.delete({ where: { report_id: reportId } }).catch(() => {});
        if (postId) await prisma.post.delete({ where: { post_id: postId } }).catch(() => {});
      }
    });
  });
});
