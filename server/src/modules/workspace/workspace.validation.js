import { z } from 'zod';

const text = (max) => z.string().trim().min(1).max(max);
const id = z.coerce.number().int().positive();

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (value) => !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value,
    'Ngày không hợp lệ (định dạng YYYY-MM-DD)',
  );

export const mealTypeSchema = z.enum(['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK']);

export const idParamSchema = z.object({ id });

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(5),
});

export const workspaceProfileSchema = z.object({
  height: z.number().min(50).max(250),
  weight: z.number().min(10).max(400),
  calorieGoal: z.number().positive().max(10000),
  goal: text(255),
});

export const diaryEntrySchema = z.object({
  date: dateSchema,
  group: mealTypeSchema,
  name: text(255),
  serving: text(100).default('1 phần'),
  recipe_id: id.optional(),
  calories: z.number().min(0).max(10000),
  protein: z.number().min(0).max(1000).default(0),
  carbs: z.number().min(0).max(1000).default(0),
  fat: z.number().min(0).max(1000).default(0),
  fiber: z.number().min(0).max(1000).default(0),
});

const planSlot = z.object({ group: mealTypeSchema, recipe_id: id });
export const mealPlanSchema = z.object({
  initialMeals: z.array(planSlot).max(3).optional(),
  date: dateSchema,
  group: mealTypeSchema,
  recipe_id: id.nullable(),
});

export const planRecordSchema = z.object({ date: dateSchema });

export const applyAiMealPlanSchema = z.object({
  generationId: z.string().uuid(),
  date: dateSchema,
});

export const suggestRestaurantSchema = z
  .object({
    name: text(255),
    address: text(255),
    city: text(100),
    diet_type_id: id.nullable(),
    isIngredientShop: z.boolean().default(false),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
    image_url: z.string().trim().max(500).optional().nullable(),
    phone: z.string().trim().max(50).optional().nullable(),
    hours: z.string().trim().max(100).optional().nullable(),
    price_range: z.string().trim().max(100).optional().nullable(),
    separate_kitchen: z.boolean().optional().nullable(),
  })
  .refine(
    ({ isIngredientShop, diet_type_id: dietTypeId }) => (isIngredientShop ? dietTypeId === null : dietTypeId !== null),
    { path: ['diet_type_id'], message: 'Phân loại địa điểm không khớp chế độ ăn đã chọn.' },
  );

export const restaurantReviewSchema = z.object({
  stars: z.number().int().min(1).max(5),
  text: text(1000),
});
