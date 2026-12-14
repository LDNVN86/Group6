import mediaRouter from './ai.media.js';
import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.middleware.js';
import { checkGuestQuota } from '../../middleware/guestQuota.middleware.js';
import { ROLES, requireRole } from '../../middleware/rbac.middleware.js';
import { generateMealPlanHandler } from '../meal-plans/meal-plans.controller.js';
import {
  aiLogStatsHandler,
  chatHandler,
  chatHistoryHandler,
  getGenerationHandler,
  getGuestQuotaHandler,
  listAiLogsHandler,
  listGenerationsHandler,
  quotaStatusHandler,
  resetGuestQuotaHandler,
  validateChat,
  validateWeeklyMealPlan,
  weeklyMealPlanHandler,
} from './ai.controller.js';

const aiRouter = Router();
aiRouter.use(mediaRouter);

// AI Nutrition Chatbot (REQ-USR-08 unlimited for Member, REQ-GST-02 3/day for Guest)
aiRouter.post('/chat', optionalAuth, validateChat, checkGuestQuota, chatHandler);
aiRouter.get('/chat/quota', optionalAuth, quotaStatusHandler);
aiRouter.get('/chat/usage', optionalAuth, quotaStatusHandler);
aiRouter.get('/quota', optionalAuth, quotaStatusHandler);

// Weekly menu preview from BMI, goal, allergies and pantry (REQ-USR-04); guests spend their daily trial quota
aiRouter.post('/meal-planner/generate', optionalAuth, validateWeeklyMealPlan, checkGuestQuota, weeklyMealPlanHandler);

// Member AI chat history & AI meal plan generation (api-spec.md Section 7.1)
aiRouter.get('/chat/history', requireAuth, chatHistoryHandler);
aiRouter.post('/meal-plans/generate', requireAuth, generateMealPlanHandler);

export default aiRouter;

/** /ai-generations: the member's own AI history. */
export const aiGenerationsRouter = Router();
aiGenerationsRouter.use(requireAuth);
aiGenerationsRouter.get('/', listGenerationsHandler);
aiGenerationsRouter.get('/:id', getGenerationHandler);

/** /ai-logs and /guest-quotas: AI monitoring and manual intervention for admins (REQ-ADM-04, REQ-NFR-01). */
const adminOnly = [requireAuth, requireRole(ROLES.ADMIN)];
export const aiLogsRouter = Router();
aiLogsRouter.use(adminOnly);
aiLogsRouter.get('/', listAiLogsHandler);
aiLogsRouter.get('/stats', aiLogStatsHandler);

export const guestQuotasRouter = Router();
guestQuotasRouter.use(adminOnly);
guestQuotasRouter.get('/:guestId', getGuestQuotaHandler);
guestQuotasRouter.delete('/:guestId', resetGuestQuotaHandler);
