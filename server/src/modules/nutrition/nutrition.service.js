import { prisma } from '../../config/prisma.js';
import { normalizeText } from '../ai/ai.mealPlanner.js';
import { AppError } from '../../middleware/error.middleware.js';
export function calculateBmi(heightCm, weightKg) {
    const heightM = heightCm / 100;
    const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
    let category;
    if (bmi < 18.5)
        category = 'Underweight';
    else if (bmi < 25)
        category = 'Normal';
    else if (bmi < 30)
        category = 'Overweight';
    else
        category = 'Obese';
    return { bmi, category };
}
export async function listIngredients(query) {
    return prisma.ingredient.findMany({
        where: query.q
            ? { name: { contains: query.q, mode: 'insensitive' } }
            : undefined,
        take: query.limit,
        orderBy: { name: 'asc' },
        include: { details: true },
    });
}
export async function listRecipes(query) {
    const where = {
        ...(query.categoryId ? { category_id: query.categoryId } : {}),
        ...(query.dietTypeId ? { diet_type_id: query.dietTypeId } : {}),
        ...(query.q
            ? {
                OR: [
                    { recipe_name: { contains: query.q, mode: 'insensitive' } },
                    { description: { contains: query.q, mode: 'insensitive' } },
                ],
            }
            : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
        prisma.recipe.findMany({
            where,
            skip,
            take: query.limit,
            orderBy: { recipe_id: 'desc' },
            include: {
                categories: true,
                diet_type: true,
                recipe_ingredients: {
                    include: { ingredient: true },
                },
            },
        }),
        prisma.recipe.count({ where }),
    ]);
    return {
        items,
        pagination: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages: Math.ceil(total / query.limit),
        },
    };
}
export async function getRecipeById(recipeId) {
    const recipe = await prisma.recipe.findUnique({
        where: { recipe_id: recipeId },
        include: {
            categories: true,
            diet_type: true,
            post: {
                include: { blog: true, video: true },
            },
            recipe_ingredients: {
                include: { ingredient: true },
            },
        },
    });
    if (!recipe) {
        throw new AppError('Recipe not found', 404);
    }
    return recipe;
}
/**
 * REQ-USR-07: Suggest related cooking tutorial videos and blog posts when searching for a recipe.
 */
export async function getRecipeContentSuggestions(query) {
    // Vietnamese users often type without accents ("pho chay"), which a SQL `contains` cannot match,
    // so candidates are compared in memory on accent-stripped text. The catalog is small (take: 300).
    const keyword = normalizeText(query.q);
    const matches = (...texts) => texts.some((text) => text && normalizeText(text).includes(keyword));
    const [recipes, posts] = await Promise.all([
        prisma.recipe.findMany({
            take: 300,
            orderBy: { recipe_id: 'asc' },
            include: {
                categories: true,
                diet_type: true,
            },
        }),
        prisma.post.findMany({
            where: { status: 'PUBLISHED', deleted_at: null, post_type: { in: ['BLOG', 'VIDEO'] } },
            take: 300,
            orderBy: { created_at: 'desc' },
            include: {
                author: { select: { user_id: true, full_name: true } },
                blog: true,
                video: true,
                post_categories: { include: { category: true } },
                recipe: { select: { recipe_name: true } },
            },
        }),
    ]);
    const relatedPosts = posts
        .filter((p) => matches(p.blog?.title, p.blog?.content, p.video?.title, ...p.recipe.map((r) => r.recipe_name)))
        .map(({ recipe, ...post }) => post);
    const suggestedVideos = relatedPosts
        .filter((p) => p.video !== null)
        .slice(0, query.limit);
    const suggestedBlogs = relatedPosts
        .filter((p) => p.blog !== null)
        .slice(0, query.limit);
    return {
        query: query.q,
        recipes: recipes.filter((r) => matches(r.recipe_name, r.description)).slice(0, query.limit),
        suggestedVideos,
        suggestedBlogs,
    };
}
export async function getHealthProfile(userId) {
    const [profile, history, allergies] = await Promise.all([
        prisma.healthProfile.findUnique({
            where: { user_id: userId },
            include: { diet_type: true },
        }),
        prisma.healthHistory.findMany({
            where: { user_id: userId },
            orderBy: { recorded_date: 'desc' },
            take: 10,
        }),
        prisma.userAllergy.findMany({
            where: { user_id: userId },
            include: { ingredient: true },
        }),
    ]);
    const bmiSummary = profile?.height && profile?.weight
        ? calculateBmi(profile.height, profile.weight)
        : null;
    return {
        profile,
        bmiSummary,
        history,
        allergies: allergies.map((a) => a.ingredient),
    };
}
export async function upsertHealthProfile(userId, input) {
    const { bmi, category } = calculateBmi(input.height, input.weight);
    const profile = await prisma.healthProfile.upsert({
        where: { user_id: userId },
        create: {
            user_id: userId,
            height: input.height,
            weight: input.weight,
            dob: input.dob ? new Date(input.dob) : null,
            gender: input.gender ?? null,
            health_goal: input.healthGoal ?? null,
            diet_type_id: input.dietTypeId ?? null,
        },
        update: {
            height: input.height,
            weight: input.weight,
            ...(input.dob !== undefined ? { dob: new Date(input.dob) } : {}),
            ...(input.gender !== undefined ? { gender: input.gender } : {}),
            ...(input.healthGoal !== undefined ? { health_goal: input.healthGoal } : {}),
            ...(input.dietTypeId !== undefined ? { diet_type_id: input.dietTypeId } : {}),
        },
        include: { diet_type: true },
    });
    const historyEntry = await prisma.healthHistory.create({
        data: {
            user_id: userId,
            weight: input.weight,
            bmi,
        },
    });
    if (input.allergyIngredientIds !== undefined) {
        await prisma.$transaction([
            prisma.userAllergy.deleteMany({ where: { user_id: userId } }),
            ...(input.allergyIngredientIds.length > 0
                ? [
                    prisma.userAllergy.createMany({
                        data: input.allergyIngredientIds.map((ingredientId) => ({
                            user_id: userId,
                            ingredient_id: ingredientId,
                        })),
                        skipDuplicates: true,
                    }),
                ]
                : []),
        ]);
    }
    return {
        profile,
        bmi,
        bmiCategory: category,
        historyEntry,
    };
}
