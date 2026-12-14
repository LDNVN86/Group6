import { z } from 'zod';

export const aiChatSchema = z.object({
  message: z.string().trim().min(1, 'Vui lòng nhập câu hỏi.').max(2000, 'Câu hỏi tối đa 2000 ký tự.'),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(4000) }))
    .max(10)
    .optional(),
  dietaryType: z.string().trim().max(30).optional(),
  menuContext: z.string().trim().max(8000).optional(),
});

const tags = z.array(z.string().trim().min(1).max(60)).max(20).default([]);

export const weeklyMealPlanSchema = z.object({
  heightCm: z.number().gt(50, 'Chiều cao từ 51 đến 259 cm.').lt(260, 'Chiều cao từ 51 đến 259 cm.'),
  weightKg: z.number().gt(20, 'Cân nặng từ 21 đến 299 kg.').lt(300, 'Cân nặng từ 21 đến 299 kg.'),
  bmi: z.number().optional(),
  age: z.number().int().min(10).max(120).optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  goal: z.enum(['weight_loss', 'maintenance', 'muscle_gain']).default('maintenance'),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active']).default('light'),
  dietaryType: z.string().trim().max(30).default('vegan'),
  allergies: tags,
  availableIngredients: tags,
  seasonalIngredients: tags,
  days: z.number().int().min(1).max(7).default(7),
});

export const generationListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  type: z.enum(['CHAT', 'MEAL_PLAN', 'FOOD_SCAN']).optional(),
});

export const generationIdParamSchema = z.object({ id: z.string().uuid('Mã lịch sử AI không hợp lệ.') });

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('').transform(() => undefined));

export const aiLogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  dateFrom: day,
  dateTo: day,
  status: z.string().trim().max(20).optional(),
  feature: z
    .enum(['chatbot', 'mealPlanner', 'moderation', 'recommendation', 'vision', 'videoSummary', 'other'])
    .optional()
    .or(z.literal('').transform(() => undefined)),
  modelName: z.string().trim().max(100).optional(),
  search: z.string().trim().max(100).optional(),
});

export const guestIdParamSchema = z.object({ guestId: z.string().trim().min(1).max(100) });
