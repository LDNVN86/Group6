import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
import { ROLES } from '../../middleware/rbac.middleware.js';

async function ensurePublishedPost(postId) {
  const post = await prisma.post.findFirst({
    where: {
      post_id: postId,
      status: 'PUBLISHED',
      deleted_at: null,
    },
    select: {
      post_id: true,
      author_id: true,
    },
  });

  if (!post) {
    throw new AppError('Post not found', 404);
  }

  return post;
}

function assertCommentOwnership(comment, userId, userRole) {
  if (!comment || comment.deleted_at) {
    throw new AppError('Comment not found', 404);
  }

  if (comment.user_id !== userId && userRole !== ROLES.ADMIN) {
    throw new AppError('Forbidden: you can only modify your own comments', 403);
  }
}

async function getVoteSummary(postId) {
  const [upvotes, downvotes] = await Promise.all([
    prisma.postVote.count({
      where: { post_id: postId, vote_type: 'UPVOTE' },
    }),
    prisma.postVote.count({
      where: { post_id: postId, vote_type: 'DOWNVOTE' },
    }),
  ]);

  return {
    post_id: postId,
    upvotes,
    downvotes,
    score: upvotes - downvotes,
  };
}

/**
 * Lists active, non-deleted comments on a published post with pagination.
 */
export async function listPostComments(postId, query) {
  await ensurePublishedPost(postId);

  const where = {
    post_id: postId,
    status: 'ACTIVE',
    deleted_at: null,
  };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.comment.findMany({
      where,
      include: {
        user: {
          select: {
            user_id: true,
            full_name: true,
          },
        },
      },
      orderBy: { created_at: query.sort === 'oldest' ? 'asc' : 'desc' },
      skip,
      take: query.limit,
    }),
    prisma.comment.count({ where }),
  ]);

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

/**
 * Lists all active, non-deleted comments created by the signed-in user.
 */
export async function listMyComments(userId, query) {
  const where = {
    user_id: userId,
    status: 'ACTIVE',
    deleted_at: null,
  };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.comment.findMany({
      where,
      include: {
        post: {
          select: {
            post_id: true,
            post_type: true,
            status: true,
            blog: { select: { title: true } },
            video: { select: { title: true } },
          },
        },
      },
      orderBy: { created_at: 'desc' },
      skip,
      take: query.limit,
    }),
    prisma.comment.count({ where }),
  ]);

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

/**
 * Creates a comment on a published post and notifies the post author (REQ-USR-01).
 */
export async function createComment(postId, userId, content) {
  const post = await ensurePublishedPost(postId);

  return prisma.$transaction(async (tx) => {
    const comment = await tx.comment.create({
      data: {
        post_id: postId,
        user_id: userId,
        content,
        status: 'ACTIVE',
      },
      include: {
        user: {
          select: {
            user_id: true,
            full_name: true,
          },
        },
      },
    });

    if (post.author_id !== userId) {
      await tx.notification.create({
        data: {
          user_id: post.author_id,
          content: 'Có bình luận mới trên bài viết của bạn',
        },
      });
    }

    return comment;
  });
}

/**
 * Updates an existing comment after checking ownership or Admin role (REQ-USR-02).
 */
export async function updateComment(commentId, userId, userRole, content) {
  const existing = await prisma.comment.findUnique({
    where: { comment_id: commentId },
    select: { comment_id: true, user_id: true, deleted_at: true },
  });

  assertCommentOwnership(existing, userId, userRole);

  return prisma.comment.update({
    where: { comment_id: commentId },
    data: { content },
    include: {
      user: {
        select: {
          user_id: true,
          full_name: true,
        },
      },
    },
  });
}

/**
 * Soft-deletes a comment after checking ownership or Admin role (REQ-USR-02).
 */
export async function deleteComment(commentId, userId, userRole) {
  const existing = await prisma.comment.findUnique({
    where: { comment_id: commentId },
    select: { comment_id: true, user_id: true, deleted_at: true },
  });

  assertCommentOwnership(existing, userId, userRole);

  return prisma.comment.update({
    where: { comment_id: commentId },
    data: {
      deleted_at: new Date(),
      status: 'DELETED',
    },
    select: {
      comment_id: true,
      status: true,
      deleted_at: true,
    },
  });
}

/**
 * Returns public vote counts for a published post.
 */
export async function getPostVotes(postId) {
  await ensurePublishedPost(postId);
  return getVoteSummary(postId);
}

/**
 * Returns the authenticated user's current vote state on a published post alongside totals.
 */
export async function getMyPostVote(postId, userId) {
  await ensurePublishedPost(postId);

  const [existing, summary] = await Promise.all([
    prisma.postVote.findUnique({
      where: {
        user_id_post_id: {
          user_id: userId,
          post_id: postId,
        },
      },
      select: { vote_type: true },
    }),
    getVoteSummary(postId),
  ]);

  return {
    post_id: postId,
    vote_type: existing?.vote_type ?? null,
    summary,
  };
}

/**
 * Lists published posts voted on by the authenticated user.
 */
export async function listMyVotes(userId, query) {
  const where = {
    user_id: userId,
    ...(query.vote_type ? { vote_type: query.vote_type } : {}),
    post: {
      status: 'PUBLISHED',
      deleted_at: null,
    },
  };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.postVote.findMany({
      where,
      include: {
        post: {
          select: {
            post_id: true,
            post_type: true,
            created_at: true,
            blog: { select: { title: true } },
            video: { select: { title: true, thumbnail_url: true } },
          },
        },
      },
      orderBy: { post_id: 'desc' },
      skip,
      take: query.limit,
    }),
    prisma.postVote.count({ where }),
  ]);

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

/**
 * Toggles or switches UPVOTE / DOWNVOTE on a post (1 vote per user via composite key).
 */
export async function togglePostVote(postId, userId, voteType) {
  const post = await ensurePublishedPost(postId);

  const key = {
    user_id: userId,
    post_id: postId,
  };

  const existing = await prisma.postVote.findUnique({
    where: { user_id_post_id: key },
  });

  let action;
  if (!existing) {
    await prisma.postVote.create({
      data: {
        ...key,
        vote_type: voteType,
      },
    });
    action = 'CREATED';
    if (voteType === 'UPVOTE' && post.author_id !== userId) {
      await prisma.notification.create({
        data: {
          user_id: post.author_id,
          content: 'Có lượt thích mới cho bài viết của bạn',
        },
      });
    }
  } else if (existing.vote_type === voteType) {
    await prisma.postVote.delete({
      where: { user_id_post_id: key },
    });
    action = 'REMOVED';
  } else {
    await prisma.postVote.update({
      where: { user_id_post_id: key },
      data: { vote_type: voteType },
    });
    action = 'UPDATED';
  }

  return {
    action,
    vote_type: action === 'REMOVED' ? null : voteType,
    summary: await getVoteSummary(postId),
  };
}

/**
 * Creates a violation report for either a published post or an active comment (blocks duplicate pending reports).
 */
export async function createReport(reporterId, data) {
  if (data.post_id) {
    await ensurePublishedPost(data.post_id);
  }

  if (data.comment_id) {
    const comment = await prisma.comment.findFirst({
      where: {
        comment_id: data.comment_id,
        status: 'ACTIVE',
        deleted_at: null,
      },
      select: { comment_id: true },
    });

    if (!comment) {
      throw new AppError('Comment not found', 404);
    }
  }

  const duplicatePending = await prisma.report.findFirst({
    where: {
      reporter_id: reporterId,
      status: 'PENDING',
      ...(data.post_id ? { post_id: data.post_id } : { comment_id: data.comment_id }),
    },
    select: { report_id: true },
  });

  if (duplicatePending) {
    throw new AppError('You already have a pending report for this item', 409);
  }

  return prisma.report.create({
    data: {
      reporter_id: reporterId,
      post_id: data.post_id ?? null,
      comment_id: data.comment_id ?? null,
      reason: data.reason,
      status: 'PENDING',
    },
  });
}

/**
 * Lists reports submitted by the signed-in user.
 */
export async function listMyReports(reporterId, query) {
  const where = {
    reporter_id: reporterId,
    ...(query.status ? { status: query.status } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.report.findMany({
      where,
      orderBy: { created_at: 'desc' },
      skip,
      take: query.limit,
    }),
    prisma.report.count({ where }),
  ]);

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

/**
 * Allows the reporter (or Admin) to withdraw a pending report.
 */
export async function cancelMyReport(reportId, reporterId, userRole) {
  const report = await prisma.report.findUnique({
    where: { report_id: reportId },
    select: {
      report_id: true,
      reporter_id: true,
      status: true,
    },
  });

  if (!report) {
    throw new AppError('Report not found', 404);
  }

  if (report.reporter_id !== reporterId && userRole !== ROLES.ADMIN) {
    throw new AppError('Forbidden: you can only withdraw your own reports', 403);
  }

  if (report.status !== 'PENDING') {
    throw new AppError('Only pending reports can be withdrawn', 400);
  }

  await prisma.report.delete({
    where: { report_id: reportId },
  });

  return {
    report_id: reportId,
    cancelled: true,
  };
}
