import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import {
  addDiaryEntryHandler,
  applyAiMealPlanHandler,
  deleteDiaryEntryHandler,
  getJournalHandler,
  getMyPostsHandler,
  getWorkspaceCatalogHandler,
  listModerationJobsHandler,
  recordPlanHandler,
  reviewRestaurantHandler,
  setMealPlanHandler,
  suggestRestaurantHandler,
  updateProfileHandler,
} from './workspace.controller.js';

const workspaceRouter = Router();

// Public catalog (REQ-GST-01)
workspaceRouter.get('/catalog', getWorkspaceCatalogHandler);

// Everything below belongs to the signed-in member (REQ-NFR-01)
workspaceRouter.use(requireAuth);

workspaceRouter.get('/mine', getMyPostsHandler);
workspaceRouter.get('/moderation-jobs', listModerationJobsHandler);

// Meal journal & weekly plan (REQ-USR-04)
workspaceRouter.get('/journal', getJournalHandler);
workspaceRouter.patch('/profile', updateProfileHandler);
workspaceRouter.post('/diary', addDiaryEntryHandler);
workspaceRouter.delete('/diary/:id', deleteDiaryEntryHandler);
workspaceRouter.put('/plan', setMealPlanHandler);
workspaceRouter.post('/plan/apply-ai', applyAiMealPlanHandler);
workspaceRouter.post('/plan/record', recordPlanHandler);

// Vegan shops (REQ-USR-05)
workspaceRouter.post('/restaurants', suggestRestaurantHandler);
workspaceRouter.post('/restaurants/:id/reviews', reviewRestaurantHandler);

export default workspaceRouter;
