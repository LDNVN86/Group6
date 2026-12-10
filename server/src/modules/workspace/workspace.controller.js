import { sendSuccess } from '../../utils/response.js';
import * as restaurantsService from '../restaurants/restaurants.service.js';
import * as workspaceService from './workspace.service.js';
import {
  applyAiMealPlanSchema,
  diaryEntrySchema,
  idParamSchema,
  mealPlanSchema,
  pageQuerySchema,
  planRecordSchema,
  restaurantReviewSchema,
  suggestRestaurantSchema,
  workspaceProfileSchema,
} from './workspace.validation.js';

/** Wraps an async handler so rejections reach the error middleware. */
const handle = (action, message, status = 200) => async (req, res, next) => {
  try {
    return sendSuccess(res, await action(req), message, status);
  } catch (err) {
    return next(err);
  }
};

export const getWorkspaceCatalogHandler = handle(
  () => workspaceService.loadCatalog(),
  'Fetched workspace catalog successfully',
);

export const getMyPostsHandler = handle(
  (req) => workspaceService.getMyPosts(req.user.userId),
  'Fetched your posts successfully',
);

export const listModerationJobsHandler = handle(
  (req) => workspaceService.listModerationJobs(req.user.userId, pageQuerySchema.parse(req.query)),
  'Fetched moderation jobs successfully',
);

export const getJournalHandler = handle(
  (req) => workspaceService.getJournal(req.user.userId),
  'Fetched journal successfully',
);

export const updateProfileHandler = handle(
  (req) => workspaceService.updateProfile(req.user.userId, workspaceProfileSchema.parse(req.body)),
  'Updated nutrition profile successfully',
);

export const addDiaryEntryHandler = handle(
  (req) => workspaceService.addDiaryEntry(req.user.userId, diaryEntrySchema.parse(req.body)),
  'Logged food diary entry successfully',
  201,
);

export const deleteDiaryEntryHandler = handle(
  (req) => workspaceService.deleteDiaryEntry(req.user.userId, idParamSchema.parse(req.params).id),
  'Deleted food diary entry successfully',
);

export const setMealPlanHandler = handle(
  (req) => workspaceService.setMealPlan(req.user.userId, mealPlanSchema.parse(req.body)),
  'Updated weekly plan successfully',
);

export const recordPlanHandler = handle(
  (req) => workspaceService.recordPlanToDiary(req.user.userId, planRecordSchema.parse(req.body)),
  'Recorded plan to diary successfully',
);

export const applyAiMealPlanHandler = handle(
  (req) => workspaceService.applyAiMealPlan(req.user.userId, applyAiMealPlanSchema.parse(req.body)),
  'Applied AI meal plan successfully',
);

export const suggestRestaurantHandler = handle(
  (req) => workspaceService.suggestRestaurant(suggestRestaurantSchema.parse(req.body)),
  'Added restaurant successfully',
  201,
);

export const reviewRestaurantHandler = handle(async (req) => {
  const { id } = idParamSchema.parse(req.params);
  const { stars, text } = restaurantReviewSchema.parse(req.body);
  await restaurantsService.createRestaurantReview(id, req.user.userId, { stars, content: text });
  return { saved: true };
}, 'Submitted restaurant review successfully', 201);
