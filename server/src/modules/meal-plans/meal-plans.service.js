import { requireFuture, todayVN } from './day.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
import { calculateBmi } from '../nutrition/nutrition.service.js';
const ACTIVITY_MULTIPLIER = {
    SEDENTARY: 1.2,
    LIGHT: 1.375,
    MODERATE: 1.55,
    ACTIVE: 1.725,
};
const GOAL_DELTA = {
    WEIGHT_LOSS: -400,
    MAINTENANCE: 0,
    MUSCLE_GAIN: 300,
};
const FALLBACK_MEALS = {
    BREAKFAST: [
        { name: 'Oatmeal with Chia Seeds & Banana', calories: 380, protein: 12, carbs: 62, fat: 9 },
        { name: 'Tofu Scramble with Spinach & Whole-Grain Toast', calories: 410, protein: 22, carbs: 38, fat: 16 },
        { name: 'Vegan Smoothie Bowl with Berries & Flax', calories: 360, protein: 14, carbs: 54, fat: 10 },
    ],
    LUNCH: [
        { name: 'Tofu & Broccoli Stir-Fry with Brown Rice', calories: 560, protein: 26, carbs: 68, fat: 18 },
        { name: 'Chickpea & Quinoa Mediterranean Salad', calories: 520, protein: 20, carbs: 64, fat: 17 },
        { name: 'Vegan Pho with Shiitake Mushrooms & Tofu', calories: 490, protein: 21, carbs: 66, fat: 12 },
    ],
    DINNER: [
        { name: 'Lentil & Sweet Potato Curry with Steamed Greens', calories: 540, protein: 24, carbs: 70, fat: 15 },
        { name: 'Grilled Tempeh with Roasted Vegetables', calories: 510, protein: 28, carbs: 42, fat: 22 },
        { name: 'Mushroom & Bok Choy Noodle Soup', calories: 470, protein: 18, carbs: 64, fat: 13 },
    ],
};
function estimateDailyCalories(input) {
    // Mifflin-St Jeor equation
    const genderOffset = input.gender === 'MALE' ? 5 : input.gender === 'FEMALE' ? -161 : -78;
    const bmr = 10 * input.weight + 6.25 * input.height - 5 * input.age + genderOffset;
    const tdee = bmr * ACTIVITY_MULTIPLIER[input.activityLevel];
    return Math.max(1200, Math.round(tdee + GOAL_DELTA[input.healthGoal]));
}
export async function listUserMealPlans(userId) {
    return prisma.mealPlan.findMany({
        where: { user_id: userId },
        orderBy: { start_date: 'desc' },
        include: {
            details: {
                orderBy: [{ day_of_week: 'asc' }, { plan_detail_id: 'asc' }],
                include: { recipe: true },
            },
        },
    });
}
export async function getMealPlanById(userId, planId) {
    const plan = await prisma.mealPlan.findUnique({
        where: { plan_id: planId },
        include: {
            details: {
                orderBy: [{ day_of_week: 'asc' }, { plan_detail_id: 'asc' }],
                include: { recipe: true },
            },
        },
    });
    if (!plan || plan.user_id !== userId) {
        throw new AppError('Meal plan not found', 404);
    }
    return plan;
}
/**
 * REQ-USR-04: Calculate BMI, save HealthProfile/HealthHistory, and generate a 7-day weekly menu
 * respecting user allergies (UserAllergy) and prioritizing available ingredients.
 */
export async function generateWeeklyMealPlan(userId, input) {
    const { bmi, category } = calculateBmi(input.height, input.weight);
    const targetCalories = estimateDailyCalories(input);
    // Save/update health profile + history
    await prisma.$transaction([
        prisma.healthProfile.upsert({
            where: { user_id: userId },
            create: {
                user_id: userId,
                height: input.height,
                weight: input.weight,
                gender: input.gender,
                health_goal: input.healthGoal,
            },
            update: {
                height: input.height,
                weight: input.weight,
                gender: input.gender,
                health_goal: input.healthGoal,
            },
        }),
        prisma.healthHistory.create({
            data: {
                user_id: userId,
                weight: input.weight,
                bmi,
            },
        }),
    ]);
    // Fetch user allergies to exclude unsafe recipes (REQ-NFR-03)
    const allergies = await prisma.userAllergy.findMany({
        where: { user_id: userId },
        select: { ingredient_id: true },
    });
    const allergyIds = allergies.map((a) => a.ingredient_id);
    // Fetch candidate recipes excluding allergenic ingredients
    const recipes = await prisma.recipe.findMany({
        where: allergyIds.length > 0
            ? {
                recipe_ingredients: {
                    none: { ingredient_id: { in: allergyIds } },
                },
            }
            : undefined,
        include: {
            recipe_ingredients: {
                include: { ingredient: true },
            },
        },
        take: 50,
    });
    if (allergyIds.length && !recipes.length) {
        throw new AppError('Chưa có công thức phù hợp với danh sách dị ứng.', 422);
    }
    // Prioritize recipes matching user's available ingredients
    const normalizedAvailable = input.availableIngredients.map((i) => i.toLowerCase());
    const rankedRecipes = [...recipes].sort((a, b) => {
        const score = (r) => r.recipe_ingredients.filter((ri) => normalizedAvailable.some((avail) => ri.ingredient.name.toLowerCase().includes(avail))).length;
        return score(b) - score(a);
    });
    const startDate = input.startDate ? new Date(input.startDate) : new Date(Date.parse(todayVN()) + 86400000);
    requireFuture(startDate);
    const endDate = new Date(startDate);
    endDate.setUTCDate(startDate.getUTCDate() + 6);
    const mealTypes = ['BREAKFAST', 'LUNCH', 'DINNER'];
    const detailsToCreate = [];
    for (let day = 1; day <= 7; day++) {
        mealTypes.forEach((mealType, mealIdx) => {
            const recipeIdx = (day - 1) * mealTypes.length + mealIdx;
            const matchedRecipe = rankedRecipes.length > 0 ? rankedRecipes[recipeIdx % rankedRecipes.length] : null;
            if (matchedRecipe) {
                detailsToCreate.push({
                    day_of_week: day,
                    meal_type: mealType,
                    recipe_id: matchedRecipe.recipe_id,
                    custom_food_name: matchedRecipe.recipe_name,
                    calories: matchedRecipe.total_calories ?? Math.round(targetCalories / 3),
                    protein: 20,
                    carbs: 55,
                    fat: 14,
                });
            }
            else {
                const fallbackList = FALLBACK_MEALS[mealType];
                const fallback = fallbackList[(day - 1) % fallbackList.length];
                detailsToCreate.push({
                    day_of_week: day,
                    meal_type: mealType,
                    recipe_id: null,
                    custom_food_name: fallback.name,
                    calories: fallback.calories,
                    protein: fallback.protein,
                    carbs: fallback.carbs,
                    fat: fallback.fat,
                });
            }
        });
    }
    const mealPlan = await prisma.mealPlan.create({
        data: {
            user_id: userId,
            title: input.title,
            start_date: startDate,
            end_date: endDate,
            target_calories: targetCalories,
            details: {
                create: detailsToCreate,
            },
        },
        include: {
            details: {
                orderBy: [{ day_of_week: 'asc' }, { plan_detail_id: 'asc' }],
                include: { recipe: true },
            },
        },
    });
    return {
        bmi,
        bmiCategory: category,
        targetCalories,
        disclaimer: 'Dietary disclaimer: This meal plan is for general vegetarian/vegan nutrition guidance and is not a substitute for professional medical advice.',
        mealPlan,
    };
}
export async function createMealPlan(userId, input) {
    requireFuture(input.startDate);
    return prisma.mealPlan.create({
        data: {
            user_id: userId,
            title: input.title,
            start_date: new Date(input.startDate),
            end_date: new Date(input.endDate),
            target_calories: input.targetCalories ?? null,
            details: {
                create: input.details.map((d) => ({
                    day_of_week: d.dayOfWeek,
                    meal_type: d.mealType,
                    recipe_id: d.recipeId ?? null,
                    custom_food_name: d.customFoodName ?? null,
                    calories: d.calories ?? null,
                    protein: d.protein ?? null,
                    carbs: d.carbs ?? null,
                    fat: d.fat ?? null,
                })),
            },
        },
        include: {
            details: {
                orderBy: [{ day_of_week: 'asc' }, { plan_detail_id: 'asc' }],
                include: { recipe: true },
            },
        },
    });
}
export async function updateMealPlan(userId, planId, input) {
    const existing = await prisma.mealPlan.findUnique({
        where: { plan_id: planId },
        select: { plan_id: true, user_id: true, start_date: true },
    });
    if (!existing || existing.user_id !== userId) {
        throw new AppError('Meal plan not found', 404);
    }
    requireFuture(existing.start_date);
    if (input.startDate) requireFuture(input.startDate);
    return prisma.$transaction(async (tx) => {
        if (input.details !== undefined) {
            await tx.mealPlanDetail.deleteMany({ where: { plan_id: planId } });
        }
        return tx.mealPlan.update({
            where: { plan_id: planId },
            data: {
                ...(input.title !== undefined ? { title: input.title } : {}),
                ...(input.startDate !== undefined ? { start_date: new Date(input.startDate) } : {}),
                ...(input.endDate !== undefined ? { end_date: new Date(input.endDate) } : {}),
                ...(input.targetCalories !== undefined ? { target_calories: input.targetCalories } : {}),
                ...(input.details !== undefined
                    ? {
                        details: {
                            create: input.details.map((d) => ({
                                day_of_week: d.dayOfWeek,
                                meal_type: d.mealType,
                                recipe_id: d.recipeId ?? null,
                                custom_food_name: d.customFoodName ?? null,
                                calories: d.calories ?? null,
                                protein: d.protein ?? null,
                                carbs: d.carbs ?? null,
                                fat: d.fat ?? null,
                            })),
                        },
                    }
                    : {}),
            },
            include: {
                details: {
                    orderBy: [{ day_of_week: 'asc' }, { plan_detail_id: 'asc' }],
                    include: { recipe: true },
                },
            },
        });
    });
}
export async function deleteMealPlan(userId, planId) {
    const existing = await prisma.mealPlan.findUnique({
        where: { plan_id: planId },
        select: { plan_id: true, user_id: true, start_date: true },
    });
    if (!existing || existing.user_id !== userId) {
        throw new AppError('Meal plan not found', 404);
    }
    requireFuture(existing.start_date);
    await prisma.mealPlan.delete({ where: { plan_id: planId } });
    return { deletedId: planId };
}
