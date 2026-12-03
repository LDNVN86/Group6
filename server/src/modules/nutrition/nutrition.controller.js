import { AppError } from '../../middleware/error.middleware.js';
import { sendSuccess } from '../../utils/response.js';
import * as nutritionService from './nutrition.service.js';
import { recipeIdParamSchema, recipeSuggestionsQuerySchema, searchIngredientsQuerySchema, searchRecipesQuerySchema, upsertHealthProfileSchema, } from './nutrition.validation.js';
export async function listIngredientsHandler(req, res, next) {
    try {
        const query = searchIngredientsQuerySchema.parse(req.query);
        const data = await nutritionService.listIngredients(query);
        return sendSuccess(res, data, 'Fetched ingredients successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function listRecipesHandler(req, res, next) {
    try {
        const query = searchRecipesQuerySchema.parse(req.query);
        const data = await nutritionService.listRecipes(query);
        return sendSuccess(res, data, 'Fetched recipes successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function getRecipeByIdHandler(req, res, next) {
    try {
        const { id } = recipeIdParamSchema.parse(req.params);
        const data = await nutritionService.getRecipeById(id);
        return sendSuccess(res, data, 'Fetched recipe details successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function getRecipeSuggestionsHandler(req, res, next) {
    try {
        const query = recipeSuggestionsQuerySchema.parse(req.query);
        const data = await nutritionService.getRecipeContentSuggestions(query);
        return sendSuccess(res, data, 'Fetched recipe content suggestions successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function getHealthProfileHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const data = await nutritionService.getHealthProfile(req.user.userId);
        return sendSuccess(res, data, 'Fetched health profile successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function upsertHealthProfileHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const input = upsertHealthProfileSchema.parse(req.body);
        const data = await nutritionService.upsertHealthProfile(req.user.userId, input);
        return sendSuccess(res, data, 'Health profile & BMI saved successfully');
    }
    catch (err) {
        return next(err);
    }
}
