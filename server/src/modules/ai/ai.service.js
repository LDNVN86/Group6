import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
import { GUEST_DAILY_CHAT_LIMIT, getVietnamQuotaDate, nextQuotaReset } from '../../middleware/guestQuota.middleware.js';
import { calculateBmi } from '../nutrition/nutrition.service.js';
import { matchesAnyTerm, normalizeText } from './ai.mealPlanner.js';
import {
  ERROR_STATUSES,
  isAdminAuditAction,
  queryAiMetrics,
  resolveFeatureFilter,
} from './ai.metrics.js';

// REQ-NFR-03: every AI answer carries this notice.
export const MEDICAL_DISCLAIMER =
  'Lưu ý: thông tin dinh dưỡng chỉ mang tính tham khảo, không thay thế tư vấn của bác sĩ hoặc chuyên gia dinh dưỡng.';
const DEFAULT_MODEL = env.GEMINI_MODEL;
const FALLBACK_MODEL = 'fallback-nutrition-v1';
const DIET_LABEL = {
  vegan: 'thuần chay (vegan)',
  lacto: 'chay có sữa (lacto)',
  ovo: 'chay có trứng (ovo)',
  lacto_ovo: 'chay có trứng và sữa (lacto-ovo)',
  buddhist: 'chay Phật giáo (kiêng ngũ vị tân)',
};

/** Best-effort audit trail for the admin AI monitor (REQ-ADM-04); never breaks the user request. */
export async function logAiUsage(
  {
    modelName,
    action,
    status = 'SUCCESS',
    kind,
    latencyMs = null,
    accuracyScore = null,
    errorFeedback = null,
  },
  db = prisma,
) {
  try {
    const resolvedKind = kind ?? (isAdminAuditAction(action, modelName) ? 'ADMIN' : 'AI');
    await db.aiLog.create({
      data: {
        modelName,
        action,
        status,
        kind: resolvedKind,
        latencyMs: latencyMs == null ? null : Math.max(0, Math.round(latencyMs)),
        accuracyScore: accuracyScore == null ? null : accuracyScore,
        errorFeedback,
      },
    });
  } catch {
    /* logging must not fail the request */
  }
}

export async function callGeminiIfConfigured(
  systemPrompt,
  history,
  userMessage,
  { fetchImpl = fetch, apiKey = env.GEMINI_API_KEY, timeoutMs = 20000 } = {},
) {
  const startedAt = Date.now();
  if (!apiKey) {
    return {
      text: null,
      usedFallback: true,
      providerError: 'GEMINI_API_KEY is not configured',
      latencyMs: Date.now() - startedAt,
    };
  }
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent`;
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(timeoutMs),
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
    const latencyMs = Date.now() - startedAt;
    if (!response.ok) {
      return {
        text: null,
        usedFallback: true,
        providerError: `Gemini HTTP ${response.status}`,
        latencyMs,
      };
    }
    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    if (!text) {
      return {
        text: null,
        usedFallback: true,
        providerError: 'Gemini returned an empty response',
        latencyMs,
      };
    }
    return { text, usedFallback: false, providerError: null, latencyMs };
  } catch (err) {
    const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return {
      text: null,
      usedFallback: true,
      providerError: isTimeout ? 'Gemini request timed out' : (err?.message || 'Gemini provider error'),
      latencyMs: Date.now() - startedAt,
    };
  }
}

/** Rule-based answer from our own data when no LLM is configured or the provider fails. */
function fallbackReply({ message, bmiContext, alternatives, allergyNames }) {
  const lower = normalizeText(message);
  let reply;
  if (allergyNames.length) {
    return [bmiContext, 'Hồ sơ của bạn ghi nhận dị ứng với ' + allergyNames.join(', ') +
      '. Trợ lý chưa xác minh được thành phần phù hợp cho câu hỏi này.'].filter(Boolean).join(' ');
  }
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
  return reply;
}

export async function chatWithNutritionAi(input, userId, deps = {}) {
  const db = deps.db ?? prisma;
  const recordLog = deps.logAiUsage ?? ((payload) => logAiUsage(payload, db));
  const startedAt = Date.now();
  try {
    let allergyNames = [];
    let bmiContext = '';
    if (userId) {
      const [profile, allergies] = await Promise.all([
        db.healthProfile.findUnique({ where: { user_id: userId } }),
        db.userAllergy.findMany({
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
      await db.ingredientAlternative.findMany({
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

    const providerResult = await callGeminiIfConfigured(systemPrompt, input.history ?? [], input.message, deps);
    if (providerResult.text && matchesAnyTerm(providerResult.text, allergyTerms)) {
      providerResult.text = null;
      providerResult.usedFallback = true;
      providerResult.providerError = 'Response mentioned a declared allergen';
    }
    const reply =
      providerResult.text || fallbackReply({ message: input.message, bmiContext, alternatives, allergyNames });
    const modelName = providerResult.usedFallback ? FALLBACK_MODEL : DEFAULT_MODEL;
    const status = providerResult.usedFallback ? 'WARNING' : 'SUCCESS';
    const responsePayload = {
      reply,
      disclaimer: MEDICAL_DISCLAIMER,
      respectedAllergies: allergyNames,
      suggestedAlternatives: alternatives,
    };

    // Members keep their AI history; guests are anonymous.
    if (userId) {
      await db.aiGeneration.create({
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
    await recordLog({
      modelName,
      action: 'CHAT',
      status,
      kind: 'AI',
      latencyMs: providerResult.latencyMs,
      errorFeedback: providerResult.providerError,
    });
    return responsePayload;
  } catch (err) {
    await recordLog({
      modelName: DEFAULT_MODEL,
      action: 'CHAT',
      status: 'ERROR',
      kind: 'AI',
      latencyMs: Date.now() - startedAt,
      errorFeedback: err?.message || 'Unexpected AI chat error',
    });
    throw err;
  }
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

function logWhere({ dateFrom, dateTo, status, feature, modelName, search }) {
  const createdAt = {};
  // Day boundaries in Vietnam time (+07:00)
  if (dateFrom) createdAt.gte = new Date(`${dateFrom}T00:00:00+07:00`);
  if (dateTo) createdAt.lte = new Date(`${dateTo}T23:59:59.999+07:00`);
  const featureSpec = resolveFeatureFilter(feature);
  const actionFilter = featureSpec
    ? featureSpec.mode === 'in'
      ? { in: featureSpec.actions }
      : featureSpec.mode === 'notIn'
        ? { notIn: featureSpec.actions }
        : { contains: feature, mode: 'insensitive' }
    : undefined;
  return {
    ...(dateFrom || dateTo ? { createdAt } : {}),
    ...(modelName ? { modelName: { contains: modelName, mode: 'insensitive' } } : {}),
    ...(status ? { status: ERROR_STATUSES.includes(status) ? { in: ERROR_STATUSES } : status } : {}),
    ...(actionFilter ? { action: actionFilter } : {}),
    ...(search
      ? {
          OR: [
            { modelName: { contains: search, mode: 'insensitive' } },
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

export async function getAiLogStats(query = {}) {
  const { summary, byModel, byDay, byFeature } = await queryAiMetrics(
    {
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      feature: query.feature,
      modelName: query.modelName,
    },
    { includeBreakdowns: true },
  );
  return {
    total: summary.totalRequests,
    success: summary.successCount,
    warning: summary.warningCount,
    error: summary.errorCount,
    resolvedByAdmin: summary.resolvedByAdminCount,
    successRate: summary.successRate,
    errorRate: summary.errorRate,
    avgLatencyMs: summary.avgLatencyMs,
    p95LatencyMs: summary.p95LatencyMs,
    avgAccuracy: summary.avgAccuracy,
    byDay,
    byFeature,
    byModel: byModel.map((entry) => ({
      modelName: entry.modelName,
      total: entry.totalRequests,
      success: entry.successCount,
      warning: entry.warningCount,
      error: entry.errorCount,
      successRate: entry.successRate,
      avgLatencyMs: entry.avgLatencyMs,
      p95LatencyMs: entry.p95LatencyMs,
      avgAccuracy: entry.avgAccuracy,
    })),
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
    kind: 'ADMIN',
    errorFeedback: `${adminName} đặt lại hạn mức của ${guestId} (đã dùng ${record?.usedCount ?? 0} lượt).`,
  });
  return { ...guestQuotaView(guestId, 0), usedBefore: record?.usedCount ?? 0 };
}
