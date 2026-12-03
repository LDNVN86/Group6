import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.middleware.js';
import { checkGuestQuota } from '../../middleware/guestQuota.middleware.js';
import { generateMealPlanHandler } from '../meal-plans/meal-plans.controller.js';
import {
  chatHandler,
  chatHistoryHandler,
  quotaStatusHandler,
} from './ai.controller.js';

const aiRouter = Router();

// AI Nutrition Chatbot (REQ-USR-08 unlimited for Member, REQ-GST-02 3/day for Guest)
aiRouter.post('/chat', optionalAuth, checkGuestQuota, chatHandler);
aiRouter.get('/chat/quota', optionalAuth, quotaStatusHandler);
aiRouter.get('/quota', optionalAuth, quotaStatusHandler);

// Member AI chat history & AI meal plan generation (api-spec.md Section 7.1)
aiRouter.get('/chat/history', requireAuth, chatHistoryHandler);
aiRouter.post('/meal-plans/generate', requireAuth, generateMealPlanHandler);

export default aiRouter;
