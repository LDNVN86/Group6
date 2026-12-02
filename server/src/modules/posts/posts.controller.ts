import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/error.middleware.js';
import { sendSuccess } from '../../utils/response.js';
import * as postsService from './posts.service.js';
import {
  createPostSchema,
  listMyPostsQuerySchema,
  listPostsQuerySchema,
  postIdParamSchema,
  updatePostSchema,
} from './posts.validation.js';

export async function getPostsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = listPostsQuerySchema.parse(req.query);
    const result = await postsService.listPosts(query);
    return sendSuccess(res, result, 'Fetched posts successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getPostByIdHandler(req: Request, res: Response, next: NextFunction) {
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

export async function getMyPostsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = listMyPostsQuerySchema.parse(req.query);
    const result = await postsService.listMyPosts(req.user!.userId, query);
    return sendSuccess(res, result, 'Fetched your posts successfully');
  } catch (err) {
    return next(err);
  }
}

export async function createPostHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const body = createPostSchema.parse(req.body);
    const post = await postsService.createPost(req.user!.userId, body);
    return sendSuccess(res, post, 'Created post successfully', 201);
  } catch (err) {
    return next(err);
  }
}

export async function updatePostHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = postIdParamSchema.parse(req.params);
    const body = updatePostSchema.parse(req.body);
    const post = await postsService.updatePost(id, req.user!.userId, req.user!.role, body);
    return sendSuccess(res, post, 'Updated post successfully');
  } catch (err) {
    return next(err);
  }
}

export async function deletePostHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = postIdParamSchema.parse(req.params);
    const deleted = await postsService.deletePost(id, req.user!.userId, req.user!.role);
    return sendSuccess(res, deleted, 'Deleted post successfully');
  } catch (err) {
    return next(err);
  }
}
