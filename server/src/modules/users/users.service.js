import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
import { ROLES } from '../../middleware/rbac.middleware.js';
import { calculateBmi } from '../nutrition/nutrition.service.js';

export async function getMyFullProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { user_id: userId },
    select: {
      user_id: true,
      email: true,
      full_name: true,
      role: true,
      status: true,
      created_at: true,
      health_profile: { include: { diet_type: true } },
      preferences: true,
      allergies: { include: { ingredient: true } },
    },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  const bmiSummary =
    user.health_profile?.height && user.health_profile?.weight
      ? calculateBmi(user.health_profile.height, user.health_profile.weight)
      : null;

  return {
    userId: user.user_id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
    roleName: user.role === ROLES.ADMIN ? 'ADMIN' : 'MEMBER',
    status: user.status,
    createdAt: user.created_at,
    healthProfile: user.health_profile,
    bmiSummary,
    preferences: user.preferences,
    allergies: user.allergies.map((a) => a.ingredient),
  };
}

export async function updateMyHealthProfile(userId, input) {
  const { bmi, category } = calculateBmi(input.height, input.weight);
  const healthGoal = input.health_goal ?? input.healthGoal;
  const dietTypeId = input.diet_type_id !== undefined ? input.diet_type_id : input.dietTypeId;

  const profile = await prisma.healthProfile.upsert({
    where: { user_id: userId },
    create: {
      user_id: userId,
      height: input.height,
      weight: input.weight,
      dob: input.dob ? new Date(input.dob) : null,
      gender: input.gender ?? null,
      health_goal: healthGoal ?? null,
      diet_type_id: dietTypeId ?? null,
    },
    update: {
      height: input.height,
      weight: input.weight,
      ...(input.dob !== undefined ? { dob: new Date(input.dob) } : {}),
      ...(input.gender !== undefined ? { gender: input.gender } : {}),
      ...(healthGoal !== undefined ? { health_goal: healthGoal } : {}),
      ...(dietTypeId !== undefined ? { diet_type_id: dietTypeId } : {}),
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

  return { profile, bmi, bmiCategory: category, historyEntry };
}

export async function updateMyPreferences(userId, input) {
  return prisma.profilePreference.upsert({
    where: { user_id: userId },
    create: {
      user_id: userId,
      calorie_goal: input.calorie_goal ?? null,
      goal: input.goal ?? null,
      protein_goal: input.protein_goal ?? 70,
      carbs_goal: input.carbs_goal ?? 230,
      fat_goal: input.fat_goal ?? 45,
      fiber_goal: input.fiber_goal ?? 30,
    },
    update: {
      ...(input.calorie_goal !== undefined ? { calorie_goal: input.calorie_goal } : {}),
      ...(input.goal !== undefined ? { goal: input.goal } : {}),
      ...(input.protein_goal !== undefined ? { protein_goal: input.protein_goal } : {}),
      ...(input.carbs_goal !== undefined ? { carbs_goal: input.carbs_goal } : {}),
      ...(input.fat_goal !== undefined ? { fat_goal: input.fat_goal } : {}),
      ...(input.fiber_goal !== undefined ? { fiber_goal: input.fiber_goal } : {}),
    },
  });
}

export async function replaceMyAllergies(userId, ingredientIds) {
  await prisma.$transaction([
    prisma.userAllergy.deleteMany({ where: { user_id: userId } }),
    ...(ingredientIds.length > 0
      ? [
          prisma.userAllergy.createMany({
            data: ingredientIds.map((ingredientId) => ({
              user_id: userId,
              ingredient_id: ingredientId,
            })),
            skipDuplicates: true,
          }),
        ]
      : []),
  ]);

  const allergies = await prisma.userAllergy.findMany({
    where: { user_id: userId },
    include: { ingredient: true },
  });

  return allergies.map((a) => a.ingredient);
}
