import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
import { ROLES } from '../../middleware/rbac.middleware.js';
import type {
  CreatePostInput,
  ListMyPostsQuery,
  ListPostsQuery,
  UpdatePostInput,
} from './posts.validation.js';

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
} as const satisfies Prisma.PostInclude;

async function validateCategoryIds(tx: Prisma.TransactionClient, categoryIds?: number[]) {
  if (!categoryIds || categoryIds.length === 0) {
    return [] as number[];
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

async function validateAttachedVideo(tx: Prisma.TransactionClient, videoId?: number | null) {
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

function assertPostOwnership(
  post: { author_id: number; deleted_at: Date | null } | null,
  userId: number,
  userRole: number,
) {
  if (!post || post.deleted_at) {
    throw new AppError('Post not found', 404);
  }

  if (post.author_id !== userId && userRole !== ROLES.ADMIN) {
    throw new AppError('Forbidden: you can only modify your own posts', 403);
  }
}

/**
 * Lists public published posts (REQ-GST-01) with type, category, search, and pagination.
 */
export async function listPosts(query: ListPostsQuery) {
  const where: Prisma.PostWhereInput = {
    status: 'PUBLISHED',
    deleted_at: null,
  };

  if (query.type) {
    where.post_type = query.type;
  }

  if (query.categoryId) {
    where.post_categories = {
      some: { category_id: query.categoryId },
    };
  }

  if (query.search) {
    where.OR = [
      { blog: { title: { contains: query.search, mode: 'insensitive' } } },
      { blog: { content: { contains: query.search, mode: 'insensitive' } } },
      { video: { title: { contains: query.search, mode: 'insensitive' } } },
    ];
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
 * Fetches a single published, non-deleted post by ID.
 */
export async function getPostById(postId: number) {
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
export async function listMyPosts(userId: number, query: ListMyPostsQuery) {
  const where: Prisma.PostWhereInput = {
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
export async function createPost(userId: number, data: CreatePostInput) {
  return prisma.$transaction(async (tx) => {
    const uniqueCategoryIds = await validateCategoryIds(tx, data.categoryIds);

    if (data.post_type === 'BLOG') {
      await validateAttachedVideo(tx, data.attached_video_id);
    }

    const postCreateData: Prisma.PostCreateInput = {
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
export async function updatePost(
  postId: number,
  userId: number,
  userRole: number,
  data: UpdatePostInput,
) {
  const existing = await prisma.post.findUnique({
    where: { post_id: postId },
    include: { blog: true, video: true },
  });

  assertPostOwnership(existing, userId, userRole);
  const post = existing!;

  return prisma.$transaction(async (tx) => {
    const uniqueCategoryIds =
      data.categoryIds !== undefined
        ? await validateCategoryIds(tx, data.categoryIds)
        : undefined;

    if (post.post_type === 'BLOG') {
      if (data.attached_video_id !== undefined) {
        await validateAttachedVideo(tx, data.attached_video_id);
      }

      const blogUpdates: Prisma.BlogUpdateInput = {};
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
      const videoUpdates: Prisma.VideoUpdateInput = {};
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
export async function deletePost(postId: number, userId: number, userRole: number) {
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
