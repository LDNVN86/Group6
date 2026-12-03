import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.middleware.js';
import { checkGuestQuota } from '../../middleware/guestQuota.middleware.js';
import { chatHandler, chatHistoryHandler, quotaStatusHandler, } from './ai.controller.js';
const aiRouter = Router();
// AI Nutrition Chatbot (REQ-USR-08 unlimited for Member, REQ-GST-02 3/day for Guest)
aiRouter.post('/chat', optionalAuth, checkGuestQuota, chatHandler);
aiRouter.get('/chat/quota', optionalAuth, quotaStatusHandler);
aiRouter.get('/quota', optionalAuth, quotaStatusHandler);
// Member AI chat history
aiRouter.get('/chat/history', requireAuth, chatHistoryHandler);
export default aiRouter;
