import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { getHealthProfileHandler, getRecipeByIdHandler, getRecipeSuggestionsHandler, listIngredientsHandler, listRecipesHandler, upsertHealthProfileHandler, } from './nutrition.controller.js';
const nutritionRouter = Router();
// Public catalog & Recipe-to-Content suggestions (REQ-USR-07)
nutritionRouter.get('/ingredients', listIngredientsHandler);
nutritionRouter.get('/recipes', listRecipesHandler);
nutritionRouter.get('/recipes/suggestions', getRecipeSuggestionsHandler);
nutritionRouter.get('/recipes/:id', getRecipeByIdHandler);
// Member Health Profile & BMI (REQ-USR-04)
nutritionRouter.get('/health-profile', requireAuth, getHealthProfileHandler);
nutritionRouter.put('/health-profile', requireAuth, upsertHealthProfileHandler);
export default nutritionRouter;
