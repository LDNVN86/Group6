import { env } from '../src/config/env.js';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  aggregateAiLogsInMemory,
  featureOfAction,
  formatSummaryRow,
  resolveFeatureFilter,
} from '../src/modules/ai/ai.metrics.js';
import { callGeminiIfConfigured, chatWithNutritionAi } from '../src/modules/ai/ai.service.js';
import { aiMetricsQuerySchema, createAiLogSchema, listAiLogsQuerySchema } from '../src/modules/admin/admin.validation.js';

describe('AI monitor metrics aggregation rules', () => {
  it('computes exact success/warning/error rates, excludes admin audit rows and RESOLVED_BY_ADMIN, and counts legacy FAILED as ERROR', () => {
    const rows = [
      // 4 real AI rows: 2 SUCCESS, 1 WARNING, 1 legacy FAILED (= ERROR)
      { modelName: 'gemini-2.0-flash', action: 'CHAT', status: 'SUCCESS', kind: 'AI', latencyMs: 420, accuracyScore: null },
      { modelName: 'gemini-2.0-flash', action: 'CHAT', status: 'SUCCESS', kind: 'AI', latencyMs: 880, accuracyScore: null },
      { modelName: 'fallback-nutrition-v1', action: 'CHAT', status: 'WARNING', kind: 'AI', latencyMs: 3100, accuracyScore: null },
      { modelName: 'gemini-2.0-flash', action: 'VIDEO_SUMMARY', status: 'FAILED', kind: 'AI', latencyMs: null, accuracyScore: null },
      // RESOLVED_BY_ADMIN must not pollute totalRequests or rates
      { modelName: 'moderation-guard-v1', action: 'CONTENT_MODERATION', status: 'RESOLVED_BY_ADMIN', kind: 'AI', latencyMs: 120, accuracyScore: null },
      // Admin audit rows must be excluded completely even if status is SUCCESS or kind is missing
      { modelName: 'moderation-guard-v1', action: 'ADMIN_REVIEW_APPROVE', status: 'SUCCESS', kind: 'ADMIN', latencyMs: null, accuracyScore: null },
      { modelName: 'system', action: 'ADMIN_INTERVENTION_CHAT', status: 'SUCCESS', latencyMs: null, accuracyScore: null },
      { modelName: 'admin', action: 'ADMIN_RESET_GUEST_QUOTA', status: 'RESOLVED_BY_ADMIN', kind: 'ADMIN', latencyMs: null, accuracyScore: null },
    ];

    const { summary, byModel } = aggregateAiLogsInMemory(rows);

    assert.equal(summary.totalRequests, 4);
    assert.equal(summary.successCount, 2);
    assert.equal(summary.warningCount, 1);
    assert.equal(summary.errorCount, 1);
    assert.equal(summary.resolvedByAdminCount, 1);
    assert.equal(summary.successCount + summary.warningCount + summary.errorCount, summary.totalRequests);
    assert.equal(summary.successRate, 50);
    assert.equal(summary.warningRate, 25);
    assert.equal(summary.errorRate, 25);

    // Latency ignores NULL rows rather than treating NULL as 0 ms
    assert.equal(summary.avgLatencyMs, Math.round((420 + 880 + 3100) / 3));
    assert.ok(summary.p95LatencyMs > summary.avgLatencyMs, 'p95 should capture the 3.1s tail');

    // Accuracy stays null (not 0) when no row has an accuracyScore
    assert.equal(summary.avgAccuracy, null);
    assert.equal(summary.accuracySampleCount, 0);

    // Per-model breakdown agrees with summary and excludes admin-only models
    assert.equal(byModel.length, 2);
    const gemini = byModel.find((m) => m.modelName === 'gemini-2.0-flash');
    assert.equal(gemini.totalRequests, 3);
    assert.equal(gemini.successCount, 2);
    assert.equal(gemini.errorCount, 1);
    assert.equal(gemini.successRate, 66.67);
    assert.equal(gemini.avgLatencyMs, 650);
  });

  it('returns null rates, latency, and accuracy when no AI executions match', () => {
    const { summary, byModel } = aggregateAiLogsInMemory([
      { modelName: 'admin', action: 'ADMIN_RESET_GUEST_QUOTA', status: 'RESOLVED_BY_ADMIN', kind: 'ADMIN' },
    ]);

    assert.equal(summary.totalRequests, 0);
    assert.equal(summary.successRate, null);
    assert.equal(summary.errorRate, null);
    assert.equal(summary.avgLatencyMs, null);
    assert.equal(summary.p95LatencyMs, null);
    assert.equal(summary.avgAccuracy, null);
    assert.deepEqual(byModel, []);
  });

  it('computes accuracy percentage only over rows with non-null accuracyScore', () => {
    const { summary } = aggregateAiLogsInMemory([
      { modelName: 'moderation-guard-v1', action: 'CONTENT_MODERATION', status: 'SUCCESS', kind: 'AI', accuracyScore: 1 },
      { modelName: 'moderation-guard-v1', action: 'CONTENT_MODERATION', status: 'SUCCESS', kind: 'AI', accuracyScore: 0 },
      { modelName: 'gemini-2.0-flash', action: 'CHAT', status: 'SUCCESS', kind: 'AI', accuracyScore: null },
    ]);

    assert.equal(summary.totalRequests, 3);
    assert.equal(summary.accuracySampleCount, 2);
    assert.equal(summary.avgAccuracy, 50);
  });

  it('throws if summary totals violate success + warning + error === total invariant', () => {
    assert.throws(
      () => formatSummaryRow({ total: 10, success: 5, warning: 1, error: 1, resolved_by_admin: 0 }),
      /invariant violated/i,
    );
  });

  it('maps UI and canonical feature filters consistently', () => {
    assert.equal(featureOfAction('CHAT'), 'chatbot');
    assert.equal(featureOfAction('MEAL_PLAN_GENERATION'), 'mealPlanner');
    assert.equal(featureOfAction('CONTENT_MODERATION'), 'moderation');
    assert.equal(featureOfAction('VIDEO_SUMMARY'), 'videoSummary');
    assert.deepEqual(resolveFeatureFilter('CHAT'), resolveFeatureFilter('chatbot'));
    assert.deepEqual(resolveFeatureFilter('MEAL_PLAN'), resolveFeatureFilter('mealPlanner'));
  });
});

describe('AI provider instrumentation (SUCCESS / WARNING / ERROR + latencyMs)', () => {
  it('returns structured WARNING fallback on simulated provider timeout with measured latencyMs', async () => {
    const slowTimeoutFetch = async () => {
      await new Promise((resolve) => setTimeout(resolve, 15));
      const err = new Error('The operation timed out');
      err.name = 'TimeoutError';
      throw err;
    };

    const result = await callGeminiIfConfigured('system', [], 'Hỏi về BMI', {
      apiKey: 'test-key',
      fetchImpl: slowTimeoutFetch,
    });

    assert.equal(result.text, null);
    assert.equal(result.usedFallback, true);
    assert.match(result.providerError, /timed out/i);
    assert.ok(result.latencyMs >= 10, `expected latencyMs >= 10, got ${result.latencyMs}`);
  });

  it('logs WARNING with latencyMs when chatWithNutritionAi falls back after provider timeout', async () => {
    const recordedLogs = [];
    const mockDb = {
      ingredientAlternative: { findMany: async () => [] },
    };
    const timeoutFetch = async () => {
      await new Promise((resolve) => setTimeout(resolve, 12));
      const err = new Error('Timeout');
      err.name = 'TimeoutError';
      throw err;
    };

    const reply = await chatWithNutritionAi({ message: 'Đạm thực vật gồm những gì?' }, null, {
      db: mockDb,
      apiKey: 'test-key',
      fetchImpl: timeoutFetch,
      logAiUsage: async (entry) => recordedLogs.push(entry),
    });

    assert.ok(reply.reply.length > 0);
    assert.equal(recordedLogs.length, 1);
    assert.equal(recordedLogs[0].status, 'WARNING');
    assert.equal(recordedLogs[0].kind, 'AI');
    assert.equal(recordedLogs[0].modelName, 'fallback-nutrition-v1');
    assert.ok(recordedLogs[0].latencyMs >= 10);
    assert.match(recordedLogs[0].errorFeedback, /timed out/i);
  });

  it('logs SUCCESS with latencyMs when Gemini responds cleanly', async () => {
    const recordedLogs = [];
    const mockDb = {
      ingredientAlternative: { findMany: async () => [] },
    };
    const okFetch = async () => ({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'Đậu hũ và đậu lăng giàu đạm thực vật.' }] } }],
      }),
    });

    const reply = await chatWithNutritionAi({ message: 'Nguồn đạm chay?' }, null, {
      db: mockDb,
      apiKey: 'test-key',
      fetchImpl: okFetch,
      logAiUsage: async (entry) => recordedLogs.push(entry),
    });

    assert.equal(reply.reply, 'Đậu hũ và đậu lăng giàu đạm thực vật.');
    assert.equal(recordedLogs.length, 1);
    assert.equal(recordedLogs[0].status, 'SUCCESS');
    assert.equal(recordedLogs[0].modelName, env.GEMINI_MODEL);
    assert.equal(recordedLogs[0].errorFeedback, null);
    assert.equal(typeof recordedLogs[0].latencyMs, 'number');
    assert.ok(recordedLogs[0].latencyMs >= 0);
  });

  it('logs ERROR with latencyMs and rethrows when an unexpected DB failure occurs', async () => {
    const recordedLogs = [];
    const brokenDb = {
      ingredientAlternative: {
        findMany: async () => {
          throw new Error('DB connection lost');
        },
      },
    };

    await assert.rejects(
      () =>
        chatWithNutritionAi({ message: 'Xin chào' }, null, {
          db: brokenDb,
          logAiUsage: async (entry) => recordedLogs.push(entry),
        }),
      /DB connection lost/,
    );

    assert.equal(recordedLogs.length, 1);
    assert.equal(recordedLogs[0].status, 'ERROR');
    assert.equal(recordedLogs[0].kind, 'AI');
    assert.match(recordedLogs[0].errorFeedback, /DB connection lost/);
    assert.equal(typeof recordedLogs[0].latencyMs, 'number');
  });
});

describe('Admin AI monitor validation schemas', () => {
  it('accepts filter params on metrics and logs queries and keeps latencyMs/accuracyScore optional', () => {
    const metricsQuery = aiMetricsQuerySchema.parse({
      dateFrom: '2026-12-01',
      dateTo: '2026-12-14',
      feature: 'CHAT',
      modelName: 'gemini-2.0-flash',
    });
    assert.equal(metricsQuery.feature, 'CHAT');

    const logsQuery = listAiLogsQuerySchema.parse({
      status: 'RESOLVED_BY_ADMIN',
      feature: 'MODERATE',
      dateFrom: '2026-12-01',
    });
    assert.equal(logsQuery.status, 'RESOLVED_BY_ADMIN');

    const created = createAiLogSchema.parse({
      modelName: 'gemini-2.0-flash',
      action: 'CHAT',
      status: 'SUCCESS',
    });
    assert.equal(created.latencyMs, undefined);
    assert.equal(created.accuracyScore, undefined);
  });
});
