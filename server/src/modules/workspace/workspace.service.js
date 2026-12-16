import { lockMenu, requireToday, todayVN } from '../meal-plans/day.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
import { normalizeText, targetDailyCalories } from '../ai/ai.mealPlanner.js';
import * as categoriesService from '../categories/categories.service.js';

/**
 * Workspace = the aggregated views the web client is built on:
 * one public catalog, plus the member's own posts and meal journal.
 */
const DAYS_IN_WEEK = 7;
const MEAL_GROUPS = { BREAKFAST: 'breakfast', LUNCH: 'lunch', DINNER: 'dinner', SNACK: 'snack' };
// A vegan recipe also fits lacto / ovo / lacto-ovo diets, and so on.
const DIET_COMPATIBILITY = { 1: [1, 2, 3, 4], 2: [2, 4], 3: [3, 4], 4: [4], 5: [5] };
const AI_MEAL_FIELDS = { breakfast: 'BREAKFAST', lunch: 'LUNCH', dinner: 'DINNER', snacks: 'SNACK' };

const postInclude = {
  author: { select: { user_id: true, full_name: true } },
  blog: true,
  video: true,
  post_categories: { include: { category: true } },
  attachments: { orderBy: { attachment_id: 'asc' } },
  comments: {
    where: { status: 'ACTIVE', deleted_at: null },
    orderBy: { created_at: 'asc' },
    include: { user: { select: { user_id: true, full_name: true } } },
  },
  post_votes: { select: { user_id: true, vote_type: true } },
};

const dateKey = (date) => date.toISOString().slice(0, 10);

/**
 * Daily targets suggested from the health profile for members who have not set their own yet,
 * so the journal never compares meals against a 0 kcal goal.
 */
export function suggestedTargets(profile, now = new Date()) {
  if (!profile?.height || !profile?.weight) return null;
  const goalText = normalizeText(profile.health_goal);
  const goal = /giam|lose|loss/.test(goalText) ? 'weight_loss' : /tang|gain|muscle/.test(goalText) ? 'muscle_gain' : 'maintenance';
  const age = profile.dob ? Math.floor((now - new Date(profile.dob)) / (365.25 * 86400000)) : 30;
  const calorieGoal = targetDailyCalories({
    heightCm: profile.height,
    weightKg: profile.weight,
    age: age >= 10 && age <= 120 ? age : 30,
    gender: { MALE: 'male', FEMALE: 'female' }[profile.gender],
    activityLevel: 'light',
    goal,
  });
  return {
    calorieGoal,
    // 15% protein, 55% carbohydrate, 30% fat of daily energy; 14 g fibre per 1000 kcal
    macroGoals: {
      protein: Math.round((calorieGoal * 0.15) / 4),
      carbs: Math.round((calorieGoal * 0.55) / 4),
      fat: Math.round((calorieGoal * 0.3) / 9),
      fiber: Math.round((calorieGoal / 1000) * 14),
    },
  };
}

/** "Phở chay (1,5 phần)" -> { name: "Phở chay", serving: "1,5 phần" } */
export function splitPortion(label = '') {
  const match = /^(.*?)\s*\(([\d.,]+ phần)\)$/.exec(label);
  return match ? { name: match[1], serving: match[2] } : { name: label, serving: '1 phần' };
}

/** ISO week (Monday -> Sunday) containing `YYYY-MM-DD`, in UTC like the @db.Date columns. */
export function weekRangeOf(dateString) {
  const day = new Date(dateString);
  const monday = new Date(day);
  monday.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + DAYS_IN_WEEK - 1);
  return { monday, sunday };
}

/** Seed data stores alternatives either as plain names or as { name, ratio } objects. */
function alternativeLabel(alternative) {
  if (typeof alternative === 'string') return alternative;
  if (!alternative?.name) return '';
  return alternative.ratio ? `${alternative.name} (tỉ lệ ${alternative.ratio})` : alternative.name;
}

function initialsOf(fullName = '') {
  return fullName.trim().split(/\s+/).slice(-2).map((part) => part[0] || '').join('').toUpperCase();
}

export function mapPost(post) {
  const category = post.post_categories?.[0];
  return {
    ...post,
    ...post.blog,
    ...post.video,
    post_id: post.post_id,
    title: post.blog?.title ?? post.video?.title ?? '',
    content: post.blog?.content ?? post.video?.transcript ?? '',
    video_url: post.video?.video_url ?? null,
    thumbnail_url: post.video?.thumbnail_url ?? null,
    image: post.video?.thumbnail_url ?? null,
    author_full_name: post.author?.full_name ?? '',
    initials: initialsOf(post.author?.full_name),
    category_id: category?.category_id ?? null,
    categoryId: category?.category_id ?? null,
    category: category?.category ?? null,
    attachments: (post.attachments ?? []).map((item) => ({
      id: item.attachment_id,
      url: item.file_url,
      type: String(item.file_type || 'image').toLowerCase(),
      name: item.file_name,
    })),
    vote_count: (post.post_votes ?? []).reduce((sum, vote) => sum + (vote.vote_type === 'UPVOTE' ? 1 : -1), 0),
    comments: (post.comments ?? []).map((comment) => ({
      comment_id: comment.comment_id,
      post_id: comment.post_id,
      user_id: comment.user_id,
      content: comment.content,
      created_at: comment.created_at,
      user_full_name: comment.user?.full_name ?? '',
    })),
  };
}

function mapIngredient(ingredient) {
  const { details, ...base } = ingredient;
  return {
    ...base,
    id: String(ingredient.ingredient_id),
    category: details?.category || 'other',
    origin: details?.origin || 'Chưa cập nhật',
    plant: details?.plant ?? null,
    description: details?.description || '',
    cooking: details?.cooking || '',
    aliases: details?.aliases || '',
    image: details?.image_url ?? null,
    image_url: details?.image_url ?? null,
  };
}

function mapRecipe(recipe) {
  const parts = recipe.recipe_ingredients ?? [];
  const nutrition = { protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const part of parts) {
    for (const field of Object.keys(nutrition)) {
      nutrition[field] += ((part.ingredient[field] || 0) * part.quantity) / 100;
    }
  }
  return {
    ...recipe,
    image: recipe.image_url,
    ingredients: parts.map((part) => `${part.quantity} ${part.unit} ${part.ingredient.name}`),
    recipeIngredients: parts.map((part) => ({
      recipe_id: part.recipe_id,
      ingredient_id: part.ingredient_id,
      quantity: part.quantity,
      unit: part.unit,
      ingredient: part.ingredient,
    })),
    compatible_diet_type_ids:
      DIET_COMPATIBILITY[recipe.diet_type_id] || (recipe.diet_type_id ? [recipe.diet_type_id] : []),
    nutrition,
  };
}

function restaurantType(place) {
  if (place.isIngredientShop) return 'shop';
  if (place.diet_type_id === 5) return 'buddhist';
  return place.diet_type_id === 1 ? 'vegan' : 'separate';
}

export function mapRestaurant(place) {
  const { restaurant_recipes: links = [], reviews = [], details, ...base } = place;
  const menu = links.map((link, index) => ({
    name: link.recipe.recipe_name,
    recipe_id: link.recipe_id,
    recipe_name: link.recipe.recipe_name,
    description: link.recipe.description ?? '',
    image_url: link.recipe.image_url ?? null,
    prep_time: link.recipe.prep_time ?? 0,
    total_calories: link.recipe.total_calories ?? null,
    price: link.price?.price != null ? Number(link.price.price) : null,
    is_best_seller: index < 2,
  }));
  const best_sellers = menu.filter((dish) => dish.is_best_seller);
  return {
    ...base,
    details,
    id: place.restaurant_id,
    latitude: place.latitude === null ? null : Number(place.latitude),
    longitude: place.longitude === null ? null : Number(place.longitude),
    lat: place.latitude === null ? null : Number(place.latitude),
    lng: place.longitude === null ? null : Number(place.longitude),
    type: restaurantType(place),
    city: details?.city || 'Chưa cập nhật',
    hours: details?.hours || 'Chưa cập nhật',
    price_range: details?.price_range || 'Chưa cập nhật',
    price: details?.price_range || '',
    separate: details?.separate_kitchen ?? null,
    separate_kitchen: details?.separate_kitchen ?? null,
    image: place.image_url,
    proposed: place.source === 'proposal',
    dishes: links.map((link) => link.recipe.recipe_name).join(', '),
    menu,
    best_sellers,
    reviews: reviews.map((review) => ({
      id: review.review_id,
      name: review.user?.full_name ?? 'Thành viên',
      stars: review.stars,
      text: review.content,
      date: review.created_at,
    })),
  };
}

/** Public catalog: diet types, categories, recipes, ingredients, swaps, restaurants and the community feed. */
export async function loadCatalog() {
  const [diets, categories, ingredients, swaps, recipes, posts, restaurants, liquidIngredientDensities] =
    await Promise.all([
      categoriesService.listDietTypes(),
      categoriesService.listCategories(),
      prisma.ingredient.findMany({ orderBy: { name: 'asc' }, include: { details: true } }),
      prisma.ingredientAlternative.findMany({ orderBy: { id: 'asc' } }),
      prisma.recipe.findMany({
        where: { OR: [{ post_id: null }, { post: { status: 'PUBLISHED', deleted_at: null } }] },
        orderBy: { recipe_id: 'desc' },
        include: {
          categories: true,
          diet_type: true,
          recipe_ingredients: { include: { ingredient: true } },
        },
      }),
      prisma.post.findMany({
        where: { status: 'PUBLISHED', deleted_at: null, post_type: { in: ['BLOG', 'VIDEO'] } },
        orderBy: { created_at: 'desc' },
        take: 100,
        include: postInclude,
      }),
      prisma.restaurant.findMany({
        where: { status: 'APPROVED' },
        orderBy: [{ rating: 'desc' }, { restaurant_id: 'asc' }],
        include: {
          details: true,
          diet_type: true,
          restaurant_recipes: {
            orderBy: { recipe_id: 'asc' },
            include: {
              recipe: {
                select: {
                  recipe_id: true,
                  recipe_name: true,
                  description: true,
                  image_url: true,
                  prep_time: true,
                  total_calories: true,
                },
              },
              price: true,
            },
          },
          reviews: {
            orderBy: { created_at: 'desc' },
            take: 20,
            include: { user: { select: { full_name: true } } },
          },
        },
      }),
      prisma.liquidIngredientDensity.findMany(),
    ]);

  return {
    diets,
    categories,
    swaps: swaps.map((swap) => ({
      ...swap,
      alternatives: (Array.isArray(swap.alternatives) ? swap.alternatives : []).map(alternativeLabel).filter(Boolean),
    })),
    ingredients: ingredients.map(mapIngredient),
    recipes: recipes.map(mapRecipe),
    posts: posts.filter((post) => post.blog || post.video).map(mapPost),
    restaurants: restaurants.map(mapRestaurant),
    liquidIngredientDensities,
  };
}

/** The member's own posts in every status except deleted (REQ-USR-02). */
export async function getMyPosts(userId) {
  const posts = await prisma.post.findMany({
    where: { author_id: userId, deleted_at: null, post_type: { in: ['BLOG', 'VIDEO'] } },
    orderBy: { created_at: 'desc' },
    include: postInclude,
  });
  return posts.filter((post) => post.blog || post.video).map(mapPost);
}

/** AI moderation requests for the member's own posts / comments, newest first (REQ-ADM-05 feedback). */
export async function listModerationJobs(userId, { page, limit }) {
  const where = { userId };
  const [rows, total, pending] = await Promise.all([
    prisma.contentModerationJob.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true, postId: true, commentId: true, contentVersion: true, title: true, content: true,
        status: true, result: true, errorMessage: true, createdAt: true, completedAt: true,
        post: { select: { status: true, moderationVersion: true } },
        comment: { select: { status: true, moderationVersion: true } },
      },
    }),
    prisma.contentModerationJob.count({ where }),
    prisma.contentModerationJob.count({ where: { ...where, status: { in: ['PENDING', 'PROCESSING'] } } }),
  ]);
  const items = rows.map(({ title, content, post, comment, ...job }) => {
    const target = post || comment;
    return {
      ...job,
      preview: (title || content || '').slice(0, 120),
      targetStatus: target?.status || 'DELETED',
      isCurrent: target?.moderationVersion === job.contentVersion,
    };
  });
  return { items, meta: { page, limit, total, pending } };
}

/** Health targets, food diary by day and weekly plan of the member (REQ-USR-04). */
export async function getJournal(userId) {
  await syncDiary(userId);
  const [profile, preferences, diaries, plans] = await Promise.all([
    prisma.healthProfile.findUnique({ where: { user_id: userId } }),
    prisma.profilePreference.findUnique({ where: { user_id: userId } }),
    prisma.foodDiary.findMany({
      where: { user_id: userId },
      orderBy: [{ consumed_date: 'desc' }, { diary_id: 'asc' }],
      include: { recipe: { select: { recipe_name: true } }, nutrients: true },
    }),
    prisma.mealPlan.findMany({ where: { user_id: userId }, include: { details: true } }),
  ]);

  const suggested = preferences?.calorie_goal ? null : suggestedTargets(profile);
  const journal = {
    profile: profile
      ? {
          height: profile.height,
          weight: profile.weight,
          dob: profile.dob,
          gender: profile.gender,
          diet_type_id: profile.diet_type_id,
          health_goal: profile.health_goal,
          calorieGoal: preferences?.calorie_goal || suggested?.calorieGoal || 0,
          calorieGoalSuggested: Boolean(suggested),
          goal: preferences?.goal || profile.health_goal || 'Theo dõi',
          macroGoals: suggested?.macroGoals ?? {
            protein: preferences?.protein_goal || 0,
            carbs: preferences?.carbs_goal || 0,
            fat: preferences?.fat_goal || 0,
            fiber: preferences?.fiber_goal || 0,
          },
        }
      : null,
    days: {},
    plans: {},
    customPlans: {},
  };

  for (const diary of diaries) {
    if (!diary.consumed_date) continue;
    (journal.days[dateKey(diary.consumed_date)] ??= []).push({
      id: diary.diary_id,
      planned: Boolean(diary.plan_key),
      recipe_id: diary.recipe_id,
      name: diary.custom_food_name || diary.recipe?.recipe_name || 'Món ăn',
      group: MEAL_GROUPS[diary.meal_type],
      calories: diary.calories || 0,
      serving: diary.nutrients?.serving || '',
      protein: diary.nutrients?.protein || 0,
      carbs: diary.nutrients?.carbs || 0,
      fat: diary.nutrients?.fat || 0,
      fiber: diary.nutrients?.fiber || 0,
    });
  }

  const latest = new Map();
  for (const plan of plans) {
    for (const detail of plan.details) {
      const day = new Date(plan.start_date);
      day.setUTCDate(day.getUTCDate() + detail.day_of_week - 1);
      const key = dateKey(day);
      const group = MEAL_GROUPS[detail.meal_type];
      if (!group) continue;
      const slot = key + group;
      if (latest.get(slot) > detail.plan_detail_id) continue;
      latest.set(slot, detail.plan_detail_id);
      delete journal.plans[key]?.[group];
      delete journal.customPlans[key]?.[group];
      // Meals applied from an AI menu keep their own portion and calories ("Phở chay (1,5 phần)"),
      // so they are shown as AI suggestions instead of the plain one-portion recipe.
      if (detail.recipe_id && !detail.custom_food_name) {
        (journal.plans[key] ??= {})[group] = String(detail.recipe_id);
      } else if (detail.custom_food_name) {
        (journal.customPlans[key] ??= {})[group] = {
          recipe_id: detail.recipe_id,
          name: detail.custom_food_name,
          calories: detail.calories || 0,
          protein: detail.protein || 0,
          carbs: detail.carbs || 0,
          fat: detail.fat || 0,
        };
      }
    }
  }

  return journal;
}

export async function updateProfile(userId, { height, weight, calorieGoal, goal }) {
  await prisma.$transaction(async (tx) => {
    const previous = await tx.healthProfile.findUnique({ where: { user_id: userId }, select: { weight: true } });
    await tx.healthProfile.upsert({
      where: { user_id: userId },
      create: { user_id: userId, height, weight, health_goal: goal },
      update: { height, weight, health_goal: goal },
    });
    await tx.profilePreference.upsert({
      where: { user_id: userId },
      create: { user_id: userId, calorie_goal: calorieGoal, goal },
      update: { calorie_goal: calorieGoal, goal },
    });
    if (previous?.weight !== weight) {
      const heightM = height / 100;
      await tx.healthHistory.create({
        data: { user_id: userId, weight, bmi: Number((weight / (heightM * heightM)).toFixed(1)) },
      });
    }
  });
  return { saved: true };
}

async function assertRecipeExists(tx, recipeId) {
  const recipe = await tx.recipe.findUnique({ where: { recipe_id: recipeId }, select: { recipe_id: true } });
  if (!recipe) throw new AppError('Không tìm thấy công thức.', 404);
}

export async function addDiaryEntry(userId, data) {
  return prisma.$transaction(async (tx) => {
    await lockMenu(tx, userId);
    requireToday(data.date);
    await snapshotDue(tx, userId, data.date);
    if (data.recipe_id) await assertRecipeExists(tx, data.recipe_id);
    return tx.foodDiary.create({
      data: {
        user_id: userId,
        consumed_date: new Date(data.date),
        meal_type: data.group,
        custom_food_name: data.name,
        recipe_id: data.recipe_id ?? null,
        calories: data.calories,
        nutrients: {
          create: {
            serving: data.serving,
            protein: data.protein,
            carbs: data.carbs,
            fat: data.fat,
            fiber: data.fiber,
          },
        },
      },
      include: { nutrients: true, recipe: true },
    });
  }, { timeout: 60000 });
}

export async function deleteDiaryEntry(userId, diaryId) {
  await syncDiary(userId);
  const result = await prisma.foodDiary.deleteMany({ where: { diary_id: diaryId, user_id: userId, plan_key: null, consumed_date: new Date(todayVN()) } });
  if (!result.count) throw new AppError('Không tìm thấy nhật ký của bạn.', 404);
  return { deleted: true };
}

async function findOrCreateWeekPlan(tx, userId, date, attributes = {}) {
  const { monday, sunday } = weekRangeOf(date);
  const existing = await tx.mealPlan.findFirst({
    where: { user_id: userId, start_date: monday },
    orderBy: { plan_id: 'asc' },
  });
  if (existing) {
    return Object.keys(attributes).length
      ? tx.mealPlan.update({ where: { plan_id: existing.plan_id }, data: attributes })
      : existing;
  }
  return tx.mealPlan.create({
    data: {
      user_id: userId,
      start_date: monday,
      end_date: sunday,
      title: `Thực đơn tuần ${dateKey(monday)}`,
      ...attributes,
    },
  });
}

// The separate meal-plans API also allows weeks starting on days other than Monday.
async function clearSlots(tx, userId, dates, group) {
  const targets = dates.map(date => new Date(date)).sort((a, b) => a - b);
  const plans = await tx.mealPlan.findMany({
    where: { user_id: userId, start_date: { gte: new Date(targets[0].getTime() - 6 * 86400000), lte: targets.at(-1) } },
    select: { plan_id: true, start_date: true },
  });
  const slots = plans.map(plan => ({
    plan_id: plan.plan_id,
    day_of_week: { in: targets.map(day => (day - plan.start_date) / 86400000 + 1).filter(n => n >= 1 && n <= 7) },
  }));
  if (slots.length) await tx.mealPlanDetail.deleteMany({ where: { OR: slots, meal_type: group } });
}

export async function setMealPlan(userId, { date, group, recipe_id: recipeId, initialMeals = [] }) {
  return prisma.$transaction(async (tx) => {
    await lockMenu(tx, userId);
    const today = todayVN();
    if (date < today || (date === today && (!recipeId || await hasMenu(tx, userId, date)))) {
      throw new AppError('Thực đơn ngày này đã khóa.', 409);
    }
    const meals = [{ group, recipe_id: recipeId }, ...initialMeals];
    if ((initialMeals.length && date !== today) || new Set(meals.map(m => m.group)).size !== meals.length) {
      throw new AppError('Danh sách bữa ăn không hợp lệ.', 400);
    }
    const plan = await findOrCreateWeekPlan(tx, userId, date);
    const dayOfWeek = ((new Date(date).getUTCDay() + 6) % DAYS_IN_WEEK) + 1;
    if (date !== today) await clearSlots(tx, userId, [date], group);
    for (const meal of meals) {
      if (!meal.recipe_id) continue;
      await assertRecipeExists(tx, meal.recipe_id);
      await tx.mealPlanDetail.create({ data: {
        plan_id: plan.plan_id, day_of_week: dayOfWeek, meal_type: meal.group, recipe_id: meal.recipe_id,
      } });
    }
    if (date === today) await snapshotDue(tx, userId, today);
    return { saved: true };
  }, { timeout: 60000 });
}

function diaryFromPlanDetail(detail) {
  // AI-applied meals carry their own name, portion and macros; keep the recipe link when there is one.
  if (!detail.recipe || detail.custom_food_name) {
    const { name, serving } = splitPortion(detail.custom_food_name ?? '');
    return {
      serving,
      diary: {
        custom_food_name: name,
        calories: detail.calories ?? 0,
        ...(detail.recipe ? { recipe_id: detail.recipe.recipe_id } : {}),
      },
      nutrients: { protein: detail.protein ?? 0, carbs: detail.carbs ?? 0, fat: detail.fat ?? 0, fiber: 0 },
    };
  }
  const nutrients = { protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const part of detail.recipe.recipe_ingredients) {
    for (const field of Object.keys(nutrients)) {
      nutrients[field] += ((part.ingredient[field] || 0) * part.quantity) / 100;
    }
  }
  return {
    diary: { recipe_id: detail.recipe.recipe_id, custom_food_name: detail.recipe.recipe_name, calories: detail.recipe.total_calories ?? 0 },
    nutrients,
  };
}

async function hasMenu(tx, userId, date) {
  const day = new Date(date);
  const plans = await tx.mealPlan.findMany({
    where: { user_id: userId, start_date: { lte: day }, end_date: { gte: day } },
    select: { start_date: true, details: { select: { day_of_week: true } } },
  });
  return plans.some(p => p.details.some(d => d.day_of_week === (day - p.start_date) / 86400000 + 1))
    || Boolean(await tx.foodDiary.findFirst({ where: { user_id: userId, consumed_date: day }, select: { diary_id: true } }));
}

// A nullable unique key leaves manual extras unrestricted, including two servings of the same dish.
async function snapshotDue(tx, userId, today) {
  const due = await tx.$queryRaw`
    SELECT DISTINCT ON (p.start_date + d.day_of_week - 1, d.meal_type)
      d.plan_detail_id, p.start_date + d.day_of_week - 1 AS day
    FROM meal_plans p JOIN meal_plan_details d USING (plan_id)
    WHERE p.user_id = ${userId} AND p.start_date + d.day_of_week - 1 <= ${today}::date
      AND (d.recipe_id IS NOT NULL OR d.custom_food_name IS NOT NULL)
      AND NOT EXISTS (SELECT 1 FROM food_diaries f WHERE f.plan_key =
        concat(p.user_id, ':', to_char(p.start_date + d.day_of_week - 1, 'YYYY-MM-DD'), ':', d.meal_type))
    ORDER BY p.start_date + d.day_of_week - 1, d.meal_type, d.plan_detail_id DESC`;
  if (!due.length) return 0;
  const details = await tx.mealPlanDetail.findMany({
    where: { plan_detail_id: { in: due.map(d => d.plan_detail_id) } },
    include: { recipe: { include: { recipe_ingredients: { include: { ingredient: true } } } } },
  });
  const byId = new Map(details.map(d => [d.plan_detail_id, d]));
  for (const { day, plan_detail_id } of due) {
    const detail = byId.get(plan_detail_id);
    const { diary, nutrients, serving = '1 phần' } = diaryFromPlanDetail(detail);
    const slot = { user_id: userId, consumed_date: day, meal_type: detail.meal_type };
    const plan_key = [userId, dateKey(day), detail.meal_type].join(':');
    // Reuse matching entries from the old manual "record plan" flow without changing their nutrition.
    const old = await tx.foodDiary.findFirst({
      where: { ...slot, plan_key: null, ...(diary.recipe_id
        ? { recipe_id: diary.recipe_id } : { custom_food_name: diary.custom_food_name }) },
      orderBy: { diary_id: 'asc' },
    });
    if (old) {
      await tx.foodDiary.update({ where: { diary_id: old.diary_id }, data: {
        plan_key, custom_food_name: old.custom_food_name || diary.custom_food_name,
      } });
    } else {
      await tx.foodDiary.create({ data: {
        ...slot, ...diary, plan_key, nutrients: { create: { serving, ...nutrients } },
      } });
    }
  }
  return due.length;
}

export function syncDiary(userId) {
  return prisma.$transaction(async tx => {
    await lockMenu(tx, userId);
    return snapshotDue(tx, userId, todayVN());
  }, { timeout: 60000 });
}

export async function recordPlanToDiary(userId, { date }) {
  requireToday(date);
  await syncDiary(userId);
  return { saved: true };
}

export async function syncDueMembers() {
  const members = await prisma.$queryRaw`
    SELECT DISTINCT p.user_id FROM meal_plans p JOIN meal_plan_details d USING (plan_id)
    WHERE p.start_date + d.day_of_week - 1 <= ${todayVN()}::date
      AND (d.recipe_id IS NOT NULL OR d.custom_food_name IS NOT NULL)
      AND NOT EXISTS (SELECT 1 FROM food_diaries f WHERE f.plan_key =
        concat(p.user_id, ':', to_char(p.start_date + d.day_of_week - 1, 'YYYY-MM-DD'), ':', d.meal_type))`;
  for (const { user_id } of members) {
    try { await syncDiary(user_id); }
    catch (error) { console.error('Journal sync failed', user_id, error.message); }
  }
}

export async function applyAiMealPlan(userId, { generationId, date }) {
  const generation = await prisma.aiGeneration.findFirst({
    where: { id: generationId, userId, type: 'MEAL_PLAN', status: 'COMPLETED' },
  });
  const payload = generation?.responsePayload;
  if (!Array.isArray(payload?.weeklyPlan) || !payload.weeklyPlan.length) {
    throw new AppError('Không tìm thấy thực đơn AI để áp dụng.', 404);
  }
  return prisma.$transaction(async (tx) => {
    await lockMenu(tx, userId);
    const today = todayVN();
    const includeToday = !(await hasMenu(tx, userId, today));
    const plan = await findOrCreateWeekPlan(tx, userId, date, {
      title: String(payload.title || 'Thực đơn AI').slice(0, 255),
      target_calories: payload.profileSummary?.targetDailyCalories ?? null,
    });
    const rows = payload.weeklyPlan.flatMap((day, index) => {
      const dayNumber = Number(day?.dayNumber);
      const dayOfWeek = Number.isInteger(dayNumber) && dayNumber >= 1 && dayNumber <= 7 ? dayNumber : (index % 7) + 1;
      const key = dateKey(new Date(plan.start_date.getTime() + (dayOfWeek - 1) * 86400000));
      if (key < today || (key === today && !includeToday)) return [];
      return Object.entries(AI_MEAL_FIELDS)
        .filter(([field]) => typeof day?.[field]?.name === 'string' && day[field].name.trim())
        .map(([field, mealType]) => ({
          plan_id: plan.plan_id,
          day_of_week: dayOfWeek,
          meal_type: mealType,
          recipe_id: Number.isInteger(day[field].recipeId) ? day[field].recipeId : null,
          custom_food_name: day[field].name.slice(0, 255),
          calories: day[field].estimatedCalories ?? 0,
          protein: day[field].proteinG ?? 0,
          carbs: day[field].carbsG ?? 0,
          fat: day[field].fatG ?? 0,
        }));
    });
    if (!rows.length) throw new AppError('Tuần này không còn bữa có thể cập nhật. Hãy chọn tuần sau.', 409);
    const dates = new Set(rows.map(row => dateKey(new Date(plan.start_date.getTime() + (row.day_of_week - 1) * 86400000))));
    await clearSlots(tx, userId, [...dates]);
    await tx.mealPlanDetail.createMany({ data: rows });
    await snapshotDue(tx, userId, today);
    return { planId: plan.plan_id, weekStart: dateKey(plan.start_date), appliedMeals: rows.length };
  }, { timeout: 60000 });
}

/** A member proposes a new vegan restaurant / ingredient shop (REQ-USR-05). */
export async function suggestRestaurant(data) {
  if (!data.isIngredientShop) {
    const diet = await prisma.dietType.findUnique({ where: { diet_type_id: data.diet_type_id } });
    if (!diet) throw new AppError('Chế độ ăn không hợp lệ.', 400);
  }
  const place = await prisma.restaurant.create({
    data: {
      name: data.name,
      address: data.address,
      image_url: data.image_url ?? null,
      diet_type_id: data.diet_type_id,
      isIngredientShop: data.isIngredientShop ?? false,
      latitude: data.latitude,
      longitude: data.longitude,
      phone: data.phone ?? null,
      source: 'proposal',
      status: 'APPROVED',
      rating: null,
      details: {
        create: {
          city: data.city,
          hours: data.hours ?? null,
          price_range: data.price_range ?? null,
          separate_kitchen: data.separate_kitchen ?? null,
        },
      },
    },
    include: { details: true, diet_type: true },
  });
  return mapRestaurant(place);
}
