import { resolveGuestId } from '../../middleware/guestQuota.middleware.js';
import { sendSuccess } from '../../utils/response.js';
import { MEAL_PLAN_MODEL, generateWeeklyMealPlan } from './ai.mealPlanner.js';
import * as aiService from './ai.service.js';
import {
  aiChatSchema,
  aiLogQuerySchema,
  generationIdParamSchema,
  generationListQuerySchema,
  guestIdParamSchema,
  weeklyMealPlanSchema,
} from './ai.validation.js';

const handle = (action, message) => async (req, res, next) => {
  try {
    return sendSuccess(res, await action(req, res), message);
  } catch (err) {
    return next(err);
  }
};

const quotaOf = (req, res) => (req.user ? { unlimited: true } : (res.locals.guestQuota ?? null));

/** Rejects a malformed body before the guest quota middleware spends one of the 3 daily turns. */
export const validateBody = (schema) => (req, _res, next) => {
  try {
    req.body = schema.parse(req.body);
    return next();
  } catch (err) {
    return next(err);
  }
};
export const validateChat = validateBody(aiChatSchema);
export const validateWeeklyMealPlan = validateBody(weeklyMealPlanSchema);

export const chatHandler = handle(async (req, res) => {
  const data = await aiService.chatWithNutritionAi(req.body, req.user?.userId);
  return { ...data, quota: quotaOf(req, res) };
}, 'AI nutrition response generated successfully');

export const weeklyMealPlanHandler = handle(async (req, res) => {
  const startedAt = Date.now();
  try {
    const plan = await generateWeeklyMealPlan(req.body, req.user?.userId);
    await aiService.logAiUsage({
      modelName: MEAL_PLAN_MODEL,
      action: 'MEAL_PLAN',
      status: 'SUCCESS',
      kind: 'AI',
      latencyMs: Date.now() - startedAt,
    });
    return { ...plan, quota: quotaOf(req, res) };
  } catch (err) {
    await aiService.logAiUsage({
      modelName: MEAL_PLAN_MODEL,
      action: 'MEAL_PLAN',
      status: 'ERROR',
      kind: 'AI',
      latencyMs: Date.now() - startedAt,
      errorFeedback: err.message,
    });
    throw err;
  }
}, 'Weekly meal plan generated successfully');

export const chatHistoryHandler = handle(
  (req) => aiService.getChatHistory(req.user.userId),
  'Fetched AI chat history successfully',
);

export const quotaStatusHandler = handle(
  (req) => aiService.getQuotaStatus(req.user?.userId, resolveGuestId(req)),
  'Fetched AI quota status successfully',
);

export const listGenerationsHandler = handle(
  (req) => aiService.listGenerations(req.user.userId, generationListQuerySchema.parse(req.query)),
  'Fetched AI history successfully',
);

export const getGenerationHandler = handle(
  (req) => aiService.getGeneration(req.user.userId, generationIdParamSchema.parse(req.params).id),
  'Fetched AI history item successfully',
);

export const listAiLogsHandler = handle(
  (req) => aiService.listAiLogs(aiLogQuerySchema.parse(req.query)),
  'Fetched AI logs successfully',
);

export const aiLogStatsHandler = handle(
  (req) => aiService.getAiLogStats(aiLogQuerySchema.parse(req.query)),
  'Fetched AI statistics successfully',
);

export const getGuestQuotaHandler = handle(
  (req) => aiService.getGuestQuota(guestIdParamSchema.parse(req.params).guestId),
  'Fetched guest quota successfully',
);

export const resetGuestQuotaHandler = handle(
  (req) => aiService.resetGuestQuota(guestIdParamSchema.parse(req.params).guestId, req.user.email ?? `admin#${req.user.userId}`),
  'Reset guest quota successfully',
);
