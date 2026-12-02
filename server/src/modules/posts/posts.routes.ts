import { Router } from 'express';
import { getPostByIdHandler, getPostsHandler } from './posts.controller.js';

const postsRouter = Router();

// Public prototype routes (REQ-GST-01)
postsRouter.get('/', getPostsHandler);
postsRouter.get('/:id', getPostByIdHandler);

export default postsRouter;
