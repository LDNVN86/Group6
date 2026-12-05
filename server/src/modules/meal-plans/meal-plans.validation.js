import { z } from 'zod';
export const mealPlanIdParamSchema = z.object({
    id: z.coerce.number().int().positive('Invalid meal plan ID'),
});
export const generateMealPlanSchema = z.object({
    title: z.string().trim().min(2).max(255).default('Weekly Vegetarian Menu'),
    height: z.number().positive().max(300),
    weight: z.number().positive().max(500),
    age: z.number().int().min(10).max(120).default(25),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']).default('OTHER'),
    activityLevel: z
        .enum(['SEDENTARY', 'LIGHT', 'MODERATE', 'ACTIVE'])
        .default('MODERATE'),
    healthGoal: z.enum(['WEIGHT_LOSS', 'MAINTENANCE', 'MUSCLE_GAIN']).default('MAINTENANCE'),
    availableIngredients: z.array(z.string().trim().min(1)).default([]),
    startDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be YYYY-MM-DD')
        .optional(),
});
export const createMealPlanSchema = z.object({
    title: z.string().trim().min(2).max(255).default('Weekly Vegetarian Menu'),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    targetCalories: z.number().positive().optional(),
    details: z
        .array(z.object({
        dayOfWeek: z.number().int().min(1).max(7),
        mealType: z.enum(['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK']),
        recipeId: z.number().int().positive().optional(),
        customFoodName: z.string().trim().max(255).optional(),
        calories: z.number().nonnegative().optional(),
        protein: z.number().nonnegative().optional(),
        carbs: z.number().nonnegative().optional(),
        fat: z.number().nonnegative().optional(),
    }))
        .min(1, 'At least one meal item is required'),
});
export const updateMealPlanSchema = z.object({
    title: z.string().trim().min(2).max(255).optional(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    targetCalories: z.number().positive().nullable().optional(),
    details: z
        .array(z.object({
        dayOfWeek: z.number().int().min(1).max(7),
        mealType: z.enum(['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK']),
        recipeId: z.number().int().positive().optional(),
        customFoodName: z.string().trim().max(255).optional(),
        calories: z.number().nonnegative().optional(),
        protein: z.number().nonnegative().optional(),
        carbs: z.number().nonnegative().optional(),
        fat: z.number().nonnegative().optional(),
    }))
        .min(1)
        .optional(),
});
