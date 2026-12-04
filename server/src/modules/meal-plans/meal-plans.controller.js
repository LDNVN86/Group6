import { AppError } from '../../middleware/error.middleware.js';
import { sendSuccess } from '../../utils/response.js';
import * as mealPlansService from './meal-plans.service.js';
import { createMealPlanSchema, generateMealPlanSchema, mealPlanIdParamSchema, updateMealPlanSchema, } from './meal-plans.validation.js';
export async function listMealPlansHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const data = await mealPlansService.listUserMealPlans(req.user.userId);
        return sendSuccess(res, data, 'Fetched meal plans successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function getMealPlanByIdHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const { id } = mealPlanIdParamSchema.parse(req.params);
        const data = await mealPlansService.getMealPlanById(req.user.userId, id);
        return sendSuccess(res, data, 'Fetched meal plan details successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function generateMealPlanHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const input = generateMealPlanSchema.parse(req.body);
        const data = await mealPlansService.generateWeeklyMealPlan(req.user.userId, input);
        return sendSuccess(res, data, 'Generated 7-day BMI meal plan successfully', 201);
    }
    catch (err) {
        return next(err);
    }
}
export async function createMealPlanHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const input = createMealPlanSchema.parse(req.body);
        const data = await mealPlansService.createMealPlan(req.user.userId, input);
        return sendSuccess(res, data, 'Created meal plan successfully', 201);
    }
    catch (err) {
        return next(err);
    }
}
export async function updateMealPlanHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const { id } = mealPlanIdParamSchema.parse(req.params);
        const input = updateMealPlanSchema.parse(req.body);
        const data = await mealPlansService.updateMealPlan(req.user.userId, id, input);
        return sendSuccess(res, data, 'Updated meal plan successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function deleteMealPlanHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const { id } = mealPlanIdParamSchema.parse(req.params);
        const data = await mealPlansService.deleteMealPlan(req.user.userId, id);
        return sendSuccess(res, data, 'Deleted meal plan successfully');
    }
    catch (err) {
        return next(err);
    }
}
