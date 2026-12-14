import { Prisma } from '@prisma/client';
import { prisma as defaultPrisma } from '../../config/prisma.js';

export const FEATURE_ACTIONS = {
  chatbot: ['CHAT', 'NUTRITION_CHAT', 'CHAT_NUTRITION'],
  mealPlanner: ['MEAL_PLAN', 'MEAL_PLAN_GENERATION', 'MEAL_PLANNER_GENERATE'],
  moderation: ['CONTENT_MODERATION', 'MODERATE', 'MODERATE_POST', 'MODERATE_COMMENT', 'SPAM_DETECTION'],
  recommendation: ['RECOMMEND', 'RECOMMENDATION', 'RECOMMEND_RECIPE', 'RECOMMEND_SHOP'],
  vision: ['FOOD_SCAN', 'FOOD_IMAGE_SCAN', 'INGREDIENT_RECOGNITION'],
  videoSummary: ['VIDEO_SUMMARY', 'VIDEO_RECIPE_SUMMARY'],
};

const FEATURE_ALIASES = {
  chatbot: 'chatbot',
  chat: 'chatbot',
  mealplanner: 'mealPlanner',
  meal_plan: 'mealPlanner',
  moderation: 'moderation',
  moderate: 'moderation',
  recommendation: 'recommendation',
  recommend: 'recommendation',
  vision: 'vision',
  food_scan: 'vision',
  videosummary: 'videoSummary',
  video_summary: 'videoSummary',
  other: 'other',
};

// Older log rows use FAILED where newer ones use ERROR; both count as errors.
export const ERROR_STATUSES = ['ERROR', 'FAILED'];
export const EXECUTION_STATUSES = ['SUCCESS', 'WARNING', 'ERROR', 'FAILED'];
export const KNOWN_AI_ACTIONS = Object.values(FEATURE_ACTIONS).flat();

export function isAdminAuditAction(action = '', modelName = '') {
  const normalizedAction = String(action || '').toUpperCase();
  const normalizedModel = String(modelName || '').toLowerCase();
  return (
    normalizedAction.startsWith('ADMIN_') ||
    normalizedAction === 'MODERATION_MANUAL_OVERRIDE' ||
    normalizedModel === 'admin'
  );
}

export function isAdminAuditLog(log) {
  if (!log) return true;
  if (String(log.kind || '').toUpperCase() === 'ADMIN') return true;
  return isAdminAuditAction(log.action, log.modelName ?? log.model_name);
}

export function normalizeExecutionStatus(status) {
  const upper = String(status || '').toUpperCase();
  if (upper === 'SUCCESS') return 'SUCCESS';
  if (upper === 'WARNING') return 'WARNING';
  if (ERROR_STATUSES.includes(upper)) return 'ERROR';
  if (upper === 'RESOLVED_BY_ADMIN') return 'RESOLVED_BY_ADMIN';
  return 'OTHER';
}

export function featureOfAction(action) {
  const upper = String(action || '').toUpperCase();
  for (const [feature, actions] of Object.entries(FEATURE_ACTIONS)) {
    if (actions.includes(upper)) return feature;
  }
  return 'other';
}

export function resolveFeatureFilter(feature) {
  if (!feature) return null;
  const trimmed = String(feature).trim();
  if (!trimmed) return null;
  const canonical = FEATURE_ALIASES[trimmed.toLowerCase()];
  if (canonical === 'other') {
    return { mode: 'notIn', actions: KNOWN_AI_ACTIONS };
  }
  if (canonical && FEATURE_ACTIONS[canonical]) {
    return { mode: 'in', actions: FEATURE_ACTIONS[canonical] };
  }
  return { mode: 'ilike', pattern: `%${trimmed}%` };
}

const toRate = (count, total) => (total > 0 ? Number(((count / total) * 100).toFixed(2)) : null);
const toNullableInt = (value) => (value === null || value === undefined ? null : Math.round(Number(value)));
const toNullableFloat = (value) => (value === null || value === undefined ? null : Number(Number(value).toFixed(2)));

function assertTotalsConsistent(label, { totalRequests, successCount, warningCount, errorCount }) {
  if (successCount + warningCount + errorCount !== totalRequests) {
    throw new Error(
      `AI metrics invariant violated (${label}): success(${successCount}) + warning(${warningCount}) + error(${errorCount}) !== total(${totalRequests})`,
    );
  }
}

export function formatSummaryRow(row) {
  const totalRequests = Number(row?.total ?? 0);
  const successCount = Number(row?.success ?? 0);
  const warningCount = Number(row?.warning ?? 0);
  const errorCount = Number(row?.error ?? 0);
  const resolvedByAdminCount = Number(row?.resolved_by_admin ?? 0);

  assertTotalsConsistent('summary', { totalRequests, successCount, warningCount, errorCount });

  return {
    totalRequests,
    successCount,
    warningCount,
    errorCount,
    resolvedByAdminCount,
    successRate: toRate(successCount, totalRequests),
    warningRate: toRate(warningCount, totalRequests),
    errorRate: toRate(errorCount, totalRequests),
    avgLatencyMs: toNullableInt(row?.avg_latency_ms),
    p95LatencyMs: toNullableInt(row?.p95_latency_ms),
    avgAccuracy: toNullableFloat(row?.avg_accuracy),
    accuracySampleCount: Number(row?.accuracy_sample_count ?? 0),
  };
}

export function formatModelRow(row) {
  const totalRequests = Number(row.total ?? 0);
  const successCount = Number(row.success ?? 0);
  const warningCount = Number(row.warning ?? 0);
  const errorCount = Number(row.error ?? 0);

  assertTotalsConsistent(`model:${row.model_name}`, { totalRequests, successCount, warningCount, errorCount });

  return {
    modelName: row.model_name,
    totalRequests,
    successCount,
    warningCount,
    errorCount,
    successRate: toRate(successCount, totalRequests),
    warningRate: toRate(warningCount, totalRequests),
    errorRate: toRate(errorCount, totalRequests),
    avgLatencyMs: toNullableInt(row.avg_latency_ms),
    p95LatencyMs: toNullableInt(row.p95_latency_ms),
    avgAccuracy: toNullableFloat(row.avg_accuracy),
    accuracySampleCount: Number(row.accuracy_sample_count ?? 0),
  };
}

export function buildAiExecutionWhereSql(filters = {}) {
  const conditions = [
    Prisma.sql`kind = 'AI'`,
    Prisma.sql`action NOT LIKE 'ADMIN_%'`,
    Prisma.sql`action <> 'MODERATION_MANUAL_OVERRIDE'`,
    Prisma.sql`LOWER(model_name) <> 'admin'`,
  ];

  if (filters.dateFrom) {
    conditions.push(Prisma.sql`created_at >= ${new Date(`${filters.dateFrom}T00:00:00+07:00`)}`);
  }
  if (filters.dateTo) {
    conditions.push(Prisma.sql`created_at <= ${new Date(`${filters.dateTo}T23:59:59.999+07:00`)}`);
  }
  if (filters.modelName) {
    conditions.push(Prisma.sql`model_name ILIKE ${`%${filters.modelName.trim()}%`}`);
  }
  const featureSpec = resolveFeatureFilter(filters.feature ?? filters.action);
  if (featureSpec) {
    if (featureSpec.mode === 'in') {
      conditions.push(Prisma.sql`action IN (${Prisma.join(featureSpec.actions)})`);
    } else if (featureSpec.mode === 'notIn') {
      conditions.push(Prisma.sql`action NOT IN (${Prisma.join(featureSpec.actions)})`);
    } else {
      conditions.push(Prisma.sql`action ILIKE ${featureSpec.pattern}`);
    }
  }

  return Prisma.join(conditions, ' AND ');
}

/**
 * Single SQL-backed aggregation shared by /admin/ai-monitor/metrics, /ai-logs/stats,
 * /admin/ai-models, and /admin/dashboard.
 */
export async function queryAiMetrics(filters = {}, { includeBreakdowns = false, db = defaultPrisma } = {}) {
  const whereSql = buildAiExecutionWhereSql(filters);

  const summaryPromise = db.$queryRaw`
    SELECT
      COUNT(*) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED'))::int AS total,
      COUNT(*) FILTER (WHERE status = 'SUCCESS')::int AS success,
      COUNT(*) FILTER (WHERE status = 'WARNING')::int AS warning,
      COUNT(*) FILTER (WHERE status IN ('ERROR', 'FAILED'))::int AS error,
      COUNT(*) FILTER (WHERE status = 'RESOLVED_BY_ADMIN')::int AS resolved_by_admin,
      ROUND((AVG(latency_ms) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED') AND latency_ms IS NOT NULL))::numeric)::int AS avg_latency_ms,
      ROUND((percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED') AND latency_ms IS NOT NULL))::numeric)::int AS p95_latency_ms,
      ROUND(((AVG(accuracy_score) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED') AND accuracy_score IS NOT NULL)) * 100)::numeric, 2)::float8 AS avg_accuracy,
      COUNT(accuracy_score) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED') AND accuracy_score IS NOT NULL)::int AS accuracy_sample_count
    FROM ai_logs
    WHERE ${whereSql}
  `;

  const byModelPromise = db.$queryRaw`
    SELECT
      model_name,
      COUNT(*) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED'))::int AS total,
      COUNT(*) FILTER (WHERE status = 'SUCCESS')::int AS success,
      COUNT(*) FILTER (WHERE status = 'WARNING')::int AS warning,
      COUNT(*) FILTER (WHERE status IN ('ERROR', 'FAILED'))::int AS error,
      ROUND((AVG(latency_ms) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED') AND latency_ms IS NOT NULL))::numeric)::int AS avg_latency_ms,
      ROUND((percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED') AND latency_ms IS NOT NULL))::numeric)::int AS p95_latency_ms,
      ROUND(((AVG(accuracy_score) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED') AND accuracy_score IS NOT NULL)) * 100)::numeric, 2)::float8 AS avg_accuracy,
      COUNT(accuracy_score) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED') AND accuracy_score IS NOT NULL)::int AS accuracy_sample_count
    FROM ai_logs
    WHERE ${whereSql}
    GROUP BY model_name
    HAVING COUNT(*) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED')) > 0
    ORDER BY total DESC, model_name ASC
  `;

  const queries = [summaryPromise, byModelPromise];

  if (includeBreakdowns) {
    queries.push(
      db.$queryRaw`
        SELECT
          COALESCE(TO_CHAR(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD'), 'unknown') AS day,
          COUNT(*) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED'))::int AS total,
          COUNT(*) FILTER (WHERE status = 'SUCCESS')::int AS success,
          COUNT(*) FILTER (WHERE status = 'WARNING')::int AS warning,
          COUNT(*) FILTER (WHERE status IN ('ERROR', 'FAILED'))::int AS error
        FROM ai_logs
        WHERE ${whereSql}
        GROUP BY day
        HAVING COUNT(*) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED')) > 0
        ORDER BY day ASC
      `,
      db.$queryRaw`
        SELECT
          action,
          COUNT(*) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED'))::int AS total,
          COUNT(*) FILTER (WHERE status = 'SUCCESS')::int AS success,
          COUNT(*) FILTER (WHERE status = 'WARNING')::int AS warning,
          COUNT(*) FILTER (WHERE status IN ('ERROR', 'FAILED'))::int AS error
        FROM ai_logs
        WHERE ${whereSql}
        GROUP BY action
        HAVING COUNT(*) FILTER (WHERE status IN ('SUCCESS', 'WARNING', 'ERROR', 'FAILED')) > 0
      `,
    );
  }

  const [summaryRows, modelRows, dayRows = [], actionRows = []] = await Promise.all(queries);
  const summary = formatSummaryRow(summaryRows[0]);
  const byModel = modelRows.map(formatModelRow);

  const result = {
    summary,
    byModel,
    filters: {
      dateFrom: filters.dateFrom ?? null,
      dateTo: filters.dateTo ?? null,
      feature: filters.feature ?? null,
      modelName: filters.modelName ?? null,
    },
  };

  if (includeBreakdowns) {
    result.byDay = dayRows.map((row) => {
      const total = Number(row.total ?? 0);
      const success = Number(row.success ?? 0);
      const warning = Number(row.warning ?? 0);
      const error = Number(row.error ?? 0);
      return {
        date: row.day,
        total,
        success,
        warning,
        error,
        successRate: toRate(success, total),
      };
    });

    const featureMap = new Map();
    for (const row of actionRows) {
      const feature = featureOfAction(row.action);
      const entry = featureMap.get(feature) ?? { feature, total: 0, success: 0, warning: 0, error: 0 };
      entry.total += Number(row.total ?? 0);
      entry.success += Number(row.success ?? 0);
      entry.warning += Number(row.warning ?? 0);
      entry.error += Number(row.error ?? 0);
      featureMap.set(feature, entry);
    }
    result.byFeature = Array.from(featureMap.values()).map((entry) => ({
      ...entry,
      successRate: toRate(entry.success, entry.total),
    }));
  }

  return result;
}

/**
 * Pure reference aggregator over an array of ai_logs rows (mirrors the SQL rules
 * identically; used by unit tests to verify population, status normalization,
 * percentiles, and null-vs-zero semantics deterministically).
 */
export function aggregateAiLogsInMemory(logs = []) {
  const percentile95 = (values) => {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const index = (sorted.length - 1) * 0.95;
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    if (lower === upper) return Math.round(sorted[lower]);
    const weight = index - lower;
    return Math.round(sorted[lower] * (1 - weight) + sorted[upper] * weight);
  };

  const makeBucket = () => ({
    total: 0,
    success: 0,
    warning: 0,
    error: 0,
    resolvedByAdmin: 0,
    latencies: [],
    accuracies: [],
  });

  const overall = makeBucket();
  const models = new Map();

  for (const log of logs) {
    if (isAdminAuditLog(log)) continue;
    const normalized = normalizeExecutionStatus(log.status);
    if (normalized === 'RESOLVED_BY_ADMIN') {
      overall.resolvedByAdmin += 1;
      continue;
    }
    if (normalized === 'OTHER') continue;

    const modelName = log.modelName ?? log.model_name ?? 'unknown';
    if (!models.has(modelName)) models.set(modelName, makeBucket());
    const modelBucket = models.get(modelName);

    for (const bucket of [overall, modelBucket]) {
      bucket.total += 1;
      if (normalized === 'SUCCESS') bucket.success += 1;
      if (normalized === 'WARNING') bucket.warning += 1;
      if (normalized === 'ERROR') bucket.error += 1;
      const latency = log.latencyMs ?? log.latency_ms;
      if (latency !== null && latency !== undefined && Number.isFinite(Number(latency))) {
        bucket.latencies.push(Number(latency));
      }
      const accuracy = log.accuracyScore ?? log.accuracy_score;
      if (accuracy !== null && accuracy !== undefined && Number.isFinite(Number(accuracy))) {
        bucket.accuracies.push(Number(accuracy));
      }
    }
  }

  const toRow = (bucket, extra = {}) => ({
    ...extra,
    total: bucket.total,
    success: bucket.success,
    warning: bucket.warning,
    error: bucket.error,
    resolved_by_admin: bucket.resolvedByAdmin,
    avg_latency_ms: bucket.latencies.length
      ? Math.round(bucket.latencies.reduce((sum, v) => sum + v, 0) / bucket.latencies.length)
      : null,
    p95_latency_ms: percentile95(bucket.latencies),
    avg_accuracy: bucket.accuracies.length
      ? Number(((bucket.accuracies.reduce((sum, v) => sum + v, 0) / bucket.accuracies.length) * 100).toFixed(2))
      : null,
    accuracy_sample_count: bucket.accuracies.length,
  });

  return {
    summary: formatSummaryRow(toRow(overall)),
    byModel: Array.from(models.entries())
      .map(([modelName, bucket]) => formatModelRow(toRow(bucket, { model_name: modelName })))
      .sort((a, b) => b.totalRequests - a.totalRequests || a.modelName.localeCompare(b.modelName)),
  };
}
