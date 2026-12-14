import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';

/**
 * Weekly vegetarian menu builder (REQ-USR-04).
 * Meals are picked from the recipe table, never from recipes containing a declared allergen (REQ-NFR-03).
 */
export const MEAL_PLAN_MODEL = 'recipe-planner-v1';
export const MEAL_PLAN_DISCLAIMER =
  'Thực đơn mang tính tham khảo, không thay thế tư vấn của bác sĩ hoặc chuyên gia dinh dưỡng.';

const DAY_NAMES = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
const ACTIVITY_MULTIPLIER = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 };
const GOAL_DELTA = { weight_loss: -400, maintenance: 0, muscle_gain: 300 };
const GOAL_LABEL = { weight_loss: 'giảm cân', maintenance: 'duy trì cân nặng', muscle_gain: 'tăng cơ' };
const DIET_TYPE_ID = { vegan: 1, lacto: 2, ovo: 3, lacto_ovo: 4 };
// Recipe diet -> member diets that may eat it (a vegan dish fits every vegetarian diet).
const DIET_COMPATIBILITY = { 1: [1, 2, 3, 4], 2: [2, 4], 3: [3, 4], 4: [4] };
const MEAL_SHARE = { breakfast: 0.25, lunch: 0.35, dinner: 0.3 };
const SNACK_SHARE = 0.1;
const SNACKS = [
  { name: 'Chuối và hạt điều rang', calories: 180, protein: 4, carbs: 27, fat: 8, ingredients: ['chuối', 'hạt điều'] },
  { name: 'Khoai lang luộc', calories: 130, protein: 2, carbs: 30, fat: 0.2, ingredients: ['khoai lang'] },
  { name: 'Sữa đậu nành không đường và hạnh nhân', calories: 160, protein: 9, carbs: 8, fat: 10, ingredients: ['sữa đậu nành', 'hạnh nhân'] },
  { name: 'Táo và bơ đậu phộng', calories: 200, protein: 5, carbs: 25, fat: 9, ingredients: ['táo', 'bơ đậu phộng'] },
  { name: 'Trái cây tươi theo mùa', calories: 110, protein: 1, carbs: 27, fat: 0.3, ingredients: ['trái cây tươi'] },
];

const round1 = (value) => Math.round(value * 10) / 10;

export function normalizeText(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/** True when an ingredient name mentions one of the terms (accent-insensitive, both directions). */
export function matchesAnyTerm(name, terms) {
  const value = normalizeText(name);
  return terms.some((term) => term && (value.includes(term) || term.includes(value)));
}

export function bmiCategoryOf(bmi) {
  if (bmi < 18.5) return 'Thiếu cân';
  if (bmi < 23) return 'Bình thường';
  if (bmi < 25) return 'Thừa cân';
  return 'Béo phì';
}

/** Mifflin-St Jeor BMR x activity, adjusted for the goal; never below 1200 kcal. */
export function targetDailyCalories({ heightCm, weightKg, age = 30, gender, activityLevel, goal }) {
  const genderOffset = gender === 'male' ? 5 : gender === 'female' ? -161 : -78;
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + genderOffset;
  return Math.max(1200, Math.round(bmr * ACTIVITY_MULTIPLIER[activityLevel] + GOAL_DELTA[goal]));
}

function recipeNutrition(recipe) {
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const part of recipe.recipe_ingredients) {
    const ratio = (part.quantity || 0) / 100;
    totals.calories += (part.ingredient.calories_per_100g || 0) * ratio;
    totals.protein += (part.ingredient.protein || 0) * ratio;
    totals.carbs += (part.ingredient.carbs || 0) * ratio;
    totals.fat += (part.ingredient.fat || 0) * ratio;
  }
  return { ...totals, calories: recipe.total_calories || Math.round(totals.calories) || 300 };
}

function portionLabel(portion) {
  return portion === 1 ? '' : ` (${String(portion).replace('.', ',')} phần)`;
}

function mealFromRecipe(recipe, calorieBudget) {
  const nutrition = recipeNutrition(recipe);
  const portion = Math.min(3, Math.max(0.5, Math.round((calorieBudget / nutrition.calories) * 2) / 2));
  return {
    recipeId: recipe.recipe_id,
    name: `${recipe.recipe_name}${portionLabel(portion)}`,
    estimatedCalories: Math.round(nutrition.calories * portion),
    proteinG: round1(nutrition.protein * portion),
    carbsG: round1(nutrition.carbs * portion),
    fatG: round1(nutrition.fat * portion),
    ingredients: recipe.recipe_ingredients.map((part) => part.ingredient.name),
    instructions: recipe.instructions || '',
  };
}

function mealFromSnack(snack, calorieBudget) {
  const portion = Math.min(2, Math.max(0.5, Math.round((calorieBudget / snack.calories) * 2) / 2));
  return {
    name: `${snack.name}${portionLabel(portion)}`,
    estimatedCalories: Math.round(snack.calories * portion),
    proteinG: round1(snack.protein * portion),
    carbsG: round1(snack.carbs * portion),
    fatG: round1(snack.fat * portion),
    ingredients: snack.ingredients,
    instructions: '',
  };
}

function tipsFor({ goal, dietTypeId, allergies }) {
  const tips = {
    weight_loss: ['Ưu tiên rau xanh và đạm thực vật ở mỗi bữa để no lâu, hạn chế đồ chiên và nước ngọt.'],
    muscle_gain: ['Bổ sung đạm thực vật (đậu hũ, tempeh, các loại đậu) sau buổi tập và ăn đủ tinh bột nguyên cám.'],
    maintenance: ['Giữ giờ ăn đều đặn và đa dạng màu sắc rau củ trong ngày để đủ vi chất.'],
  }[goal];
  tips.push('Uống đủ 1,5 - 2 lít nước mỗi ngày.');
  if (dietTypeId === 1) tips.push('Người ăn thuần chay nên bổ sung vitamin B12 từ thực phẩm tăng cường hoặc viên uống.');
  if (allergies.length) tips.push(`Thực đơn đã loại các món có: ${allergies.join(', ')}. Hãy kiểm tra lại nhãn thực phẩm khi mua.`);
  return tips;
}

/**
 * @param request validated weeklyMealPlanSchema body
 * @param userId  signed-in member, or undefined for a guest (nothing is stored for guests)
 */
export async function generateWeeklyMealPlan(request, userId) {
  let dietTypeId = DIET_TYPE_ID[request.dietaryType] ?? 1;
  const allergyNames = [...request.allergies];
  if (userId) {
    const [profile, allergies] = await Promise.all([
      prisma.healthProfile.findUnique({ where: { user_id: userId }, select: { diet_type_id: true } }),
      prisma.userAllergy.findMany({ where: { user_id: userId }, include: { ingredient: { select: { name: true } } } }),
    ]);
    // The saved profile wins over what the browser sent.
    if (DIET_COMPATIBILITY[profile?.diet_type_id]) dietTypeId = profile.diet_type_id;
    for (const allergy of allergies) {
      if (!matchesAnyTerm(allergy.ingredient.name, allergyNames.map(normalizeText))) allergyNames.push(allergy.ingredient.name);
    }
  }
  const allergyTerms = allergyNames.map(normalizeText).filter(Boolean);
  const pantryTerms = request.availableIngredients.map(normalizeText).filter(Boolean);

  const candidates = await prisma.recipe.findMany({
    where: { OR: [{ post_id: null }, { post: { status: 'PUBLISHED', deleted_at: null } }] },
    include: { recipe_ingredients: { include: { ingredient: true } } },
    orderBy: { recipe_id: 'asc' },
    take: 200,
  });
  const seasonalTerms = (request.seasonalIngredients ?? []).map(normalizeText);
  const seasonalScore = (recipe) => seasonalTerms.filter((term) =>
    normalizeText([recipe.recipe_name, ...recipe.recipe_ingredients.map((part) => part.ingredient.name)].join(' ')).includes(term)).length;
  const pantryScore = (recipe) =>
    recipe.recipe_ingredients.filter((part) => matchesAnyTerm(part.ingredient.name, pantryTerms)).length;
  const recipes = candidates
    .filter((recipe) => !recipe.diet_type_id || DIET_COMPATIBILITY[recipe.diet_type_id]?.includes(dietTypeId))
    .filter((recipe) => !matchesAnyTerm(recipe.recipe_name, allergyTerms))
    .filter((recipe) => !recipe.recipe_ingredients.some((part) => matchesAnyTerm(part.ingredient.name, allergyTerms)))
    .sort((a, b) => pantryScore(b) - pantryScore(a) || seasonalScore(b) - seasonalScore(a));
  if (!recipes.length) {
    throw new AppError('Chưa có công thức phù hợp với chế độ ăn và danh sách dị ứng của bạn.', 422, {
      code: 'NO_MATCHING_RECIPES',
    });
  }
  const snacks = SNACKS.filter((snack) => !snack.ingredients.some((name) => matchesAnyTerm(name, allergyTerms)));

  const target = targetDailyCalories(request);
  const bmi = round1(request.weightKg / (request.heightCm / 100) ** 2);
  const weeklyPlan = Array.from({ length: request.days }, (_, index) => {
    const day = { day: DAY_NAMES[index], dayNumber: index + 1 };
    Object.keys(MEAL_SHARE).forEach((meal, mealIndex) => {
      // Step 4 instead of 3 when the pool is a multiple of 3, so days do not repeat the same trio.
      const step = recipes.length % 3 === 0 ? 4 : 3;
      const recipe = recipes[(index * step + mealIndex) % recipes.length];
      day[meal] = mealFromRecipe(recipe, target * MEAL_SHARE[meal]);
    });
    if (snacks.length) day.snacks = mealFromSnack(snacks[index % snacks.length], target * SNACK_SHARE);
    const meals = [day.breakfast, day.lunch, day.dinner, day.snacks].filter(Boolean);
    const sum = (field) => meals.reduce((total, meal) => total + meal[field], 0);
    return {
      ...day,
      dailyCalories: Math.round(sum('estimatedCalories')),
      dailyProteinG: round1(sum('proteinG')),
      dailyCarbsG: round1(sum('carbsG')),
      dailyFatG: round1(sum('fatG')),
    };
  });

  const needed = new Map();
  for (const day of weeklyPlan) {
    for (const meal of [day.breakfast, day.lunch, day.dinner, day.snacks].filter(Boolean)) {
      for (const name of meal.ingredients) {
        if (!matchesAnyTerm(name, pantryTerms)) needed.set(normalizeText(name), name);
      }
    }
  }

  const title = `Thực đơn chay ${request.days} ngày - ${GOAL_LABEL[request.goal]}`;
  const plan = {
    title,
    profileSummary: {
      targetDailyCalories: target,
      bmi,
      bmiCategory: bmiCategoryOf(bmi),
      dietaryType: request.dietaryType,
      goal: request.goal,
      excludedAllergies: allergyNames,
    },
    weeklyPlan,
    groceryShoppingList: [...needed.values()].slice(0, 40),
    nutritionistTips: tipsFor({ goal: request.goal, dietTypeId, allergies: allergyNames }),
    disclaimer: MEAL_PLAN_DISCLAIMER,
    chat: {
      title,
      text: `Mình đã lên ${title.toLowerCase()} với khoảng ${target} kcal/ngày (BMI ${String(bmi).replace('.', ',')} - ${bmiCategoryOf(bmi)}). ${MEAL_PLAN_DISCLAIMER}`,
    },
  };

  if (!userId) return plan;
  const generation = await prisma.aiGeneration.create({
    data: {
      userId,
      type: 'MEAL_PLAN',
      status: 'COMPLETED',
      modelName: MEAL_PLAN_MODEL,
      requestPayload: request,
      promptMessages: [],
      responsePayload: plan,
      completedAt: new Date(),
    },
    select: { id: true },
  });
  return { ...plan, generationId: generation.id };
}
