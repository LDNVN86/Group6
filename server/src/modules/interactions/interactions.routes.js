import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import {
  cancelMyReportHandler,
  createCommentHandler,
  createReportHandler,
  deleteCommentHandler,
  getMyCommentsHandler,
  getMyPostVoteHandler,
  getMyReportsHandler,
  getMyVotesHandler,
  getPostCommentsHandler,
  getPostVotesHandler,
  togglePostVoteHandler,
  updateCommentHandler,
} from './interactions.controller.js';

const interactionsRouter = Router();

// Comments on a post & current user comments (REQ-USR-01, REQ-USR-02)
interactionsRouter.get('/comments/me', requireAuth, getMyCommentsHandler);
interactionsRouter.get('/posts/:postId/comments', getPostCommentsHandler);
interactionsRouter.post('/posts/:postId/comments', requireAuth, createCommentHandler);
interactionsRouter.put('/comments/:id', requireAuth, updateCommentHandler);
interactionsRouter.delete('/comments/:id', requireAuth, deleteCommentHandler);

// Votes on a post & current user votes (REQ-USR-01)
interactionsRouter.get('/votes/me', requireAuth, getMyVotesHandler);
interactionsRouter.get('/posts/:postId/votes', getPostVotesHandler);
interactionsRouter.get('/posts/:postId/vote/me', requireAuth, getMyPostVoteHandler);
interactionsRouter.post('/posts/:postId/vote', requireAuth, togglePostVoteHandler);

// Reports
interactionsRouter.get('/reports/me', requireAuth, getMyReportsHandler);
interactionsRouter.post('/reports', requireAuth, createReportHandler);
interactionsRouter.delete('/reports/:id', requireAuth, cancelMyReportHandler);

export default interactionsRouter;
