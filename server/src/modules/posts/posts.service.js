import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
import { ROLES } from '../../middleware/rbac.middleware.js';

const postInclude = {
  author: {
    select: {
      user_id: true,
      full_name: true,
    },
  },
  blog: true,
  video: true,
  post_categories: {
    include: {
      category: true,
    },
  },
  attachments: true,
  _count: {
    select: {
      comments: true,
      post_votes: true,
    },
  },
};

async function validateCategoryIds(tx, categoryIds) {
  if (!categoryIds || categoryIds.length === 0) {
    return [];
  }

  const uniqueIds = Array.from(new Set(categoryIds));
  const found = await tx.category.findMany({
    where: { category_id: { in: uniqueIds } },
    select: { category_id: true },
  });

  if (found.length !== uniqueIds.length) {
    throw new AppError('One or more categories do not exist', 400);
  }

  return uniqueIds;
}

async function validateAttachedVideo(tx, videoId) {
  if (videoId == null) {
    return;
  }

  const video = await tx.video.findFirst({
    where: {
      post_id: videoId,
      post: { deleted_at: null },
    },
    select: { post_id: true },
  });

  if (!video) {
    throw new AppError('Attached video does not exist', 400);
  }
}

function assertPostOwnership(post, userId, userRole) {
  if (!post || post.deleted_at) {
    throw new AppError('Post not found', 404);
  }

  if (post.author_id !== userId && userRole !== ROLES.ADMIN) {
    throw new AppError('Forbidden: you can only modify your own posts', 403);
  }
}

/**
 * Scores a candidate post for similarity to a source post using shared categories, author, type, and engagement.
 */
export function scoreRelatedPost(candidate, sourceCategoryIds, sourceAuthorId, sourceType) {
  const categorySet = new Set(sourceCategoryIds);
  const candidateCategories = candidate.post_categories ?? [];
  let sharedCategories = 0;

  for (const pc of candidateCategories) {
    if (categorySet.has(pc.category_id)) {
      sharedCategories += 1;
    }
  }

  const sameAuthorBonus = candidate.author_id === sourceAuthorId ? 2 : 0;
  const sameTypeBonus = candidate.post_type === sourceType ? 1 : 0;
  const voteBonus = (candidate._count?.post_votes ?? 0) * 0.2;
  const commentBonus = (candidate._count?.comments ?? 0) * 0.1;

  return Number(
    (sharedCategories * 5 + sameAuthorBonus + sameTypeBonus + voteBonus + commentBonus).toFixed(2),
  );
}

/**
 * Lists public published posts (REQ-GST-01) with type, category, author, duration, search, sort, and pagination.
 */
export async function listPosts(query) {
  const where = {
    status: 'PUBLISHED',
    deleted_at: null,
  };

  if (query.type) {
    where.post_type = query.type;
  }

  if (query.authorId) {
    where.author_id = query.authorId;
  }

  if (query.categoryId) {
    where.post_categories = {
      some: { category_id: query.categoryId },
    };
  }

  if (query.minDuration !== undefined || query.maxDuration !== undefined) {
    if (!query.type) {
      where.post_type = 'VIDEO';
    }
    where.video = {
      duration: {
        ...(query.minDuration !== undefined ? { gte: query.minDuration } : {}),
        ...(query.maxDuration !== undefined ? { lte: query.maxDuration } : {}),
      },
    };
  }

  if (query.search) {
    where.OR = [
      { blog: { title: { contains: query.search, mode: 'insensitive' } } },
      { blog: { content: { contains: query.search, mode: 'insensitive' } } },
      { video: { title: { contains: query.search, mode: 'insensitive' } } },
      { video: { transcript: { contains: query.search, mode: 'insensitive' } } },
      {
        post_categories: {
          some: {
            category: {
              name: { contains: query.search, mode: 'insensitive' },
            },
          },
        },
      },
    ];
  }

  const orderBy =
    query.sort === 'popular'
      ? [
          { post_votes: { _count: 'desc' } },
          { comments: { _count: 'desc' } },
          { created_at: 'desc' },
        ]
      : [{ created_at: 'desc' }];

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.post.findMany({
      where,
      include: postInclude,
      orderBy,
      skip,
      take: query.limit,
    }),
    prisma.post.count({ where }),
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
 * Ranks trending published posts within the requested lookback window by engagement score.
 */
export async function getTrendingPosts(query) {
  const since = new Date(Date.now() - query.days * 24 * 60 * 60 * 1000);
  const baseWhere = {
    status: 'PUBLISHED',
    deleted_at: null,
    ...(query.type ? { post_type: query.type } : {}),
  };

  let candidates = await prisma.post.findMany({
    where: {
      ...baseWhere,
      created_at: { gte: since },
    },
    include: {
      ...postInclude,
      post_votes: {
        select: { vote_type: true },
      },
    },
    orderBy: { created_at: 'desc' },
    take: 50,
  });

  if (candidates.length === 0) {
    candidates = await prisma.post.findMany({
      where: baseWhere,
      include: {
        ...postInclude,
        post_votes: {
          select: { vote_type: true },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 50,
    });
  }

  const ranked = candidates
    .map(({ post_votes: votes = [], ...post }) => {
      const upvotes = votes.filter((v) => v.vote_type === 'UPVOTE').length;
      const downvotes = votes.filter((v) => v.vote_type === 'DOWNVOTE').length;
      const commentsCount = post._count?.comments ?? 0;
      const engagement_score = upvotes * 2 + commentsCount - downvotes;

      return {
        ...post,
        upvotes,
        downvotes,
        engagement_score,
      };
    })
    .sort((a, b) => {
      if (b.engagement_score !== a.engagement_score) {
        return b.engagement_score - a.engagement_score;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    })
    .slice(0, query.limit);

  return {
    window_days: query.days,
    items: ranked,
  };
}

/**
 * Recommends related published posts/videos based on shared categories, author, type, and engagement.
 */
export async function getRelatedPosts(postId, query) {
  const source = await prisma.post.findFirst({
    where: {
      post_id: postId,
      status: 'PUBLISHED',
      deleted_at: null,
    },
    select: {
      post_id: true,
      author_id: true,
      post_type: true,
      post_categories: {
        select: { category_id: true },
      },
    },
  });

  if (!source) {
    throw new AppError('Post not found', 404);
  }

  const sourceCategoryIds = source.post_categories.map((pc) => pc.category_id);

  const candidates = await prisma.post.findMany({
    where: {
      post_id: { not: postId },
      status: 'PUBLISHED',
      deleted_at: null,
    },
    include: postInclude,
    orderBy: { created_at: 'desc' },
    take: 30,
  });

  const related = candidates
    .map((candidate) => ({
      ...candidate,
      related_score: scoreRelatedPost(
        candidate,
        sourceCategoryIds,
        source.author_id,
        source.post_type,
      ),
    }))
    .sort((a, b) => {
      if (b.related_score !== a.related_score) {
        return b.related_score - a.related_score;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    })
    .slice(0, query.limit);

  return {
    source_post_id: postId,
    items: related,
  };
}

/**
 * Fetches a single published, non-deleted post by ID.
 */
export async function getPostById(postId) {
  return prisma.post.findFirst({
    where: {
      post_id: postId,
      status: 'PUBLISHED',
      deleted_at: null,
    },
    include: postInclude,
  });
}

/**
 * Lists all non-deleted posts created by the authenticated user (REQ-USR-02).
 */
export async function listMyPosts(userId, query) {
  const where = {
    author_id: userId,
    deleted_at: null,
  };

  if (query.type) {
    where.post_type = query.type;
  }

  if (query.status) {
    where.status = query.status;
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.post.findMany({
      where,
      include: postInclude,
      orderBy: { created_at: 'desc' },
      skip,
      take: query.limit,
    }),
    prisma.post.count({ where }),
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
 * Creates a new BLOG or VIDEO post with optional categories and attachments (REQ-USR-02, REQ-USR-03).
 */
export async function createPost(userId, data) {
  return prisma.$transaction(async (tx) => {
    const uniqueCategoryIds = await validateCategoryIds(tx, data.categoryIds);

    if (data.post_type === 'BLOG') {
      await validateAttachedVideo(tx, data.attached_video_id);
    }

    const postCreateData = {
      author: { connect: { user_id: userId } },
      post_type: data.post_type,
      status: 'PUBLISHED',
      ...(uniqueCategoryIds.length > 0 && {
        post_categories: {
          create: uniqueCategoryIds.map((category_id) => ({ category_id })),
        },
      }),
      ...(data.attachments &&
        data.attachments.length > 0 && {
          attachments: {
            create: data.attachments.map((att) => ({
              file_url: att.file_url,
              file_type: att.file_type,
              file_name: att.file_name ?? null,
            })),
          },
        }),
    };

    if (data.post_type === 'BLOG') {
      postCreateData.blog = {
        create: {
          title: data.title,
          content: data.content,
          attached_video_id: data.attached_video_id ?? null,
        },
      };
    } else {
      postCreateData.video = {
        create: {
          title: data.title,
          video_url: data.video_url,
          thumbnail_url: data.thumbnail_url ?? null,
          duration: data.duration ?? 0,
          transcript: data.transcript ?? null,
        },
      };
    }

    return tx.post.create({
      data: postCreateData,
      include: postInclude,
    });
  });
}

/**
 * Updates an existing post after verifying ownership (or Admin role).
 */
export async function updatePost(postId, userId, userRole, data) {
  const existing = await prisma.post.findUnique({
    where: { post_id: postId },
    include: { blog: true, video: true },
  });

  assertPostOwnership(existing, userId, userRole);
  const post = existing;

  return prisma.$transaction(async (tx) => {
    const uniqueCategoryIds =
      data.categoryIds !== undefined
        ? await validateCategoryIds(tx, data.categoryIds)
        : undefined;

    if (post.post_type === 'BLOG') {
      if (data.attached_video_id !== undefined) {
        await validateAttachedVideo(tx, data.attached_video_id);
      }

      const blogUpdates = {};
      if (data.title !== undefined) blogUpdates.title = data.title;
      if (data.content !== undefined) blogUpdates.content = data.content;
      if (data.attached_video_id !== undefined) {
        blogUpdates.attached_video =
          data.attached_video_id === null
            ? { disconnect: true }
            : { connect: { post_id: data.attached_video_id } };
      }

      if (Object.keys(blogUpdates).length > 0 && post.blog) {
        await tx.blog.update({
          where: { post_id: postId },
          data: blogUpdates,
        });
      }
    } else if (post.post_type === 'VIDEO') {
      const videoUpdates = {};
      if (data.title !== undefined) videoUpdates.title = data.title;
      if (data.video_url !== undefined) videoUpdates.video_url = data.video_url;
      if (data.thumbnail_url !== undefined) videoUpdates.thumbnail_url = data.thumbnail_url;
      if (data.duration !== undefined) videoUpdates.duration = data.duration;
      if (data.transcript !== undefined) videoUpdates.transcript = data.transcript;

      if (Object.keys(videoUpdates).length > 0 && post.video) {
        await tx.video.update({
          where: { post_id: postId },
          data: videoUpdates,
        });
      }
    }

    if (uniqueCategoryIds !== undefined) {
      await tx.postCategory.deleteMany({ where: { post_id: postId } });
      if (uniqueCategoryIds.length > 0) {
        await tx.postCategory.createMany({
          data: uniqueCategoryIds.map((category_id) => ({
            post_id: postId,
            category_id,
          })),
        });
      }
    }

    if (data.attachments !== undefined) {
      await tx.postAttachment.deleteMany({ where: { post_id: postId } });
      if (data.attachments.length > 0) {
        await tx.postAttachment.createMany({
          data: data.attachments.map((att) => ({
            post_id: postId,
            file_url: att.file_url,
            file_type: att.file_type,
            file_name: att.file_name ?? null,
          })),
        });
      }
    }

    return tx.post.findUniqueOrThrow({
      where: { post_id: postId },
      include: postInclude,
    });
  });
}

/**
 * Soft-deletes a post after verifying ownership (or Admin role).
 */
export async function deletePost(postId, userId, userRole) {
  const existing = await prisma.post.findUnique({
    where: { post_id: postId },
    select: { post_id: true, author_id: true, deleted_at: true },
  });

  assertPostOwnership(existing, userId, userRole);

  return prisma.post.update({
    where: { post_id: postId },
    data: {
      deleted_at: new Date(),
      status: 'DELETED',
    },
    select: {
      post_id: true,
      status: true,
      deleted_at: true,
    },
  });
}

/**
 * Computes author statistics across non-deleted posts (counts by type/status, comments, votes).
 */
export async function getMyPostStats(userId) {
  const posts = await prisma.post.findMany({
    where: {
      author_id: userId,
      deleted_at: null,
    },
    select: {
      post_id: true,
      post_type: true,
      status: true,
      post_votes: {
        select: { vote_type: true },
      },
      _count: {
        select: { comments: true },
      },
    },
  });

  const by_type = { BLOG: 0, VIDEO: 0 };
  const by_status = { PUBLISHED: 0, PENDING: 0, HIDDEN: 0, REJECTED: 0 };
  let total_comments_received = 0;
  let total_upvotes_received = 0;
  let total_downvotes_received = 0;

  for (const post of posts) {
    if (post.post_type === 'BLOG' || post.post_type === 'VIDEO') {
      by_type[post.post_type] += 1;
    }
    if (Object.prototype.hasOwnProperty.call(by_status, post.status)) {
      by_status[post.status] += 1;
    }
    total_comments_received += post._count?.comments ?? 0;
    for (const vote of post.post_votes) {
      if (vote.vote_type === 'UPVOTE') {
        total_upvotes_received += 1;
      } else if (vote.vote_type === 'DOWNVOTE') {
        total_downvotes_received += 1;
      }
    }
  }

  return {
    total_posts: posts.length,
    by_type,
    by_status,
    total_comments_received,
    total_upvotes_received,
    total_downvotes_received,
  };
}

/**
 * Adds a single attachment to an existing post after verifying ownership.
 */
export async function addPostAttachment(postId, userId, userRole, data) {
  const existing = await prisma.post.findUnique({
    where: { post_id: postId },
    select: { post_id: true, author_id: true, deleted_at: true },
  });

  assertPostOwnership(existing, userId, userRole);

  return prisma.postAttachment.create({
    data: {
      post_id: postId,
      file_url: data.file_url,
      file_type: data.file_type,
      file_name: data.file_name ?? null,
    },
  });
}

/**
 * Removes an attachment from a post after verifying ownership.
 */
export async function deletePostAttachment(postId, attachmentId, userId, userRole) {
  const existing = await prisma.post.findUnique({
    where: { post_id: postId },
    select: { post_id: true, author_id: true, deleted_at: true },
  });

  assertPostOwnership(existing, userId, userRole);

  const attachment = await prisma.postAttachment.findFirst({
    where: {
      attachment_id: attachmentId,
      post_id: postId,
    },
    select: { attachment_id: true },
  });

  if (!attachment) {
    throw new AppError('Attachment not found', 404);
  }

  await prisma.postAttachment.delete({
    where: { attachment_id: attachmentId },
  });

  return {
    attachment_id: attachmentId,
    post_id: postId,
    deleted: true,
  };
}
