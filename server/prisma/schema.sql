-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "VideoRecipeSummaryJobStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "VideoRecipeSummaryJobStage" AS ENUM ('VALIDATING_VIDEO', 'FETCHING_CAPTIONS', 'FETCHING_AUDIO', 'TRANSCRIBING', 'SUMMARIZING', 'SAVING_RESULT');

-- CreateEnum
CREATE TYPE "AiGenerationStatus" AS ENUM ('PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "AiGenerationType" AS ENUM ('CHAT', 'MEAL_PLAN', 'FOOD_SCAN');

-- CreateEnum
CREATE TYPE "IngredientLookupJobStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "ContentModerationJobStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "users" (
    "user_id" SERIAL NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "avatar" TEXT,
    "password_hash" VARCHAR(255) NOT NULL,
    "token_version" INTEGER NOT NULL DEFAULT 0,
    "full_name" VARCHAR(255) NOT NULL,
    "role" SMALLINT NOT NULL DEFAULT 2,
    "status" VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "password_reset_otps" (
    "id" UUID NOT NULL,
    "user_id" INTEGER NOT NULL,
    "otp_hash" VARCHAR(64) NOT NULL,
    "token_version" INTEGER NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "last_sent_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "password_reset_otps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL,
    "user_id" INTEGER NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "token_version" INTEGER NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_recipe_summary_jobs" (
    "id" UUID NOT NULL,
    "user_id" INTEGER NOT NULL,
    "active_user_id" INTEGER,
    "video_id" VARCHAR(11) NOT NULL,
    "video_url" VARCHAR(255) NOT NULL,
    "pipeline_version" VARCHAR(20) NOT NULL,
    "status" "VideoRecipeSummaryJobStatus" NOT NULL DEFAULT 'PENDING',
    "stage" "VideoRecipeSummaryJobStage" NOT NULL DEFAULT 'VALIDATING_VIDEO',
    "attempt" INTEGER NOT NULL DEFAULT 0,
    "available_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lease_token" UUID,
    "lease_expires_at" TIMESTAMPTZ(6),
    "metadata" JSONB,
    "transcript" JSONB,
    "error_code" VARCHAR(100),
    "error_message" VARCHAR(500),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "video_recipe_summary_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_recipe_summaries" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "user_id" INTEGER NOT NULL,
    "video_id" VARCHAR(11) NOT NULL,
    "video_url" VARCHAR(255) NOT NULL,
    "recipe" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "video_recipe_summaries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_generations" (
    "id" UUID NOT NULL,
    "user_id" INTEGER NOT NULL,
    "type" "AiGenerationType" NOT NULL,
    "status" "AiGenerationStatus" NOT NULL DEFAULT 'PROCESSING',
    "model_name" VARCHAR(100) NOT NULL,
    "request_payload" JSONB NOT NULL,
    "prompt_messages" JSONB NOT NULL,
    "response_payload" JSONB,
    "error_code" VARCHAR(100),
    "error_message" TEXT,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ai_generations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_types" (
    "diet_type_id" SMALLSERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,

    CONSTRAINT "diet_types_pkey" PRIMARY KEY ("diet_type_id")
);

-- CreateTable
CREATE TABLE "health_profiles" (
    "profile_id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "diet_type_id" SMALLINT,
    "height" REAL,
    "weight" REAL,
    "dob" DATE,
    "gender" VARCHAR(20),
    "health_goal" VARCHAR(255),

    CONSTRAINT "health_profiles_pkey" PRIMARY KEY ("profile_id")
);

-- CreateTable
CREATE TABLE "health_histories" (
    "history_id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "recorded_date" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "weight" REAL NOT NULL,
    "bmi" REAL,

    CONSTRAINT "health_histories_pkey" PRIMARY KEY ("history_id")
);

-- CreateTable
CREATE TABLE "user_allergies" (
    "user_id" INTEGER NOT NULL,
    "ingredient_id" INTEGER NOT NULL,

    CONSTRAINT "user_allergies_pkey" PRIMARY KEY ("user_id","ingredient_id")
);

-- CreateTable
CREATE TABLE "categories" (
    "category_id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("category_id")
);

-- CreateTable
CREATE TABLE "posts" (
    "post_id" SERIAL NOT NULL,
    "author_id" INTEGER NOT NULL,
    "post_type" VARCHAR(20) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'PUBLISHED',
    "status_before_account_deletion" VARCHAR(30),
    "moderation_version" INTEGER NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "posts_pkey" PRIMARY KEY ("post_id")
);

-- CreateTable
CREATE TABLE "videos" (
    "post_id" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "video_url" VARCHAR(500) NOT NULL,
    "thumbnail_url" VARCHAR(500),
    "duration" INTEGER DEFAULT 0,
    "transcript" TEXT,

    CONSTRAINT "videos_pkey" PRIMARY KEY ("post_id")
);

-- CreateTable
CREATE TABLE "blogs" (
    "post_id" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "content" TEXT NOT NULL,
    "attached_video_id" INTEGER,

    CONSTRAINT "blogs_pkey" PRIMARY KEY ("post_id")
);

-- CreateTable
CREATE TABLE "post_categories" (
    "post_id" INTEGER NOT NULL,
    "category_id" INTEGER NOT NULL,

    CONSTRAINT "post_categories_pkey" PRIMARY KEY ("post_id","category_id")
);

-- CreateTable
CREATE TABLE "post_attachments" (
    "attachment_id" SERIAL NOT NULL,
    "post_id" INTEGER NOT NULL,
    "file_url" VARCHAR(500) NOT NULL,
    "file_type" VARCHAR(20) NOT NULL,
    "file_name" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_attachments_pkey" PRIMARY KEY ("attachment_id")
);

-- CreateTable
CREATE TABLE "comments" (
    "comment_id" SERIAL NOT NULL,
    "post_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "is_flagged_by_ai" BOOLEAN DEFAULT false,
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    "status_before_account_deletion" VARCHAR(30),
    "moderation_version" INTEGER NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("comment_id")
);

-- CreateTable
CREATE TABLE "post_votes" (
    "user_id" INTEGER NOT NULL,
    "post_id" INTEGER NOT NULL,
    "vote_type" VARCHAR(20) NOT NULL,

    CONSTRAINT "post_votes_pkey" PRIMARY KEY ("user_id","post_id")
);

-- CreateTable
CREATE TABLE "ingredient_lookup_jobs" (
    "id" UUID NOT NULL,
    "owner_key" CHAR(64) NOT NULL,
    "active_key" CHAR(64),
    "ingredient_name" VARCHAR(150) NOT NULL,
    "status" "IngredientLookupJobStatus" NOT NULL DEFAULT 'PENDING',
    "ingredient_id" INTEGER,
    "source_photo" BYTEA,
    "source_mime_type" VARCHAR(50),
    "reservation" JSONB,
    "lease_token" UUID,
    "lease_expires_at" TIMESTAMPTZ(6),
    "error_code" VARCHAR(100),
    "error_message" VARCHAR(500),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ingredient_lookup_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "liquid_ingredient_densities" (
    "density_id" SERIAL NOT NULL,
    "ingredient_id" INTEGER NOT NULL,
    "density" REAL NOT NULL,

    CONSTRAINT "liquid_ingredient_densities_pkey" PRIMARY KEY ("density_id")
);

-- CreateTable
CREATE TABLE "ingredients" (
    "ingredient_id" SERIAL NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "calories_per_100g" REAL DEFAULT 0,
    "protein" REAL DEFAULT 0,
    "fat" REAL DEFAULT 0,
    "carbs" REAL DEFAULT 0,
    "fiber" REAL DEFAULT 0,

    CONSTRAINT "ingredients_pkey" PRIMARY KEY ("ingredient_id")
);

-- CreateTable
CREATE TABLE "recipes" (
    "recipe_id" SERIAL NOT NULL,
    "post_id" INTEGER,
    "category_id" INTEGER,
    "diet_type_id" SMALLINT,
    "recipe_name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "image_url" VARCHAR(500),
    "prep_time" INTEGER DEFAULT 0,
    "total_calories" REAL DEFAULT 0,
    "instructions" TEXT,

    CONSTRAINT "recipes_pkey" PRIMARY KEY ("recipe_id")
);

-- CreateTable
CREATE TABLE "recipe_ingredients" (
    "recipe_id" INTEGER NOT NULL,
    "ingredient_id" INTEGER NOT NULL,
    "quantity" REAL NOT NULL,
    "unit" VARCHAR(50) NOT NULL,

    CONSTRAINT "recipe_ingredients_pkey" PRIMARY KEY ("recipe_id","ingredient_id")
);

-- CreateTable
CREATE TABLE "meal_plans" (
    "plan_id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL DEFAULT 'Thực đơn tuần',
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "target_calories" REAL,

    CONSTRAINT "meal_plans_pkey" PRIMARY KEY ("plan_id")
);

-- CreateTable
CREATE TABLE "meal_plan_details" (
    "plan_detail_id" SERIAL NOT NULL,
    "plan_id" INTEGER NOT NULL,
    "recipe_id" INTEGER,
    "meal_type" VARCHAR(30) NOT NULL,
    "day_of_week" SMALLINT NOT NULL,
    "custom_food_name" VARCHAR(255),
    "calories" REAL,
    "protein" REAL,
    "carbs" REAL,
    "fat" REAL,

    CONSTRAINT "meal_plan_details_pkey" PRIMARY KEY ("plan_detail_id")
);

-- CreateTable
CREATE TABLE "food_diaries" (
    "diary_id" SERIAL NOT NULL,
    "plan_key" VARCHAR(80),
    "user_id" INTEGER NOT NULL,
    "consumed_date" DATE DEFAULT CURRENT_DATE,
    "meal_type" VARCHAR(30) NOT NULL,
    "recipe_id" INTEGER,
    "custom_food_name" VARCHAR(255),
    "calories" REAL DEFAULT 0,

    CONSTRAINT "food_diaries_pkey" PRIMARY KEY ("diary_id")
);

-- CreateTable
CREATE TABLE "restaurants" (
    "restaurant_id" SERIAL NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "address" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(50),
    "image_url" VARCHAR(500),
    "rating" REAL DEFAULT 4.5,
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "diet_type_id" SMALLINT,
    "is_ingredient_shop" BOOLEAN NOT NULL DEFAULT false,
    "source" VARCHAR(20) NOT NULL DEFAULT 'local',
    "status" VARCHAR(20) NOT NULL DEFAULT 'APPROVED',
    "place_id" VARCHAR(100),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "restaurants_pkey" PRIMARY KEY ("restaurant_id")
);

-- CreateTable
CREATE TABLE "restaurant_recipes" (
    "restaurant_id" INTEGER NOT NULL,
    "recipe_id" INTEGER NOT NULL,

    CONSTRAINT "restaurant_recipes_pkey" PRIMARY KEY ("restaurant_id","recipe_id")
);

-- CreateTable
CREATE TABLE "content_moderation_jobs" (
    "id" UUID NOT NULL,
    "user_id" INTEGER NOT NULL,
    "post_id" INTEGER,
    "comment_id" INTEGER,
    "content_version" INTEGER NOT NULL,
    "title" VARCHAR(255),
    "content" TEXT NOT NULL,
    "image_urls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "ContentModerationJobStatus" NOT NULL DEFAULT 'PENDING',
    "attempt" INTEGER NOT NULL DEFAULT 0,
    "available_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lease_token" UUID,
    "lease_expires_at" TIMESTAMPTZ(6),
    "result" JSONB,
    "applied" BOOLEAN NOT NULL DEFAULT false,
    "error_code" VARCHAR(100),
    "error_message" VARCHAR(500),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "content_moderation_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reports" (
    "report_id" SERIAL NOT NULL,
    "reporter_id" INTEGER NOT NULL,
    "post_id" INTEGER,
    "comment_id" INTEGER,
    "reason" TEXT NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("report_id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "notification_id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "content" VARCHAR(500) NOT NULL,
    "is_read" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("notification_id")
);

-- CreateTable
CREATE TABLE "ai_logs" (
    "log_id" SERIAL NOT NULL,
    "model_name" VARCHAR(100) NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "kind" VARCHAR(20) NOT NULL DEFAULT 'AI',
    "latency_ms" INTEGER,
    "accuracy_score" DOUBLE PRECISION,
    "error_feedback" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_logs_pkey" PRIMARY KEY ("log_id")
);

CREATE INDEX IF NOT EXISTS "idx_ai_logs_kind_created_at" ON "ai_logs"("kind", "created_at");

-- CreateTable
CREATE TABLE "ingredient_details" (
    "ingredient_id" INTEGER NOT NULL,
    "category" VARCHAR(30) NOT NULL,
    "origin" TEXT NOT NULL,
    "plant" BOOLEAN,
    "description" TEXT NOT NULL,
    "cooking" TEXT NOT NULL,
    "aliases" TEXT NOT NULL DEFAULT '',
    "image_url" TEXT,

    CONSTRAINT "ingredient_details_pkey" PRIMARY KEY ("ingredient_id")
);

-- CreateTable
CREATE TABLE "ingredient_images" (
    "ingredient_id" INTEGER NOT NULL,
    "mime_type" VARCHAR(50) NOT NULL,
    "image_data" BYTEA NOT NULL,
    "attribution" TEXT,
    "source_url" TEXT,
    "license" TEXT,
    "license_text" TEXT,

    CONSTRAINT "ingredient_images_pkey" PRIMARY KEY ("ingredient_id")
);

-- CreateTable
CREATE TABLE "ingredient_alternatives" (
    "id" VARCHAR(40) NOT NULL,
    "chip" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,
    "original" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "alternatives" JSONB NOT NULL,
    "description" TEXT NOT NULL,
    "keywords" TEXT NOT NULL,

    CONSTRAINT "ingredient_alternatives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_details" (
    "restaurant_id" INTEGER NOT NULL,
    "city" TEXT NOT NULL,
    "hours" TEXT,
    "price_range" TEXT,
    "separate_kitchen" BOOLEAN,

    CONSTRAINT "restaurant_details_pkey" PRIMARY KEY ("restaurant_id")
);

-- CreateTable
CREATE TABLE "restaurant_reviews" (
    "review_id" SERIAL NOT NULL,
    "restaurant_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "stars" SMALLINT NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restaurant_reviews_pkey" PRIMARY KEY ("review_id")
);

-- CreateTable
CREATE TABLE "diary_nutrients" (
    "diary_id" INTEGER NOT NULL,
    "serving" TEXT NOT NULL DEFAULT '1 phần',
    "protein" REAL NOT NULL DEFAULT 0,
    "carbs" REAL NOT NULL DEFAULT 0,
    "fat" REAL NOT NULL DEFAULT 0,
    "fiber" REAL NOT NULL DEFAULT 0,

    CONSTRAINT "diary_nutrients_pkey" PRIMARY KEY ("diary_id")
);

-- CreateTable
CREATE TABLE "profile_preferences" (
    "user_id" INTEGER NOT NULL,
    "calorie_goal" REAL,
    "goal" TEXT,
    "protein_goal" REAL DEFAULT 70,
    "carbs_goal" REAL DEFAULT 230,
    "fat_goal" REAL DEFAULT 45,
    "fiber_goal" REAL DEFAULT 30,

    CONSTRAINT "profile_preferences_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "restaurant_menu_prices" (
    "restaurant_id" INTEGER NOT NULL,
    "recipe_id" INTEGER NOT NULL,
    "price" DECIMAL(18,2),

    CONSTRAINT "restaurant_menu_prices_pkey" PRIMARY KEY ("restaurant_id","recipe_id")
);

-- CreateTable
CREATE TABLE "guest_quota" (
    "guest_id" VARCHAR(100) NOT NULL,
    "quota_date" DATE NOT NULL,
    "used_count" INTEGER NOT NULL DEFAULT 0,
    "reservation_revision" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guest_quota_pkey" PRIMARY KEY ("guest_id","quota_date")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_email" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_deleted_at" ON "users"("status", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_password_reset_otps_user" ON "password_reset_otps"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_password_reset_tokens_hash" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "idx_password_reset_tokens_user_expiry" ON "password_reset_tokens"("user_id", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_video_recipe_jobs_active_user" ON "video_recipe_summary_jobs"("active_user_id");

-- CreateIndex
CREATE INDEX "idx_video_recipe_jobs_queue" ON "video_recipe_summary_jobs"("status", "available_at", "created_at", "id");

-- CreateIndex
CREATE INDEX "idx_video_recipe_jobs_expired_lease" ON "video_recipe_summary_jobs"("status", "lease_expires_at");

-- CreateIndex
CREATE INDEX "idx_video_recipe_jobs_user_created" ON "video_recipe_summary_jobs"("user_id", "created_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_video_recipe_jobs_user_source_version" ON "video_recipe_summary_jobs"("user_id", "video_id", "pipeline_version");

-- CreateIndex
CREATE UNIQUE INDEX "uq_video_recipe_summaries_job" ON "video_recipe_summaries"("job_id");

-- CreateIndex
CREATE INDEX "idx_video_recipe_summaries_user_created" ON "video_recipe_summaries"("user_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "idx_ai_generations_user_created_at" ON "ai_generations"("user_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "idx_ai_generations_user_type_status_created_at" ON "ai_generations"("user_id", "type", "status", "created_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "diet_types_name_key" ON "diet_types"("name");

-- CreateIndex
CREATE UNIQUE INDEX "health_profiles_user_id_key" ON "health_profiles"("user_id");

-- CreateIndex
CREATE INDEX "idx_user_allergies_ingredient" ON "user_allergies"("ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_name_key" ON "categories"("name");

-- CreateIndex
CREATE INDEX "idx_posts_author" ON "posts"("author_id");

-- CreateIndex
CREATE INDEX "idx_posts_status" ON "posts"("status");

-- CreateIndex
CREATE INDEX "idx_posts_deleted_at" ON "posts"("status", "deleted_at");

-- CreateIndex
CREATE INDEX "idx_post_categories_category" ON "post_categories"("category_id");

-- CreateIndex
CREATE INDEX "idx_post_attachments_post" ON "post_attachments"("post_id");

-- CreateIndex
CREATE INDEX "idx_comments_post" ON "comments"("post_id");

-- CreateIndex
CREATE INDEX "idx_comments_user" ON "comments"("user_id");

-- CreateIndex
CREATE INDEX "idx_comments_deleted_at" ON "comments"("status", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_ingredient_lookup_jobs_active" ON "ingredient_lookup_jobs"("active_key");

-- CreateIndex
CREATE INDEX "idx_ingredient_lookup_jobs_owner" ON "ingredient_lookup_jobs"("owner_key", "created_at", "id");

-- CreateIndex
CREATE INDEX "idx_ingredient_lookup_jobs_queue" ON "ingredient_lookup_jobs"("status", "created_at", "id");

-- CreateIndex
CREATE INDEX "idx_ingredient_lookup_jobs_expired" ON "ingredient_lookup_jobs"("status", "lease_expires_at");

-- CreateIndex
CREATE INDEX "idx_ingredient_lookup_jobs_ingredient" ON "ingredient_lookup_jobs"("ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "liquid_ingredient_densities_ingredient_id_key" ON "liquid_ingredient_densities"("ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "ingredients_name_key" ON "ingredients"("name");

-- CreateIndex
CREATE INDEX "idx_recipes_post" ON "recipes"("post_id");

-- CreateIndex
CREATE INDEX "idx_recipes_category" ON "recipes"("category_id");

-- CreateIndex
CREATE INDEX "idx_recipes_diet_type" ON "recipes"("diet_type_id");

-- CreateIndex
CREATE INDEX "idx_recipe_ingredients_ingredient" ON "recipe_ingredients"("ingredient_id");

-- CreateIndex
CREATE INDEX "idx_meal_plans_user_start_date" ON "meal_plans"("user_id", "start_date");

-- CreateIndex
CREATE INDEX "idx_meal_plan_details_plan" ON "meal_plan_details"("plan_id");

-- CreateIndex
CREATE UNIQUE INDEX "food_diaries_plan_key_key" ON "food_diaries"("plan_key");
CREATE INDEX "idx_food_diaries_user_date" ON "food_diaries"("user_id", "consumed_date");

-- CreateIndex
CREATE UNIQUE INDEX "uq_restaurants_place_id" ON "restaurants"("place_id");

-- CreateIndex
CREATE INDEX "idx_restaurants_coordinates" ON "restaurants"("latitude", "longitude");

-- CreateIndex
CREATE INDEX "idx_restaurants_diet_type" ON "restaurants"("diet_type_id");

-- CreateIndex
CREATE INDEX "idx_restaurants_status_coords" ON "restaurants"("status", "latitude", "longitude");

-- CreateIndex
CREATE INDEX "idx_restaurants_diet_coords" ON "restaurants"("diet_type_id", "latitude", "longitude");

-- CreateIndex
CREATE INDEX "idx_content_moderation_jobs_user" ON "content_moderation_jobs"("user_id");

-- CreateIndex
CREATE INDEX "idx_content_moderation_jobs_post" ON "content_moderation_jobs"("post_id");

-- CreateIndex
CREATE INDEX "idx_content_moderation_jobs_comment" ON "content_moderation_jobs"("comment_id");

-- CreateIndex
CREATE INDEX "idx_content_moderation_jobs_queue" ON "content_moderation_jobs"("status", "available_at", "created_at", "id");

-- CreateIndex
CREATE INDEX "idx_content_moderation_jobs_lease" ON "content_moderation_jobs"("status", "lease_expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_content_moderation_jobs_post_version" ON "content_moderation_jobs"("post_id", "content_version");

-- CreateIndex
CREATE UNIQUE INDEX "uq_content_moderation_jobs_comment_version" ON "content_moderation_jobs"("comment_id", "content_version");

-- CreateIndex
CREATE INDEX "idx_reports_reporter" ON "reports"("reporter_id");

-- CreateIndex
CREATE INDEX "idx_reports_post" ON "reports"("post_id");

-- CreateIndex
CREATE INDEX "idx_reports_comment" ON "reports"("comment_id");

-- CreateIndex
CREATE INDEX "idx_reports_status" ON "reports"("status");

-- CreateIndex
CREATE INDEX "restaurant_reviews_place_idx" ON "restaurant_reviews"("restaurant_id");

-- CreateIndex
CREATE INDEX "idx_restaurant_reviews_user" ON "restaurant_reviews"("user_id");

-- AddForeignKey
ALTER TABLE "password_reset_otps" ADD CONSTRAINT "password_reset_otps_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_recipe_summary_jobs" ADD CONSTRAINT "video_recipe_summary_jobs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_recipe_summaries" ADD CONSTRAINT "video_recipe_summaries_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "video_recipe_summary_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_recipe_summaries" ADD CONSTRAINT "video_recipe_summaries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_profiles" ADD CONSTRAINT "health_profiles_diet_type_id_fkey" FOREIGN KEY ("diet_type_id") REFERENCES "diet_types"("diet_type_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "health_profiles" ADD CONSTRAINT "health_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "health_histories" ADD CONSTRAINT "health_histories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "user_allergies" ADD CONSTRAINT "user_allergies_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("ingredient_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "user_allergies" ADD CONSTRAINT "user_allergies_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "videos" ADD CONSTRAINT "videos_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("post_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "blogs" ADD CONSTRAINT "blogs_attached_video_id_fkey" FOREIGN KEY ("attached_video_id") REFERENCES "videos"("post_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "blogs" ADD CONSTRAINT "blogs_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("post_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "post_categories" ADD CONSTRAINT "post_categories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("category_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "post_categories" ADD CONSTRAINT "post_categories_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("post_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "post_attachments" ADD CONSTRAINT "post_attachments_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("post_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("post_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "post_votes" ADD CONSTRAINT "post_votes_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("post_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "post_votes" ADD CONSTRAINT "post_votes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ingredient_lookup_jobs" ADD CONSTRAINT "ingredient_lookup_jobs_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("ingredient_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "liquid_ingredient_densities" ADD CONSTRAINT "liquid_ingredient_densities_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("ingredient_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("category_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_diet_type_id_fkey" FOREIGN KEY ("diet_type_id") REFERENCES "diet_types"("diet_type_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("post_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "recipe_ingredients" ADD CONSTRAINT "recipe_ingredients_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("ingredient_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "recipe_ingredients" ADD CONSTRAINT "recipe_ingredients_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("recipe_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "meal_plans" ADD CONSTRAINT "meal_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "meal_plan_details" ADD CONSTRAINT "meal_plan_details_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "meal_plans"("plan_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "meal_plan_details" ADD CONSTRAINT "meal_plan_details_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("recipe_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "food_diaries" ADD CONSTRAINT "food_diaries_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("recipe_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "food_diaries" ADD CONSTRAINT "food_diaries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "restaurants" ADD CONSTRAINT "restaurants_diet_type_id_fkey" FOREIGN KEY ("diet_type_id") REFERENCES "diet_types"("diet_type_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "restaurant_recipes" ADD CONSTRAINT "restaurant_recipes_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("recipe_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "restaurant_recipes" ADD CONSTRAINT "restaurant_recipes_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("restaurant_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_moderation_jobs" ADD CONSTRAINT "content_moderation_jobs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_moderation_jobs" ADD CONSTRAINT "content_moderation_jobs_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("post_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "content_moderation_jobs" ADD CONSTRAINT "content_moderation_jobs_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "comments"("comment_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "comments"("comment_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("post_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ingredient_details" ADD CONSTRAINT "ingredient_details_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("ingredient_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ingredient_images" ADD CONSTRAINT "ingredient_images_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "ingredients"("ingredient_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "restaurant_details" ADD CONSTRAINT "restaurant_details_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("restaurant_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "restaurant_reviews" ADD CONSTRAINT "restaurant_reviews_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("restaurant_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "restaurant_reviews" ADD CONSTRAINT "restaurant_reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "diary_nutrients" ADD CONSTRAINT "diary_nutrients_diary_id_fkey" FOREIGN KEY ("diary_id") REFERENCES "food_diaries"("diary_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "profile_preferences" ADD CONSTRAINT "profile_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "restaurant_menu_prices" ADD CONSTRAINT "restaurant_menu_prices_restaurant_id_recipe_id_fkey" FOREIGN KEY ("restaurant_id", "recipe_id") REFERENCES "restaurant_recipes"("restaurant_id", "recipe_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- Seed Admin User (role = 1, password = 123456)
INSERT INTO "users" ("email", "password_hash", "full_name", "role", "status")
VALUES (
    'admin@group6.local',
    '$2b$10$WAR0Od2QWw4nDuB3Ndidm.rXE6RkYuqbgmtfU33FYhrFKJTMLdDc6',
    'Group6 Admin',
    1,
    'ACTIVE'
)
ON CONFLICT ("email") DO UPDATE
SET "password_hash" = EXCLUDED."password_hash",
    "role" = EXCLUDED."role",
    "status" = EXCLUDED."status";
