import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
import { GUEST_DAILY_CHAT_LIMIT, getVietnamQuotaDate, nextQuotaReset } from '../../middleware/guestQuota.middleware.js';
import { calculateBmi } from '../nutrition/nutrition.service.js';
import { matchesAnyTerm, normalizeText } from './ai.mealPlanner.js';

// REQ-NFR-03: every AI answer carries this notice.
export const MEDICAL_DISCLAIMER =
  'Lưu ý: thông tin dinh dưỡng chỉ mang tính tham khảo, không thay thế tư vấn của bác sĩ hoặc chuyên gia dinh dưỡng.';
const DEFAULT_MODEL = 'gemini-2.0-flash';
const FALLBACK_MODEL = 'fallback-nutrition-v1';
const DIET_LABEL = {
  vegan: 'thuần chay (vegan)',
  lacto: 'chay có sữa (lacto)',
  ovo: 'chay có trứng (ovo)',
  lacto_ovo: 'chay có trứng và sữa (lacto-ovo)',
  buddhist: 'chay Phật giáo (kiêng ngũ vị tân)',
};
const FEATURE_ACTIONS = { chatbot: ['CHAT', 'NUTRITION_CHAT'], mealPlanner: ['MEAL_PLAN', 'MEAL_PLAN_GENERATION'] };
// Older log rows use FAILED where newer ones use ERROR; both count as errors.
const ERROR_STATUSES = ['ERROR', 'FAILED'];

/** Best-effort audit trail for the admin AI monitor (REQ-ADM-04); never breaks the user request. */
export async function logAiUsage({ modelName, action, status = 'SUCCESS', errorFeedback = null }) {
  try {
    await prisma.aiLog.create({ data: { modelName, action, status, errorFeedback } });
  } catch {
    /* logging must not fail the request */
  }
}

async function callGeminiIfConfigured(systemPrompt, history, userMessage) {
  if (!env.GEMINI_API_KEY) return null;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [
          ...history.map((turn) => ({
            role: turn.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: turn.content }],
          })),
          { role: 'user', parts: [{ text: userMessage }] },
        ],
      }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch {
    return null;
  }
}

/** Rule-based answer from our own data when no LLM is configured or the provider fails. */
function fallbackReply({ message, bmiContext, alternatives, allergyNames }) {
  const lower = normalizeText(message);
  let reply;
  if (lower.includes('bmi')) {
    reply = bmiContext
      ? `Theo hồ sơ của bạn: ${bmiContext} Một chế độ ăn chay cân bằng với đủ đạm (đậu hũ, đậu lăng, đậu gà), ngũ cốc nguyên cám và rau lá xanh sẽ giúp bạn giữ BMI ở mức khỏe mạnh.`
      : 'BMI = cân nặng (kg) / chiều cao (m)². Với người châu Á, mức bình thường là 18,5 - 22,9. Hãy lưu chiều cao và cân nặng trong hồ sơ sức khỏe để nhận tư vấn sát với bạn hơn.';
  } else if (alternatives.length > 0) {
    const [first] = alternatives;
    reply = `Để thay thế ${first.original} (${first.role}): ${first.description}`;
  } else if (/dam|protein/.test(lower)) {
    reply = 'Nguồn đạm thực vật tốt gồm đậu hũ, tempeh, đậu lăng, đậu gà, đậu nành Nhật, các loại hạt và nấm. Kết hợp đậu với ngũ cốc trong ngày để đủ axit amin thiết yếu.';
  } else {
    reply = 'Một bữa chay cân bằng nên có đạm thực vật (đậu hũ, tempeh, các loại đậu), rau củ nhiều màu, chất béo tốt (hạt, bơ, dầu ô liu) và tinh bột nguyên cám. Nếu ăn thuần chay, bạn nên bổ sung vitamin B12.';
  }
  if (allergyNames.length > 0) reply += ` (Gợi ý đã loại các nguyên liệu bạn dị ứng: ${allergyNames.join(', ')}.)`;
  return reply;
}

export async function chatWithNutritionAi(input, userId) {
  let allergyNames = [];
  let bmiContext = '';
  if (userId) {
    const [profile, allergies] = await Promise.all([
      prisma.healthProfile.findUnique({ where: { user_id: userId } }),
      prisma.userAllergy.findMany({
        where: { user_id: userId },
        include: { ingredient: { select: { name: true } } },
      }),
    ]);
    allergyNames = allergies.map((a) => a.ingredient.name);
    if (profile?.height && profile?.weight) {
      const { bmi } = calculateBmi(profile.height, profile.weight);
      bmiContext = `BMI ${bmi}, cao ${profile.height} cm, nặng ${profile.weight} kg, mục tiêu: ${profile.health_goal ?? 'giữ sức khỏe'}.`;
    }
  }
  const allergyTerms = allergyNames.map(normalizeText);
  // Ingredient substitution hints from our own data, never suggesting a declared allergen.
  const keyword = input.message.slice(0, 40);
  const alternatives = (
    await prisma.ingredientAlternative.findMany({
      where: {
        OR: [
          { original: { contains: keyword, mode: 'insensitive' } },
          { keywords: { contains: keyword, mode: 'insensitive' } },
        ],
      },
      take: 3,
    })
  ).filter((item) => !matchesAnyTerm(item.description, allergyTerms));

  const systemPrompt = [
    'Bạn là Trợ Lý ChayXanh, trợ lý dinh dưỡng cho người ăn chay và thuần chay. Luôn trả lời bằng tiếng Việt, ngắn gọn, thực tế, thân thiện.',
    'Chỉ tư vấn dinh dưỡng và nấu ăn chay; không chẩn đoán hay kê đơn điều trị bệnh, hãy khuyên người dùng gặp bác sĩ khi có vấn đề sức khỏe.',
    input.dietaryType ? `Chế độ ăn của người dùng: ${DIET_LABEL[input.dietaryType] ?? input.dietaryType}.` : '',
    bmiContext ? `Hồ sơ người dùng: ${bmiContext}` : '',
    allergyNames.length > 0
      ? `QUAN TRỌNG: người dùng dị ứng với: ${allergyNames.join(', ')}. Tuyệt đối không gợi ý các nguyên liệu này.`
      : '',
    input.menuContext ? `Thực đơn người dùng đang hỏi:\n${input.menuContext}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const llmReply = await callGeminiIfConfigured(systemPrompt, input.history ?? [], input.message);
  const reply = llmReply || fallbackReply({ message: input.message, bmiContext, alternatives, allergyNames });
  const modelName = llmReply ? DEFAULT_MODEL : FALLBACK_MODEL;
  const responsePayload = {
    reply,
    disclaimer: MEDICAL_DISCLAIMER,
    respectedAllergies: allergyNames,
    suggestedAlternatives: alternatives,
  };

  // Members keep their AI history; guests are anonymous.
  if (userId) {
    await prisma.aiGeneration.create({
      data: {
        userId,
        type: 'CHAT',
        status: 'COMPLETED',
        modelName,
        requestPayload: { message: input.message },
        promptMessages: [
          { role: 'system', content: systemPrompt },
          ...(input.history ?? []),
          { role: 'user', content: input.message },
        ],
        responsePayload,
        completedAt: new Date(),
      },
    });
  }
  await logAiUsage({ modelName, action: 'CHAT' });
  return responsePayload;
}

export async function getChatHistory(userId) {
  return prisma.aiGeneration.findMany({
    where: { userId, type: 'CHAT' },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: { id: true, modelName: true, requestPayload: true, responsePayload: true, status: true, createdAt: true },
  });
}

/** The member's own AI history (chat answers, generated menus), newest first. */
export async function listGenerations(userId, { page, limit, type }) {
  const where = { userId, ...(type ? { type } : {}) };
  const [rows, total] = await Promise.all([
    prisma.aiGeneration.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: { id: true, type: true, status: true, requestPayload: true, responsePayload: true, errorMessage: true, createdAt: true },
    }),
    prisma.aiGeneration.count({ where }),
  ]);
  // The list only needs a title; the full answer is loaded by getGeneration.
  const items = rows.map(({ requestPayload, responsePayload, ...row }) => ({
    ...row,
    requestPayload: { message: requestPayload?.message },
    responsePayload: { title: responsePayload?.title },
  }));
  return { items, meta: { page, limit, total } };
}

export async function getGeneration(userId, id) {
  const generation = await prisma.aiGeneration.findFirst({
    where: { id, userId },
    select: {
      id: true, type: true, status: true, modelName: true, requestPayload: true, responsePayload: true,
      errorCode: true, errorMessage: true, createdAt: true, completedAt: true,
    },
  });
  if (!generation) throw new AppError('Không tìm thấy lịch sử AI.', 404);
  return generation;
}

function guestQuotaView(guestId, used) {
  return {
    guestId,
    limit: GUEST_DAILY_CHAT_LIMIT,
    dailyLimit: GUEST_DAILY_CHAT_LIMIT,
    used,
    remaining: Math.max(0, GUEST_DAILY_CHAT_LIMIT - used),
    resetAt: nextQuotaReset(),
    resetsAt: nextQuotaReset(),
  };
}

export async function getQuotaStatus(userId, guestId) {
  if (userId) return { unlimited: true, role: 'MEMBER' };
  const record = await prisma.guestQuota.findUnique({
    where: { guestId_quotaDate: { guestId, quotaDate: getVietnamQuotaDate() } },
  });
  return { unlimited: false, role: 'GUEST', ...guestQuotaView(guestId, record?.usedCount ?? 0) };
}

// ----- Admin (REQ-ADM-04) -----

function logWhere({ dateFrom, dateTo, status, feature, search }) {
  const known = Object.values(FEATURE_ACTIONS).flat();
  const createdAt = {};
  // Day boundaries in Vietnam time (+07:00)
  if (dateFrom) createdAt.gte = new Date(`${dateFrom}T00:00:00+07:00`);
  if (dateTo) createdAt.lte = new Date(`${dateTo}T23:59:59.999+07:00`);
  return {
    ...(dateFrom || dateTo ? { createdAt } : {}),
    ...(status ? { status: ERROR_STATUSES.includes(status) ? { in: ERROR_STATUSES } : status } : {}),
    ...(feature ? { action: feature === 'other' ? { notIn: known } : { in: FEATURE_ACTIONS[feature] } } : {}),
    ...(search
      ? {
          OR: [
            { action: { contains: search, mode: 'insensitive' } },
            { errorFeedback: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
}

export async function listAiLogs(query) {
  const where = logWhere(query);
  const [items, total] = await Promise.all([
    prisma.aiLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { logId: 'desc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.aiLog.count({ where }),
  ]);
  return { items, page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) };
}

const featureOf = (action) =>
  Object.keys(FEATURE_ACTIONS).find((feature) => FEATURE_ACTIONS[feature].includes(action)) ?? 'other';

export async function getAiLogStats(query) {
  const logs = await prisma.aiLog.findMany({
    where: logWhere({ dateFrom: query.dateFrom, dateTo: query.dateTo }),
    select: { modelName: true, action: true, status: true, createdAt: true },
  });
  const tally = () => ({ total: 0, success: 0, error: 0 });
  const rate = (entry) => (entry.total ? Number(((entry.success / entry.total) * 100).toFixed(1)) : null);
  const overall = tally();
  const groups = { byDay: new Map(), byFeature: new Map(), byModel: new Map() };
  for (const log of logs) {
    const keys = {
      // Calendar day in Vietnam time
      byDay: log.createdAt ? new Date(log.createdAt.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10) : 'unknown',
      byFeature: featureOf(log.action),
      byModel: log.modelName,
    };
    const entries = [overall, ...Object.entries(keys).map(([group, key]) => {
      if (!groups[group].has(key)) groups[group].set(key, tally());
      return groups[group].get(key);
    })];
    for (const entry of entries) {
      entry.total += 1;
      if (log.status === 'SUCCESS') entry.success += 1;
      if (ERROR_STATUSES.includes(log.status)) entry.error += 1;
    }
  }
  const list = (group, field) =>
    [...groups[group]].map(([key, entry]) => ({ [field]: key, ...entry, successRate: rate(entry) }));
  return {
    ...overall,
    successRate: rate(overall),
    byDay: list('byDay', 'date').sort((a, b) => a.date.localeCompare(b.date)),
    byFeature: list('byFeature', 'feature'),
    byModel: list('byModel', 'modelName'),
  };
}

export async function getGuestQuota(guestId) {
  const record = await prisma.guestQuota.findUnique({
    where: { guestId_quotaDate: { guestId, quotaDate: getVietnamQuotaDate() } },
  });
  return guestQuotaView(guestId, record?.usedCount ?? 0);
}

export async function resetGuestQuota(guestId, adminName) {
  const quotaDate = getVietnamQuotaDate();
  const record = await prisma.guestQuota.findUnique({ where: { guestId_quotaDate: { guestId, quotaDate } } });
  if (record) await prisma.guestQuota.delete({ where: { guestId_quotaDate: { guestId, quotaDate } } });
  await logAiUsage({
    modelName: 'admin',
    action: 'ADMIN_RESET_GUEST_QUOTA',
    status: 'RESOLVED_BY_ADMIN',
    errorFeedback: `${adminName} đặt lại hạn mức của ${guestId} (đã dùng ${record?.usedCount ?? 0} lượt).`,
  });
  return { ...guestQuotaView(guestId, 0), usedBefore: record?.usedCount ?? 0 };
}
