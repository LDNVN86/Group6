import { sendSuccess } from '../../utils/response.js';
import * as interactionsService from './interactions.service.js';
import {
  commentIdParamSchema,
  createCommentSchema,
  createReportSchema,
  listCommentsQuerySchema,
  listMyCommentsQuerySchema,
  listMyReportsQuerySchema,
  listMyVotesQuerySchema,
  postIdParamSchema,
  reportIdParamSchema,
  updateCommentSchema,
  votePostSchema,
} from './interactions.validation.js';

export async function getPostCommentsHandler(req, res, next) {
  try {
    const { postId } = postIdParamSchema.parse(req.params);
    const query = listCommentsQuerySchema.parse(req.query);
    const result = await interactionsService.listPostComments(postId, query);
    return sendSuccess(res, result, 'Fetched post comments successfully');
  } catch (err) {
    return next(err);
  }
}

export async function createCommentHandler(req, res, next) {
  try {
    const { postId } = postIdParamSchema.parse(req.params);
    const { content } = createCommentSchema.parse(req.body);
    const comment = await interactionsService.createComment(postId, req.user.userId, content);
    return sendSuccess(res, comment, 'Created comment successfully', 201);
  } catch (err) {
    return next(err);
  }
}

export async function updateCommentHandler(req, res, next) {
  try {
    const { id } = commentIdParamSchema.parse(req.params);
    const { content } = updateCommentSchema.parse(req.body);
    const comment = await interactionsService.updateComment(
      id,
      req.user.userId,
      req.user.role,
      content,
    );
    return sendSuccess(res, comment, 'Updated comment successfully');
  } catch (err) {
    return next(err);
  }
}

export async function deleteCommentHandler(req, res, next) {
  try {
    const { id } = commentIdParamSchema.parse(req.params);
    const deleted = await interactionsService.deleteComment(id, req.user.userId, req.user.role);
    return sendSuccess(res, deleted, 'Deleted comment successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getMyCommentsHandler(req, res, next) {
  try {
    const query = listMyCommentsQuerySchema.parse(req.query);
    const result = await interactionsService.listMyComments(req.user.userId, query);
    return sendSuccess(res, result, 'Fetched your comments successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getPostVotesHandler(req, res, next) {
  try {
    const { postId } = postIdParamSchema.parse(req.params);
    const summary = await interactionsService.getPostVotes(postId);
    return sendSuccess(res, summary, 'Fetched post vote summary successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getMyPostVoteHandler(req, res, next) {
  try {
    const { postId } = postIdParamSchema.parse(req.params);
    const result = await interactionsService.getMyPostVote(postId, req.user.userId);
    return sendSuccess(res, result, 'Fetched your post vote successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getMyVotesHandler(req, res, next) {
  try {
    const query = listMyVotesQuerySchema.parse(req.query);
    const result = await interactionsService.listMyVotes(req.user.userId, query);
    return sendSuccess(res, result, 'Fetched your voted posts successfully');
  } catch (err) {
    return next(err);
  }
}

export async function togglePostVoteHandler(req, res, next) {
  try {
    const { postId } = postIdParamSchema.parse(req.params);
    const { vote_type } = votePostSchema.parse(req.body);
    const result = await interactionsService.togglePostVote(postId, req.user.userId, vote_type);
    return sendSuccess(res, result, 'Updated post vote successfully');
  } catch (err) {
    return next(err);
  }
}

export async function createReportHandler(req, res, next) {
  try {
    const body = createReportSchema.parse(req.body);
    const report = await interactionsService.createReport(req.user.userId, body);
    return sendSuccess(res, report, 'Submitted report successfully', 201);
  } catch (err) {
    return next(err);
  }
}

export async function getMyReportsHandler(req, res, next) {
  try {
    const query = listMyReportsQuerySchema.parse(req.query);
    const result = await interactionsService.listMyReports(req.user.userId, query);
    return sendSuccess(res, result, 'Fetched your reports successfully');
  } catch (err) {
    return next(err);
  }
}

export async function cancelMyReportHandler(req, res, next) {
  try {
    const { id } = reportIdParamSchema.parse(req.params);
    const result = await interactionsService.cancelMyReport(id, req.user.userId, req.user.role);
    return sendSuccess(res, result, 'Withdrew report successfully');
  } catch (err) {
    return next(err);
  }
}
