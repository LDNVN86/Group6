-- Group6 / SWP391_3W - Sample Data Seed for all 41 tables
-- Safe to run in pgAdmin 4 Query Tool after schema.sql

BEGIN;

DO $$
DECLARE
    v_admin_id          INTEGER;
    v_member_id         INTEGER;
    v_vegan_id          SMALLINT;
    v_lacto_id          SMALLINT;
    v_cat_main_id       INTEGER;
    v_cat_soup_id       INTEGER;
    v_ing_tofu_id       INTEGER;
    v_ing_mushroom_id   INTEGER;
    v_ing_soymilk_id    INTEGER;
    v_blog_post_id      INTEGER;
    v_video_post_id     INTEGER;
    v_comment_id        INTEGER;
    v_recipe_pho_id     INTEGER;
    v_recipe_tofu_id    INTEGER;
    v_plan_id           INTEGER;
    v_diary_id          INTEGER;
    v_restaurant_1_id   INTEGER;
    v_restaurant_2_id   INTEGER;
    v_vrs_job_id        UUID := '11111111-1111-4111-8111-111111111111';
    v_vrs_summary_id    UUID := '22222222-2222-4222-8222-222222222222';
    v_ai_gen_id         UUID := '33333333-3333-4333-8333-333333333333';
    v_il_job_id         UUID := '44444444-4444-4444-8444-444444444444';
    v_cm_job_id         UUID := '55555555-5555-4555-8555-555555555555';
    v_otp_id            UUID := '66666666-6666-4666-8666-666666666666';
    v_reset_token_id    UUID := '77777777-7777-4777-8777-777777777777';
BEGIN
    -- 1. users (password for both: 123456)
    INSERT INTO "users" ("email", "password_hash", "full_name", "role", "status")
    VALUES
        ('admin@group6.local', '$2b$10$WAR0Od2QWw4nDuB3Ndidm.rXE6RkYuqbgmtfU33FYhrFKJTMLdDc6', 'Group6 Admin', 1, 'ACTIVE'),
        ('member@group6.local', '$2b$10$WAR0Od2QWw4nDuB3Ndidm.rXE6RkYuqbgmtfU33FYhrFKJTMLdDc6', 'Nguyen Minh Tri', 2, 'ACTIVE')
    ON CONFLICT ("email") DO NOTHING;

    SELECT "user_id" INTO v_admin_id FROM "users" WHERE "email" = 'admin@group6.local';
    SELECT "user_id" INTO v_member_id FROM "users" WHERE "email" = 'member@group6.local';

    -- 2. password_reset_otps
    INSERT INTO "password_reset_otps" ("id", "user_id", "otp_hash", "token_version", "attempts", "expires_at", "last_sent_at", "updated_at")
    VALUES (
        v_otp_id,
        v_member_id,
        repeat('a', 64),
        0,
        0,
        NOW() + INTERVAL '15 minutes',
        NOW(),
        NOW()
    )
    ON CONFLICT ("user_id") DO NOTHING;

    -- 3. password_reset_tokens
    INSERT INTO "password_reset_tokens" ("id", "user_id", "token_hash", "token_version", "expires_at", "updated_at")
    VALUES (
        v_reset_token_id,
        v_member_id,
        repeat('b', 64),
        0,
        NOW() + INTERVAL '30 minutes',
        NOW()
    )
    ON CONFLICT ("token_hash") DO NOTHING;

    -- 4. diet_types
    INSERT INTO "diet_types" ("name", "description")
    VALUES
        ('Vegan (Thuần chay)', 'Không sử dụng thịt, cá, trứng, sữa và mật ong'),
        ('Lacto-Vegetarian (Chay có sữa)', 'Ăn thực vật và các chế phẩm từ sữa')
    ON CONFLICT ("name") DO NOTHING;

    SELECT "diet_type_id" INTO v_vegan_id FROM "diet_types" WHERE "name" = 'Vegan (Thuần chay)';
    SELECT "diet_type_id" INTO v_lacto_id FROM "diet_types" WHERE "name" = 'Lacto-Vegetarian (Chay có sữa)';

    -- 5. categories
    INSERT INTO "categories" ("name")
    VALUES
        ('Món chính (Main Course)'),
        ('Món canh & Súp (Soup)')
    ON CONFLICT ("name") DO NOTHING;

    SELECT "category_id" INTO v_cat_main_id FROM "categories" WHERE "name" = 'Món chính (Main Course)';
    SELECT "category_id" INTO v_cat_soup_id FROM "categories" WHERE "name" = 'Món canh & Súp (Soup)';

    -- 6. ingredients
    INSERT INTO "ingredients" ("name", "calories_per_100g", "protein", "fat", "carbs", "fiber")
    VALUES
        ('Đậu hũ trắng', 76, 8.1, 4.8, 1.9, 0.3),
        ('Nấm đông cô', 34, 2.2, 0.5, 6.8, 2.5),
        ('Sữa đậu nành không đường', 33, 2.9, 1.6, 1.8, 0.4)
    ON CONFLICT ("name") DO NOTHING;

    SELECT "ingredient_id" INTO v_ing_tofu_id FROM "ingredients" WHERE "name" = 'Đậu hũ trắng';
    SELECT "ingredient_id" INTO v_ing_mushroom_id FROM "ingredients" WHERE "name" = 'Nấm đông cô';
    SELECT "ingredient_id" INTO v_ing_soymilk_id FROM "ingredients" WHERE "name" = 'Sữa đậu nành không đường';

    -- 7. ingredient_details
    INSERT INTO "ingredient_details" ("ingredient_id", "category", "origin", "plant", "description", "cooking", "aliases", "image_url")
    VALUES
        (v_ing_tofu_id, 'Protein thực vật', 'Đông Á', TRUE, 'Đậu hũ mềm giàu đạm thực vật và canxi.', 'Chiên, hấp, kho hoặc nấu canh.', 'tofu, đậu phụ', 'https://placehold.co/400x300?text=Tofu'),
        (v_ing_mushroom_id, 'Nấm', 'Châu Á', TRUE, 'Nấm đông cô thơm đậm vị umami tự nhiên.', 'Xào, kho hoặc hầm nước dùng.', 'shiitake, nấm hương', 'https://placehold.co/400x300?text=Shiitake')
    ON CONFLICT ("ingredient_id") DO NOTHING;

    -- 8. ingredient_images
    INSERT INTO "ingredient_images" ("ingredient_id", "mime_type", "image_data", "attribution", "source_url", "license", "license_text")
    VALUES
        (v_ing_tofu_id, 'image/png', decode('89504E470D0A1A0A', 'hex'), 'Group6 Seed', 'https://placehold.co/400x300', 'CC0', 'Public Domain')
    ON CONFLICT ("ingredient_id") DO NOTHING;

    -- 9. liquid_ingredient_densities
    INSERT INTO "liquid_ingredient_densities" ("ingredient_id", "density")
    VALUES (v_ing_soymilk_id, 1.03)
    ON CONFLICT ("ingredient_id") DO NOTHING;

    -- 10. ingredient_alternatives
    INSERT INTO "ingredient_alternatives" ("id", "chip", "emoji", "original", "role", "alternatives", "description", "keywords")
    VALUES (
        'alt-milk-soymilk',
        'Thay thế sữa bò',
        '🥛',
        'Sữa bò tươi',
        'Chất lỏng béo nhẹ',
        '[{"name":"Sữa đậu nành không đường","ratio":"1:1"},{"name":"Sữa yến mạch","ratio":"1:1"}]'::jsonb,
        'Dùng sữa đậu nành hoặc sữa yến mạch thay cho sữa bò trong nấu ăn và làm bánh chay.',
        'sữa bò, sữa thực vật, vegan milk'
    )
    ON CONFLICT ("id") DO NOTHING;

    -- 11. ingredient_lookup_jobs
    INSERT INTO "ingredient_lookup_jobs" ("id", "owner_key", "active_key", "ingredient_name", "status", "ingredient_id", "source_photo", "source_mime_type", "reservation", "completed_at", "updated_at")
    VALUES (
        v_il_job_id,
        repeat('c', 64),
        NULL,
        'Đậu hũ trắng',
        'COMPLETED',
        v_ing_tofu_id,
        decode('89504E470D0A1A0A', 'hex'),
        'image/png',
        '{"source":"seed"}'::jsonb,
        NOW(),
        NOW()
    )
    ON CONFLICT ("id") DO NOTHING;

    -- 12. health_profiles
    INSERT INTO "health_profiles" ("user_id", "diet_type_id", "height", "weight", "dob", "gender", "health_goal")
    VALUES (v_member_id, v_vegan_id, 170, 65, DATE '2000-05-15', 'MALE', 'Duy trì cân nặng và ăn thuần chay cân bằng')
    ON CONFLICT ("user_id") DO NOTHING;

    -- 13. health_histories
    IF NOT EXISTS (SELECT 1 FROM "health_histories" WHERE "user_id" = v_member_id) THEN
        INSERT INTO "health_histories" ("user_id", "recorded_date", "weight", "bmi")
        VALUES
            (v_member_id, NOW() - INTERVAL '7 days', 65.5, 22.7),
            (v_member_id, NOW(), 65.0, 22.5);
    END IF;

    -- 14. user_allergies
    INSERT INTO "user_allergies" ("user_id", "ingredient_id")
    VALUES (v_member_id, v_ing_mushroom_id)
    ON CONFLICT ("user_id", "ingredient_id") DO NOTHING;

    -- 15. profile_preferences
    INSERT INTO "profile_preferences" ("user_id", "calorie_goal", "goal", "protein_goal", "carbs_goal", "fat_goal", "fiber_goal")
    VALUES (v_member_id, 2000, 'MAINTAIN', 75, 240, 50, 32)
    ON CONFLICT ("user_id") DO NOTHING;

    -- 16. posts (1 BLOG + 1 VIDEO)
    SELECT "post_id" INTO v_blog_post_id FROM "posts" WHERE "author_id" = v_admin_id AND "post_type" = 'BLOG' LIMIT 1;
    IF v_blog_post_id IS NULL THEN
        INSERT INTO "posts" ("author_id", "post_type", "status")
        VALUES (v_admin_id, 'BLOG', 'PUBLISHED')
        RETURNING "post_id" INTO v_blog_post_id;
    END IF;

    SELECT "post_id" INTO v_video_post_id FROM "posts" WHERE "author_id" = v_admin_id AND "post_type" = 'VIDEO' LIMIT 1;
    IF v_video_post_id IS NULL THEN
        INSERT INTO "posts" ("author_id", "post_type", "status")
        VALUES (v_admin_id, 'VIDEO', 'PUBLISHED')
        RETURNING "post_id" INTO v_video_post_id;
    END IF;

    -- 17. videos
    INSERT INTO "videos" ("post_id", "title", "video_url", "thumbnail_url", "duration", "transcript")
    VALUES (
        v_video_post_id,
        'Cách Nấu Phở Chay Nước Dùng Ngọt Tự Nhiên',
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        'https://placehold.co/640x360?text=Pho+Chay',
        480,
        'Hầm củ cải trắng, cà rốt, hành tây nướng cùng hoa hồi, quế chi trong 45 phút.'
    )
    ON CONFLICT ("post_id") DO NOTHING;

    -- 18. blogs
    INSERT INTO "blogs" ("post_id", "title", "content", "attached_video_id")
    VALUES (
        v_blog_post_id,
        '5 Món Chay Thanh Đạm Dễ Làm Trong 15 Phút',
        'Đậu hũ sốt nấm đông cô, canh rong biển đậu hũ non và salad rau củ giúp bữa ăn chay đủ chất.',
        v_video_post_id
    )
    ON CONFLICT ("post_id") DO NOTHING;

    -- 19. post_categories
    INSERT INTO "post_categories" ("post_id", "category_id")
    VALUES
        (v_blog_post_id, v_cat_main_id),
        (v_video_post_id, v_cat_soup_id)
    ON CONFLICT ("post_id", "category_id") DO NOTHING;

    -- 20. post_attachments
    IF NOT EXISTS (SELECT 1 FROM "post_attachments" WHERE "post_id" = v_blog_post_id) THEN
        INSERT INTO "post_attachments" ("post_id", "file_url", "file_type", "file_name")
        VALUES (v_blog_post_id, 'https://placehold.co/800x600?text=Vegan+Meal', 'IMAGE', 'vegan-meal.png');
    END IF;

    -- 21. comments
    SELECT "comment_id" INTO v_comment_id FROM "comments" WHERE "post_id" = v_blog_post_id AND "user_id" = v_member_id LIMIT 1;
    IF v_comment_id IS NULL THEN
        INSERT INTO "comments" ("post_id", "user_id", "content", "is_flagged_by_ai", "status")
        VALUES (v_blog_post_id, v_member_id, 'Công thức rất dễ làm và thanh đạm, cảm ơn admin!', FALSE, 'ACTIVE')
        RETURNING "comment_id" INTO v_comment_id;
    END IF;

    -- 22. post_votes
    INSERT INTO "post_votes" ("user_id", "post_id", "vote_type")
    VALUES (v_member_id, v_blog_post_id, 'UPVOTE')
    ON CONFLICT ("user_id", "post_id") DO NOTHING;

    -- 23. recipes
    SELECT "recipe_id" INTO v_recipe_pho_id FROM "recipes" WHERE "recipe_name" = 'Phở Chay Nước Dùng Rau Củ' LIMIT 1;
    IF v_recipe_pho_id IS NULL THEN
        INSERT INTO "recipes" ("post_id", "category_id", "diet_type_id", "recipe_name", "description", "image_url", "prep_time", "total_calories", "instructions")
        VALUES (v_video_post_id, v_cat_soup_id, v_vegan_id, 'Phở Chay Nước Dùng Rau Củ', 'Phở chay thanh ngọt từ rau củ và nấm đông cô.', 'https://placehold.co/600x400?text=Pho+Chay', 35, 380, 'Hầm nước dùng rau củ 45 phút với quế hồi, chan lên bánh phở và đậu hũ.')
        RETURNING "recipe_id" INTO v_recipe_pho_id;
    END IF;

    SELECT "recipe_id" INTO v_recipe_tofu_id FROM "recipes" WHERE "recipe_name" = 'Đậu Hũ Non Sốt Nấm Đông Cô' LIMIT 1;
    IF v_recipe_tofu_id IS NULL THEN
        INSERT INTO "recipes" ("post_id", "category_id", "diet_type_id", "recipe_name", "description", "image_url", "prep_time", "total_calories", "instructions")
        VALUES (v_blog_post_id, v_cat_main_id, v_lacto_id, 'Đậu Hũ Non Sốt Nấm Đông Cô', 'Đậu hũ non mềm mịn sốt nấm đông cô đậm đà.', 'https://placehold.co/600x400?text=Tofu+Mushroom', 20, 310, 'Hấp đậu hũ 5 phút rồi rưới sốt nấm đông cô lên trên.')
        RETURNING "recipe_id" INTO v_recipe_tofu_id;
    END IF;

    -- 24. recipe_ingredients
    INSERT INTO "recipe_ingredients" ("recipe_id", "ingredient_id", "quantity", "unit")
    VALUES
        (v_recipe_pho_id, v_ing_tofu_id, 150, 'g'),
        (v_recipe_pho_id, v_ing_mushroom_id, 80, 'g'),
        (v_recipe_tofu_id, v_ing_tofu_id, 200, 'g'),
        (v_recipe_tofu_id, v_ing_mushroom_id, 100, 'g')
    ON CONFLICT ("recipe_id", "ingredient_id") DO NOTHING;

    -- 25. meal_plans
    SELECT "plan_id" INTO v_plan_id FROM "meal_plans" WHERE "user_id" = v_member_id LIMIT 1;
    IF v_plan_id IS NULL THEN
        INSERT INTO "meal_plans" ("user_id", "title", "start_date", "end_date", "target_calories")
        VALUES (v_member_id, 'Thực đơn thuần chay tuần này', CURRENT_DATE, CURRENT_DATE + INTERVAL '6 days', 2000)
        RETURNING "plan_id" INTO v_plan_id;
    END IF;

    -- 26. meal_plan_details
    IF NOT EXISTS (SELECT 1 FROM "meal_plan_details" WHERE "plan_id" = v_plan_id) THEN
        INSERT INTO "meal_plan_details" ("plan_id", "recipe_id", "meal_type", "day_of_week", "custom_food_name", "calories", "protein", "carbs", "fat")
        VALUES
            (v_plan_id, v_recipe_pho_id, 'BREAKFAST', 1, NULL, 380, 16, 58, 9),
            (v_plan_id, v_recipe_tofu_id, 'LUNCH', 1, NULL, 310, 18, 22, 14);
    END IF;

    -- 27. food_diaries
    SELECT "diary_id" INTO v_diary_id FROM "food_diaries" WHERE "user_id" = v_member_id LIMIT 1;
    IF v_diary_id IS NULL THEN
        INSERT INTO "food_diaries" ("user_id", "consumed_date", "meal_type", "recipe_id", "custom_food_name", "calories")
        VALUES (v_member_id, CURRENT_DATE, 'LUNCH', v_recipe_tofu_id, NULL, 310)
        RETURNING "diary_id" INTO v_diary_id;
    END IF;

    -- 28. diary_nutrients
    INSERT INTO "diary_nutrients" ("diary_id", "serving", "protein", "carbs", "fat", "fiber")
    VALUES (v_diary_id, '1 phần', 18, 22, 14, 4.5)
    ON CONFLICT ("diary_id") DO NOTHING;

    -- 29. restaurants
    SELECT "restaurant_id" INTO v_restaurant_1_id FROM "restaurants" WHERE "place_id" = 'seed-place-bep-chay-an-nhien' LIMIT 1;
    IF v_restaurant_1_id IS NULL THEN
        INSERT INTO "restaurants" ("name", "address", "phone", "image_url", "rating", "latitude", "longitude", "diet_type_id", "is_ingredient_shop", "source", "status", "place_id", "updated_at")
        VALUES ('Bếp Chay An Nhiên', '124 Nguyễn Đình Chiểu, Quận 3, TP.HCM', '0901234501', 'https://placehold.co/700x400?text=Bep+Chay+An+Nhien', 4.8, 10.7798000, 106.6912000, v_vegan_id, FALSE, 'local', 'APPROVED', 'seed-place-bep-chay-an-nhien', NOW())
        RETURNING "restaurant_id" INTO v_restaurant_1_id;
    END IF;

    SELECT "restaurant_id" INTO v_restaurant_2_id FROM "restaurants" WHERE "place_id" = 'seed-place-vuon-thuc-vat' LIMIT 1;
    IF v_restaurant_2_id IS NULL THEN
        INSERT INTO "restaurants" ("name", "address", "phone", "image_url", "rating", "latitude", "longitude", "diet_type_id", "is_ingredient_shop", "source", "status", "place_id", "updated_at")
        VALUES ('Vườn Thực Vật Organic Mart', '89 Thảo Điền, TP. Thủ Đức, TP.HCM', '0901234504', 'https://placehold.co/700x400?text=Organic+Mart', 4.9, 10.8038000, 106.7336000, v_vegan_id, TRUE, 'local', 'APPROVED', 'seed-place-vuon-thuc-vat', NOW())
        RETURNING "restaurant_id" INTO v_restaurant_2_id;
    END IF;

    -- 30. restaurant_details
    INSERT INTO "restaurant_details" ("restaurant_id", "city", "hours", "price_range", "separate_kitchen")
    VALUES
        (v_restaurant_1_id, 'TP.HCM', '07:00 - 21:30', '45.000đ - 120.000đ', TRUE),
        (v_restaurant_2_id, 'TP.HCM', '07:30 - 21:00', '30.000đ - 250.000đ', TRUE)
    ON CONFLICT ("restaurant_id") DO NOTHING;

    -- 31. restaurant_recipes
    INSERT INTO "restaurant_recipes" ("restaurant_id", "recipe_id")
    VALUES
        (v_restaurant_1_id, v_recipe_pho_id),
        (v_restaurant_1_id, v_recipe_tofu_id),
        (v_restaurant_2_id, v_recipe_tofu_id)
    ON CONFLICT ("restaurant_id", "recipe_id") DO NOTHING;

    -- 32. restaurant_menu_prices
    INSERT INTO "restaurant_menu_prices" ("restaurant_id", "recipe_id", "price")
    VALUES
        (v_restaurant_1_id, v_recipe_pho_id, 55000.00),
        (v_restaurant_1_id, v_recipe_tofu_id, 65000.00),
        (v_restaurant_2_id, v_recipe_tofu_id, 50000.00)
    ON CONFLICT ("restaurant_id", "recipe_id") DO NOTHING;

    -- 33. restaurant_reviews
    IF NOT EXISTS (SELECT 1 FROM "restaurant_reviews" WHERE "restaurant_id" = v_restaurant_1_id AND "user_id" = v_member_id) THEN
        INSERT INTO "restaurant_reviews" ("restaurant_id", "user_id", "stars", "content")
        VALUES (v_restaurant_1_id, v_member_id, 5, 'Món ăn thanh đạm, không gian sạch sẽ và phục vụ chu đáo.');
    END IF;

    -- 34. video_recipe_summary_jobs
    INSERT INTO "video_recipe_summary_jobs" ("id", "user_id", "active_user_id", "video_id", "video_url", "pipeline_version", "status", "stage", "attempt", "metadata", "transcript", "completed_at", "updated_at")
    VALUES (
        v_vrs_job_id,
        v_member_id,
        NULL,
        'dQw4w9WgXcQ',
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        'v1',
        'COMPLETED',
        'SAVING_RESULT',
        1,
        '{"title":"Phở Chay Nước Dùng Rau Củ"}'::jsonb,
        '{"language":"vi","segments":[{"start":0,"text":"Hầm củ cải trắng và cà rốt"}]}'::jsonb,
        NOW(),
        NOW()
    )
    ON CONFLICT ("id") DO NOTHING;

    -- 35. video_recipe_summaries
    INSERT INTO "video_recipe_summaries" ("id", "job_id", "user_id", "video_id", "video_url", "recipe", "updated_at")
    VALUES (
        v_vrs_summary_id,
        v_vrs_job_id,
        v_member_id,
        'dQw4w9WgXcQ',
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        '{"title":"Phở Chay Nước Dùng Rau Củ","prepTime":35,"ingredients":["Đậu hũ trắng","Nấm đông cô"]}'::jsonb,
        NOW()
    )
    ON CONFLICT ("id") DO NOTHING;

    -- 36. ai_generations
    INSERT INTO "ai_generations" ("id", "user_id", "type", "status", "model_name", "request_payload", "prompt_messages", "response_payload", "completed_at", "updated_at")
    VALUES (
        v_ai_gen_id,
        v_member_id,
        'MEAL_PLAN',
        'COMPLETED',
        'gemini-2.5-flash',
        '{"targetCalories":2000,"diet":"vegan"}'::jsonb,
        '[{"role":"user","content":"Gợi ý thực đơn thuần chay 1 ngày 2000 kcal"}]'::jsonb,
        '{"meals":[{"type":"BREAKFAST","name":"Phở Chay Nước Dùng Rau Củ"}]}'::jsonb,
        NOW(),
        NOW()
    )
    ON CONFLICT ("id") DO NOTHING;

    -- 37. content_moderation_jobs
    INSERT INTO "content_moderation_jobs" ("id", "user_id", "post_id", "comment_id", "content_version", "title", "content", "image_urls", "status", "result", "applied", "completed_at", "updated_at")
    VALUES (
        v_cm_job_id,
        v_admin_id,
        v_blog_post_id,
        NULL,
        1,
        '5 Món Chay Thanh Đạm Dễ Làm Trong 15 Phút',
        'Đậu hũ sốt nấm đông cô, canh rong biển đậu hũ non và salad rau củ.',
        ARRAY['https://placehold.co/800x600?text=Vegan+Meal'],
        'COMPLETED',
        '{"safe":true,"score":0.99}'::jsonb,
        TRUE,
        NOW(),
        NOW()
    )
    ON CONFLICT ("id") DO NOTHING;

    -- 38. reports
    IF NOT EXISTS (SELECT 1 FROM "reports" WHERE "reporter_id" = v_member_id AND "comment_id" = v_comment_id) THEN
        INSERT INTO "reports" ("reporter_id", "post_id", "comment_id", "reason", "status")
        VALUES (v_member_id, NULL, v_comment_id, 'Kiểm tra nội dung bình luận mẫu', 'RESOLVED');
    END IF;

    -- 39. notifications
    IF NOT EXISTS (SELECT 1 FROM "notifications" WHERE "user_id" = v_member_id) THEN
        INSERT INTO "notifications" ("user_id", "content", "is_read")
        VALUES (v_member_id, 'Chào mừng bạn đến với cộng đồng ăn chay Group6!', FALSE);
    END IF;

    -- 40. ai_logs
    IF NOT EXISTS (SELECT 1 FROM "ai_logs") THEN
        INSERT INTO "ai_logs" ("model_name", "action", "status", "error_feedback")
        VALUES ('gemini-2.5-flash', 'MEAL_PLAN_GENERATION', 'SUCCESS', NULL);
    END IF;

    -- 41. guest_quota
    INSERT INTO "guest_quota" ("guest_id", "quota_date", "used_count", "reservation_revision", "updated_at")
    VALUES ('ip:127.0.0.1', CURRENT_DATE, 1, 1, NOW())
    ON CONFLICT ("guest_id", "quota_date") DO NOTHING;

END $$;

COMMIT;
