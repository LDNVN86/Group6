BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "avatar" TEXT;
ALTER TABLE "food_diaries" ADD COLUMN IF NOT EXISTS "plan_key" VARCHAR(80);
CREATE UNIQUE INDEX IF NOT EXISTS "food_diaries_plan_key_key" ON "food_diaries" ("plan_key");
COMMIT;
