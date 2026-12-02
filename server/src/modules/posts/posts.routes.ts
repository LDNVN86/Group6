import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import {
  createPostHandler,
  deletePostHandler,
  getMyPostsHandler,
  getPostByIdHandler,
  getPostsHandler,
  updatePostHandler,
} from './posts.controller.js';

const postsRouter = Router();

// Public routes (REQ-GST-01)
postsRouter.get('/', getPostsHandler);

// Authenticated routes (REQ-USR-02, REQ-USR-03) — /me must stay above /:id
postsRouter.get('/me', requireAuth, getMyPostsHandler);
postsRouter.get('/:id', getPostByIdHandler);
postsRouter.post('/', requireAuth, createPostHandler);
postsRouter.put('/:id', requireAuth, updatePostHandler);
postsRouter.delete('/:id', requireAuth, deletePostHandler);

export default postsRouter;
