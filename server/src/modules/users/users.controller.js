import { AppError } from '../../middleware/error.middleware.js';
import { sendSuccess } from '../../utils/response.js';
import * as usersService from './users.service.js';
import {
  replaceAllergiesSchema,
  updateHealthProfileSchema,
  updatePreferencesSchema,
} from './users.validation.js';

export async function getMeHandler(req, res, next) {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const data = await usersService.getMyFullProfile(req.user.userId);
    return sendSuccess(res, data, 'Fetched user profile successfully');
  } catch (err) {
    return next(err);
  }
}

export async function updateHealthProfileHandler(req, res, next) {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const input = updateHealthProfileSchema.parse(req.body);
    const data = await usersService.updateMyHealthProfile(req.user.userId, input);
    return sendSuccess(res, data, 'Updated health profile and BMI successfully');
  } catch (err) {
    return next(err);
  }
}

export async function updatePreferencesHandler(req, res, next) {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const input = updatePreferencesSchema.parse(req.body);
    const data = await usersService.updateMyPreferences(req.user.userId, input);
    return sendSuccess(res, data, 'Updated profile preferences successfully');
  } catch (err) {
    return next(err);
  }
}

export async function replaceAllergiesHandler(req, res, next) {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const { ingredient_ids } = replaceAllergiesSchema.parse(req.body);
    const data = await usersService.replaceMyAllergies(req.user.userId, ingredient_ids);
    return sendSuccess(res, data, 'Updated user allergies successfully');
  } catch (err) {
    return next(err);
  }
}
