import { z } from 'zod';
export const recipeIdParamSchema = z.object({
    id: z.coerce.number().int().positive('Invalid recipe ID'),
});
export const searchIngredientsQuerySchema = z.object({
    q: z.string().trim().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(30),
});
export const searchRecipesQuerySchema = z.object({
    q: z.string().trim().optional(),
    categoryId: z.coerce.number().int().positive().optional(),
    dietTypeId: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
});
export const recipeSuggestionsQuerySchema = z.object({
    q: z.string().trim().min(1, 'Search query q is required'),
    limit: z.coerce.number().int().min(1).max(20).default(6),
});
export const upsertHealthProfileSchema = z.object({
    height: z.number().positive('Height (cm) must be positive').max(300),
    weight: z.number().positive('Weight (kg) must be positive').max(500),
    dob: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
    healthGoal: z.string().trim().max(255).optional(),
    dietTypeId: z.number().int().positive().nullable().optional(),
    allergyIngredientIds: z.array(z.number().int().positive()).optional(),
});
