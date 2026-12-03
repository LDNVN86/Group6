import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import {
  createBlogHandler,
  createVideoHandler,
  getMyPostsHandler,
  getPostByIdHandler,
  getPostsHandler,
} from './posts.controller.js';

const postsRouter = Router();

// Protected member routes (must precede /:id)
postsRouter.get('/me', requireAuth, getMyPostsHandler);
postsRouter.post('/blogs', requireAuth, createBlogHandler);
postsRouter.post('/videos', requireAuth, createVideoHandler);

// Public prototype routes (REQ-GST-01)
postsRouter.get('/', getPostsHandler);
postsRouter.get('/:id', getPostByIdHandler);

export default postsRouter;
