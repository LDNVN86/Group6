import { AppError } from '../../middleware/error.middleware.js';
import { sendSuccess } from '../../utils/response.js';
import * as postsService from './posts.service.js';
import {
  addAttachmentSchema,
  createPostSchema,
  listMyPostsQuerySchema,
  listPostsQuerySchema,
  postAttachmentParamSchema,
  postIdParamSchema,
  relatedPostsQuerySchema,
  trendingPostsQuerySchema,
  updatePostSchema,
} from './posts.validation.js';

export async function getPostsHandler(req, res, next) {
  try {
    const query = listPostsQuerySchema.parse(req.query);
    const result = await postsService.listPosts(query);
    return sendSuccess(res, result, 'Fetched posts successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getTrendingPostsHandler(req, res, next) {
  try {
    const query = trendingPostsQuerySchema.parse(req.query);
    const result = await postsService.getTrendingPosts(query);
    return sendSuccess(res, result, 'Fetched trending posts successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getRelatedPostsHandler(req, res, next) {
  try {
    const { id } = postIdParamSchema.parse(req.params);
    const query = relatedPostsQuerySchema.parse(req.query);
    const result = await postsService.getRelatedPosts(id, query);
    return sendSuccess(res, result, 'Fetched related posts successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getMyPostStatsHandler(req, res, next) {
  try {
    const stats = await postsService.getMyPostStats(req.user.userId);
    return sendSuccess(res, stats, 'Fetched your post statistics successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getPostByIdHandler(req, res, next) {
  try {
    const { id } = postIdParamSchema.parse(req.params);
    const post = await postsService.getPostById(id);
    if (!post) {
      throw new AppError('Post not found', 404);
    }
    return sendSuccess(res, post, 'Fetched post details successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getMyPostsHandler(req, res, next) {
  try {
    const query = listMyPostsQuerySchema.parse(req.query);
    const result = await postsService.listMyPosts(req.user.userId, query);
    return sendSuccess(res, result, 'Fetched your posts successfully');
  } catch (err) {
    return next(err);
  }
}

export async function createPostHandler(req, res, next) {
  try {
    const body = createPostSchema.parse(req.body);
    const post = await postsService.createPost(req.user.userId, body);
    return sendSuccess(res, post, 'Created post successfully', 201);
  } catch (err) {
    return next(err);
  }
}

export async function updatePostHandler(req, res, next) {
  try {
    const { id } = postIdParamSchema.parse(req.params);
    const body = updatePostSchema.parse(req.body);
    const post = await postsService.updatePost(id, req.user.userId, req.user.role, body);
    return sendSuccess(res, post, 'Updated post successfully');
  } catch (err) {
    return next(err);
  }
}

export async function deletePostHandler(req, res, next) {
  try {
    const { id } = postIdParamSchema.parse(req.params);
    const deleted = await postsService.deletePost(id, req.user.userId, req.user.role);
    return sendSuccess(res, deleted, 'Deleted post successfully');
  } catch (err) {
    return next(err);
  }
}

export async function addPostAttachmentHandler(req, res, next) {
  try {
    const { id } = postIdParamSchema.parse(req.params);
    const body = addAttachmentSchema.parse(req.body);
    const attachment = await postsService.addPostAttachment(
      id,
      req.user.userId,
      req.user.role,
      body,
    );
    return sendSuccess(res, attachment, 'Added post attachment successfully', 201);
  } catch (err) {
    return next(err);
  }
}

export async function deletePostAttachmentHandler(req, res, next) {
  try {
    const { id, attachmentId } = postAttachmentParamSchema.parse(req.params);
    const result = await postsService.deletePostAttachment(
      id,
      attachmentId,
      req.user.userId,
      req.user.role,
    );
    return sendSuccess(res, result, 'Deleted post attachment successfully');
  } catch (err) {
    return next(err);
  }
}
