-- Add nullable telemetry columns and execution kind to ai_logs.
-- Existing rows intentionally stay NULL for latency_ms and accuracy_score
-- so historical aggregates do not fabricate 0 ms latency or 0% accuracy.

ALTER TABLE "ai_logs"
    ADD COLUMN IF NOT EXISTS "kind" VARCHAR(20) NOT NULL DEFAULT 'AI',
    ADD COLUMN IF NOT EXISTS "latency_ms" INTEGER,
    ADD COLUMN IF NOT EXISTS "accuracy_score" DOUBLE PRECISION;

-- Backfill existing admin audit entries so AI metrics exclude them.
UPDATE "ai_logs"
SET "kind" = 'ADMIN'
WHERE "kind" = 'AI'
  AND (
      "action" LIKE 'ADMIN_%'
      OR "action" = 'MODERATION_MANUAL_OVERRIDE'
      OR LOWER("model_name") = 'admin'
  );

CREATE INDEX IF NOT EXISTS "idx_ai_logs_kind_created_at"
    ON "ai_logs"("kind", "created_at");
