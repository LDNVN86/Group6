import { AppError } from '../../middleware/error.middleware.js';
import { resolveGuestId } from '../../middleware/guestQuota.middleware.js';
import { sendSuccess } from '../../utils/response.js';
import * as aiService from './ai.service.js';
import { aiChatSchema } from './ai.validation.js';
export async function chatHandler(req, res, next) {
    try {
        const input = aiChatSchema.parse(req.body);
        const data = await aiService.chatWithNutritionAi(input, req.user?.userId);
        return sendSuccess(res, {
            ...data,
            quota: req.user
                ? { unlimited: true }
                : (res.locals.guestQuota ?? null),
        }, 'AI nutrition response generated successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function chatHistoryHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const data = await aiService.getChatHistory(req.user.userId);
        return sendSuccess(res, data, 'Fetched AI chat history successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function quotaStatusHandler(req, res, next) {
    try {
        const guestId = resolveGuestId(req);
        const data = await aiService.getQuotaStatus(req.user?.userId, guestId);
        return sendSuccess(res, data, 'Fetched AI quota status successfully');
    }
    catch (err) {
        return next(err);
    }
}
