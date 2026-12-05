import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { createMealPlanHandler, deleteMealPlanHandler, generateMealPlanHandler, getMealPlanByIdHandler, listMealPlansHandler, updateMealPlanHandler, } from './meal-plans.controller.js';
const mealPlansRouter = Router();
// All weekly meal plan routes require an authenticated member (REQ-USR-04)
mealPlansRouter.use(requireAuth);
mealPlansRouter.get('/', listMealPlansHandler);
mealPlansRouter.post('/generate', generateMealPlanHandler);
mealPlansRouter.post('/', createMealPlanHandler);
mealPlansRouter.get('/:id', getMealPlanByIdHandler);
mealPlansRouter.put('/:id', updateMealPlanHandler);
mealPlansRouter.delete('/:id', deleteMealPlanHandler);
export default mealPlansRouter;
