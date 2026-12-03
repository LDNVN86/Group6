import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { AppError } from '../../middleware/error.middleware.js';
import { sendSuccess } from '../../utils/response.js';

const foodDiaryQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD')
    .optional(),
});

const createFoodDiarySchema = z.object({
  consumed_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  meal_type: z.enum(['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK']),
  recipe_id: z.number().int().positive().optional(),
  custom_food_name: z.string().trim().max(255).optional(),
  calories: z.number().nonnegative().default(0),
  serving: z.string().trim().max(100).default('1 phần'),
  protein: z.number().nonnegative().default(0),
  carbs: z.number().nonnegative().default(0),
  fat: z.number().nonnegative().default(0),
  fiber: z.number().nonnegative().default(0),
});

const foodDiaryRouter = Router();
foodDiaryRouter.use(requireAuth);

foodDiaryRouter.get('/', async (req, res, next) => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const { date } = foodDiaryQuerySchema.parse(req.query);
    const targetDate = date ? new Date(`${date}T00:00:00.000Z`) : undefined;

    const entries = await prisma.foodDiary.findMany({
      where: {
        user_id: req.user.userId,
        ...(targetDate ? { consumed_date: targetDate } : {}),
      },
      orderBy: { diary_id: 'desc' },
      include: {
        nutrients: true,
        recipe: true,
      },
    });

    return sendSuccess(res, entries, 'Fetched food diary successfully');
  } catch (err) {
    return next(err);
  }
});

foodDiaryRouter.post('/', async (req, res, next) => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);
    const input = createFoodDiarySchema.parse(req.body);

    const entry = await prisma.foodDiary.create({
      data: {
        user_id: req.user.userId,
        consumed_date: input.consumed_date
          ? new Date(`${input.consumed_date}T00:00:00.000Z`)
          : undefined,
        meal_type: input.meal_type,
        recipe_id: input.recipe_id ?? null,
        custom_food_name: input.custom_food_name ?? null,
        calories: input.calories,
        nutrients: {
          create: {
            serving: input.serving,
            protein: input.protein,
            carbs: input.carbs,
            fat: input.fat,
            fiber: input.fiber,
          },
        },
      },
      include: {
        nutrients: true,
        recipe: true,
      },
    });

    return sendSuccess(res, entry, 'Logged food diary entry successfully', 201);
  } catch (err) {
    return next(err);
  }
});

export default foodDiaryRouter;
