import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import {
  addPostAttachmentHandler,
  createPostHandler,
  deletePostAttachmentHandler,
  deletePostHandler,
  getMyPostStatsHandler,
  getMyPostsHandler,
  getPostByIdHandler,
  getPostsHandler,
  getRelatedPostsHandler,
  getTrendingPostsHandler,
  updatePostHandler,
} from './posts.controller.js';

const postsRouter = Router();

// Public routes (REQ-GST-01) — static paths must stay above /:id
postsRouter.get('/trending', getTrendingPostsHandler);
postsRouter.get('/', getPostsHandler);

// Authenticated routes (REQ-USR-02, REQ-USR-03) — /me routes must stay above /:id
postsRouter.get('/me/stats', requireAuth, getMyPostStatsHandler);
postsRouter.get('/me', requireAuth, getMyPostsHandler);
postsRouter.get('/:id/related', getRelatedPostsHandler);
postsRouter.get('/:id', getPostByIdHandler);
postsRouter.post('/', requireAuth, createPostHandler);
postsRouter.put('/:id', requireAuth, updatePostHandler);
postsRouter.delete('/:id', requireAuth, deletePostHandler);
postsRouter.post('/:id/attachments', requireAuth, addPostAttachmentHandler);
postsRouter.delete('/:id/attachments/:attachmentId', requireAuth, deletePostAttachmentHandler);

export default postsRouter;
