import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import {
  createCommentHandler,
  createReportHandler,
  deleteCommentHandler,
  getPostCommentsHandler,
  getPostVotesHandler,
  togglePostVoteHandler,
  updateCommentHandler,
} from './interactions.controller.js';

const interactionsRouter = Router();

// Comments on a post (REQ-USR-01, REQ-USR-02)
interactionsRouter.get('/posts/:postId/comments', getPostCommentsHandler);
interactionsRouter.post('/posts/:postId/comments', requireAuth, createCommentHandler);
interactionsRouter.put('/comments/:id', requireAuth, updateCommentHandler);
interactionsRouter.delete('/comments/:id', requireAuth, deleteCommentHandler);

// Votes on a post (REQ-USR-01)
interactionsRouter.get('/posts/:postId/votes', getPostVotesHandler);
interactionsRouter.post('/posts/:postId/vote', requireAuth, togglePostVoteHandler);

// Reports
interactionsRouter.post('/reports', requireAuth, createReportHandler);

export default interactionsRouter;
