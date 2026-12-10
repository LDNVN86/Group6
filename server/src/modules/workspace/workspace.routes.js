import { Router } from 'express';
import { getWorkspaceCatalogHandler } from './workspace.controller.js';

const workspaceRouter = Router();

workspaceRouter.get('/catalog', getWorkspaceCatalogHandler);

export default workspaceRouter;
