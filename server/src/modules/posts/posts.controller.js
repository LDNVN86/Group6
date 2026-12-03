import { AppError } from '../../middleware/error.middleware.js';
import { sendSuccess } from '../../utils/response.js';
import * as postsService from './posts.service.js';
import { listPostsQuerySchema, postIdParamSchema } from './posts.validation.js';

export async function getPostsHandler(req, res, next) {
  try {
    const query = listPostsQuerySchema.parse(req.query);
    const result = await postsService.listPosts(query);
    return sendSuccess(res, result, 'Fetched posts successfully');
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
