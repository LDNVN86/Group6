import { z } from 'zod';

export const updateHealthProfileSchema = z.object({
  height: z.number().positive('Height (cm) must be positive').max(300),
  weight: z.number().positive('Weight (kg) must be positive').max(500),
  dob: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  health_goal: z.string().trim().max(255).optional(),
  healthGoal: z.string().trim().max(255).optional(),
  diet_type_id: z.number().int().positive().nullable().optional(),
  dietTypeId: z.number().int().positive().nullable().optional(),
});

export const updatePreferencesSchema = z.object({
  calorie_goal: z.number().positive().nullable().optional(),
  goal: z.string().trim().max(255).nullable().optional(),
  protein_goal: z.number().nonnegative().optional(),
  carbs_goal: z.number().nonnegative().optional(),
  fat_goal: z.number().nonnegative().optional(),
  fiber_goal: z.number().nonnegative().optional(),
});

export const replaceAllergiesSchema = z.object({
  ingredient_ids: z.array(z.number().int().positive()),
});
