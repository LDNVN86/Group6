# ChayXanh — Project Dictionary

> A compact reference for the current codebase: architecture, how the two apps work, the feature map, and every API endpoint.
> Branch: `AdminFunctions` · Last updated: 2026-12-19

**How to read this file**

- API paths are shown relative to the API base. Both **`/api`** and **`/api/v1`** point to the same router.
- `:param` = path parameter, e.g. `/posts/:id` → `/posts/42`.
- Access: **P** public, **M** signed-in member (role 2), **A** Admin (role 1). "Owner/Admin" means the service checks ownership.
- Success responses use the envelope `{ success, message, data }`; failures use the same shape with `success: false` and an HTTP error status.

---

## 1. Architecture at a glance

```
Browser (React SPA, Vite :5173)
  │  fetch/Axios via apiClient  (baseURL "/api")
  │  access token in Authorization: Bearer <JWT>; refresh token in httpOnly cookie
  ▼
Vite dev proxy  /api → http://127.0.0.1:5000
  ▼
Express 5 API  (server/src/app.js)
  helmet → cors → JSON body parsers → router
  → requireAuth / optionalAuth → requireRole / requireAdminAccess
  → Zod validation → guest quota / upload middleware → controller → service
  ▼
Prisma ORM → PostgreSQL (41 tables)
  ├─ local uploads folder: server/uploads + static GET /api/uploads/...
  └─ Gemini API (optional; deterministic fallback when unavailable)
```

### Technology stack

| Layer | Main technologies | Role |
|---|---|---|
| Front end | React 19, Vite 6, React Router 7, Bootstrap 5 + Bootstrap Icons, Axios, Leaflet/OSM, react-hook-form + Zod | SPA, pages, forms, maps, client-side validation |
| Back end | Node.js ESM, Express 5 | REST JSON API |
| Database | PostgreSQL + Prisma 6 | 41 application tables, relations, constraints |
| Auth | JWT access token, refresh cookie, bcrypt, role-based access | Member/Admin separation |
| AI | Google Gemini (optional) + fallback, deterministic meal planner | Chat, meal plan, video summary, moderation metrics |
| Upload | multer + express.static | Images/videos in `server/uploads`, served by `/api/uploads/...` |
| Tests | `node --test` (server tests) | API/unit checks |

### Folders

```
client/src/
  pages/           route-level screens (Home, Recipes, Community, Journal, Profile, Restaurants, IngredientDictionary, admin/, auth/)
  routes/          AppRoutes.jsx (all client routes), RouteAccessibility.jsx (page titles)
  components/      layout (Header, Footer, SiteLayout), common components
  features/        domain UI: admin, aiHistory, auth, chat, community, diet, foodSwap,
                   home, journal, mealPlan, profile, recipes, restaurants, videoRecipeSummary
  services/        API clients (apiClient.js, authService.js, communityService.js, …)
  context/         DatabaseProvider (global catalog/user/session data), databaseContext
  hooks/           shared hooks (useDatabase, etc.)
  utils/           formatters, recipe filters/calculator, journal helpers, session, syncEvents
  assets/          styles, images

server/src/
  app.js           createApp(): middleware + mounts all route modules
  server.js        starts HTTP server
  config/          env.js (Zod-validated env), prisma.js
  middleware/      auth, rbac, guestQuota, upload, error
  modules/
    auth/ users/ nutrition/ categories/ meal-plans/ workspace/
    posts/ interactions/ restaurants/ notifications/ uploads/ ai/ admin/
  utils/           response helpers (sendSuccess/sendError), etc.
  worker.js        background-worker placeholder (jobs not enabled yet)

server/prisma/
  schema.prisma    41-table data model
  seed.js          base seed
  seed.full.js     full reset + 10 rows/table (npm run db:reseed)
  backups/         JSON backups written before a reseed (git-ignored)

docs/              API specs, business rules, presentation notes
```

### How a request works

1. **Front end:** a page is lazy-loaded from `client/src/routes/AppRoutes.jsx`. Its components call domain services (`client/src/services/*`), which use `apiClient` (Axios, base URL `/api`, `withCredentials`).
2. **Auth header:** the request interceptor adds `Authorization: Bearer <accessToken>` from session storage. A 401 on a protected call triggers `POST /auth/refresh` once, then retries.
3. **Back end:** `app.js` mounts the same router at `/api` and `/api/v1`. The module router picks a route; middleware checks auth, role, input schema, quota, uploads; the controller calls the service.
4. **Data:** services use Prisma (or raw SQL for AI metric aggregation) against PostgreSQL. Shared response helpers wrap the result.
5. **Response:** the Axios response interceptor unwraps the envelope; components update state; admin actions emit `syncEvents` so open tabs refresh their data.

### Auth, roles, and access rules

| Actor | Login | Access |
|---|---|---|
| Guest | none | Public reads, AI chat / meal-plan preview (daily guest quota) |
| Member | `role = 2` | All member routes, AI features, personal journal/profile, posting, voting, reporting |
| Admin | `role = 1` | `/admin/*` plus all member features |

- `requireAuth` verifies the JWT; `optionalAuth` allows both guests and members.
- `requireRole(ROLES.ADMIN)` / `requireAdminAccess` guard admin routes.
- **Guest AI quota:** 3 uses/day per IP, shared by chat and meal-plan preview, reset at midnight Vietnam time (`guest_quota` table).
- **Upload limits:** media type/size validation in `upload.middleware.js`; images and videos are stored under `server/uploads/`.
- **Error handling:** services throw `AppError(message, statusCode)`; the error middleware formats it.

### Data model — 41 tables in groups

| Group | Tables |
|---|---|
| Users & auth | `users`, `password_reset_otps`, `password_reset_tokens` |
| Health & nutrition | `diet_types`, `health_profiles`, `health_histories`, `user_allergies`, `profile_preferences`, `ingredients`, `ingredient_details`, `ingredient_images`, `liquid_ingredient_densities`, `ingredient_alternatives`, `recipes`, `recipe_ingredients` |
| Meal planning & journal | `meal_plans`, `meal_plan_details`, `food_diaries`, `diary_nutrients` |
| Community | `posts`, `blogs`, `videos`, `post_categories`, `post_attachments`, `comments`, `post_votes`, `reports`, `content_moderation_jobs`, `notifications` |
| Restaurants | `restaurants`, `restaurant_details`, `restaurant_recipes`, `restaurant_menu_prices`, `restaurant_reviews` |
| AI & quota | `ai_generations`, `ai_logs`, `ingredient_lookup_jobs`, `video_recipe_summary_jobs`, `video_recipe_summaries`, `guest_quota` |

- `posts.post_type` is `BLOG` or `VIDEO`; the body lives in `blogs` or `videos`. `post_attachments` holds uploaded media references.
- `post_votes` has a composite primary key `(user_id, post_id)` — one vote per user per post.
- `content_moderation_jobs` stores AI flags and the admin review decision (`result.review.status` = `APPROVED` / `REMOVED` / `ESCALATED`).
- `ai_logs` is the source for AI monitoring KPIs (`latency_ms`, `accuracy_score`, `status`, `action`, `model_name`).

### Backend modules — what each owns

| Module | Responsibility | Main service helpers |
|---|---|---|
| `auth` | Register, login, refresh, logout, password recovery (OTP → reset token), profile/weights, change password | `register`, `login`, `refresh`, `getMe`, `updateMe`, `recordWeight`, `forgotPassword`, `verifyPasswordResetOtp`, `resetPassword` |
| `users` | Full “me” profile, health profile, preferences, allergies | `getMyFullProfile`, `updateMyHealthProfile`, `updateMyPreferences`, `replaceMyAllergies` |
| `categories` | Recipe/post categories and diet types (public read, admin write) | `listCategories`, `createCategory`, `listDietTypes`, … |
| `nutrition` | Ingredient & recipe catalog, recipe suggestions, health-profile/BMI | `calculateBmi`, `listIngredients`, `listRecipes`, `getRecipeById`, `getRecipeContentSuggestions`, `getHealthProfile`, `upsertHealthProfile` |
| `meal-plans` | Weekly meal-plan CRUD/generation and food diary | `listUserMealPlans`, `generateWeeklyMealPlan`, `createMealPlan`, `updateMealPlan`; diary routes |
| `workspace` | Aggregated member workspace: catalog, journal, weekly plan, apply AI plan, restaurant proposals/reviews | `getJournal`, `addDiaryEntry`, `deleteDiaryEntry`, `setMealPlan`, `applyAiMealPlan`, `recordPlanToDiary`, `suggestRestaurant` |
| `posts` | Blog/video posts, trending/related, attachments, my-post stats | `listPosts`, `getTrendingPosts`, `getRelatedPosts`, `createPost`, `updatePost`, `deletePost`, `addPostAttachment` |
| `interactions` | Comments, votes, reports (mounted at API root) | `listPostComments`, `createComment`, `togglePostVote`, `createReport`, `cancelMyReport` |
| `restaurants` | Restaurant discovery/map data, dish suggestions, reviews, rating recalculation | `calculateHaversineKm`, `findNearbyRestaurants`, `suggestRestaurantsByFood`, `createRestaurantReview` |
| `notifications` | In-app notifications: list, unread count, mark read, delete | (inline Prisma in routes) |
| `uploads` | Post-media upload endpoint (`/upload/post-media`) and static media serving (`/uploads/...`) | `createUploadRouter`, `createUploadsStatic` |
| `ai` | Chatbot, weekly meal planner, video summary, generations/logs/quota, AI metric aggregation | `chatWithNutritionAi`, `getQuotaStatus`, `ai.metrics.queryAiMetrics`, `aggregateAiLogsInMemory`, `ai.mealPlanner`, `ai.media` |
| `admin` | Dashboard, members/posts/comments/categories/diet-types CRUD, AI moderation, AI monitor, AI models/generations, reports | `getDashboardOverview`, `reviewModerationJob`, `getAiMonitorMetrics`, `interveneAi`, … |

**Shared calculation helpers**

- `calculateBmi` — BMI = weight / height² and category.
- `suggestedTargets` / `splitPortion` — daily calorie targets and meal energy split for the planner.
- `weekRangeOf` — Monday–Sunday week range in Vietnam time.
- `calculateHaversineKm` — distance between coordinates for restaurant nearby search.
- `computeDishMatchScore` / `computeRatingBreakdown` — dish search relevance and review star distribution.
- `scoreRelatedPost` — related-post scoring (shared categories, same author/type, votes, comments).
- `queryAiMetrics` — SQL aggregation of `ai_logs` (totals, rates, avg & p95 latency, accuracy); `aggregateAiLogsInMemory` mirrors it for tests.
- `isAdminAuditLog` / `featureOfAction` — normalise/exclude admin audit rows and group AI actions into features.

### Front-end — pages and feature map

| Route | Page | What it does |
|---|---|---|
| `/` | `Home` | Landing page, feature links, diet/CTA entry points |
| `/cong-thuc` | `Recipes` | Recipe list/search/filter, recipe detail, ingredients, instructions |
| `/tu-dien-chay` | `IngredientDictionary` | Ingredient catalog + search/category filters + detail dialog. Tabs: **Từ Điển Nguyên Liệu** and **Bảng Đổi Món Chay** (`?tab=swap`) |
| `/doi-mon-chay` | redirect | Redirects to `/tu-dien-chay?tab=swap` |
| `/quan-chay` | `Restaurants` | Map/list of approved restaurants, nearby search, filters, dish suggestions, reviews, proposal form |
| `/cong-dong` | `Community` | Two post forms (Blog/Image and Video), feed, post detail, comments, votes, reports |
| `/nhat-ky` | `Journal` | Weekly journal, diary entries, meal plan, nutrition targets |
| `/ho-so` | `Profile` | Health profile/BMI, preferences/goals, allergies, weight history (and avatar/account settings) |
| `/dang-nhap`, `/dang-ky` | `Login`, `Register` | Authentication forms |
| `/quen-mat-khau`, `/dat-lai-mat-khau` | `ForgotPassword`, `ResetPassword` | OTP-based password recovery |
| `/admin` | `AdminPortal` | Admin dashboard with `?tab=` — dashboard, members, posts, comments, categories, diet-types, ai-moderation, ai-monitor, ai-management, reports |
| `/admin/ai` | redirect | Redirects to `/admin?tab=ai-management` |
| `*` | redirect | Unknown path → `/` |

**Major front-end feature folders**

- `features/community` — `BlogPostComposer`, `VideoPostComposer`, post cards, comments, votes, report UI.
- `features/chat` — floating AI chat widget, quota display, chat history, image/photo features were removed with the scanner.
- `features/aiHistory` — `AiGenerationHistory` (member's AI chat/meal-plan history).
- `features/mealPlan` — weekly meal-plan dialog and preview.
- `features/videoRecipeSummary` — AI recipe summary card for community videos.
- `features/profile`, `features/journal`, `features/recipes`, `features/restaurants`, `features/diet` — domain UIs and validation.
- `features/foodSwap` — swap table panel inside the ingredient dictionary.
- `features/admin` — admin tabs/components, `AdminSidebar`, AI metrics bar/model cards, moderation table, etc.
- `features/auth`, `features/home` — auth forms and landing sections.

**Front-end services**

| Service | Talks to |
|---|---|
| `apiClient.js` | Axios instance: `/api` base, bearer token, refresh-on-401, unwraps envelope |
| `authService.js` | Auth endpoints (login/register/refresh/logout/me/password) |
| `communityService.js` | Posts, comments, votes, reports |
| `workspaceService.js` | Workspace journal, weekly plan, profile, restaurant proposals |
| `recipeService.js` | Ingredients, recipes, suggestions |
| `mealPlanService.js` | Weekly meal plans |
| `notificationService.js` | Notifications |
| `placeService.js` | Restaurants, nearby, reviews, cities |
| `aiApi.js` | AI chat, quota, AI logs/statistics |
| `aiGenerationApi.js` | `/ai-generations` history |
| `videoRecipeSummaryApi.js` | Video summary API |
| `adminService.js` | All `/admin/*` endpoints (dashboard, CRUD, moderation, AI metrics, diet types, …) |
| `googleHealth.js` | Optional Google Health integration (external, not core flow) |

### How to run

| Command (in folder) | Effect |
|---|---|
| `client: npm run dev` | Vite dev server at `http://localhost:5173`, proxies `/api` → `http://127.0.0.1:5000` |
| `client: npm run build` | Production build into `client/dist` |
| `server: npm run dev` / `npm start` | Express API (default port 5000) |
| `server: npm test` | Node test suite |
| `server: npm run prisma:generate` | Generate Prisma client |
| `server: npm run prisma:push` | Push schema to database |
| `server: npm run db:seed` | Base seed (`seed.js`) |
| `server: npm run db:reseed` | **Full reset** (`seed.full.js`): backup, truncate all tables, seed 10 rows/table; users' password `123456` |
| `server: npm run worker` | Background-worker entry point (currently a placeholder) |

---

## 2. Feature dictionary

| Feature | Where | How it works |
|---|---|---|
| **Authentication** | FE auth pages/services; BE `auth` | Register → bcrypt password hash, role 2, ACTIVE. Login → JWT access token + httpOnly refresh cookie. Refresh rotates the token. Logout clears/revokes. Password recovery = email OTP → one-time reset token → new password. |
| **Profile & health** | `/ho-so`, `users`, `nutrition` | Health profile stores height/weight/diet type/goal; BMI computed from height/weight; preferences store calorie/macro targets; allergies stored in `user_allergies`. Weight changes append `health_histories`. |
| **Ingredient dictionary** | `/tu-dien-chay` | Public `GET /ingredients` returns ingredients with details; client filters by name/category; detail dialog shows origin, plant/animal badge, nutrition and usage. |
| **Food swap** | `?tab=swap` in dictionary; `features/foodSwap` | Shows `ingredient_alternatives` (e.g. beef → mushroom/tofu) and a searchable swap table. Old `/doi-mon-chay` redirects here. |
| **Recipes** | `/cong-thuc`, `nutrition` | List/search recipes by name/category/diet, get recipe details with ingredients and steps; suggestions by available ingredients. |
| **Restaurant discovery** | `/quan-chay`, `restaurants` | Public approved restaurants; filter city/diet; nearby sorted by Haversine distance; dish-based suggestion; detail with menu/best-sellers/related; members write reviews; rating recalculated after each review. |
| **Community posts** | `/cong-dong`, `posts` | Member posts BLOG (title/content + images/categories) or VIDEO (video URL, thumbnail, duration, transcript). New posts are immediately `PUBLISHED`. Trending, related, my-posts/stats, update/soft-delete; attachments add/delete. |
| **Video AI summary** | Community video card; `POST /ai/video-summary` | Member sends a postId. Server reads the post video (YouTube URL or local uploaded video), asks Gemini for title/transcript/ingredients/steps; requires login. |
| **Comments** | Community post detail; `interactions` | Members add comments on PUBLISHED posts; owner or Admin edits/deletes (soft delete → `DELETED`). Public list shows ACTIVE comments. |
| **Votes** | Community; `interactions` | One vote per user per post: `UPVOTE` or `DOWNVOTE`. Calling the vote endpoint toggles: same → remove, other → switch. Score = up − down. |
| **Reports** | Community + `/admin?tab=reports` | Member reports a post or comment with reason (one target only); cannot duplicate a PENDING report. Admin reviews, changes status and may act on target (hide/delete/suspend); member may withdraw own PENDING report. |
| **Notifications** | Header bell, `/nhat-ky` etc. | Created for interactions (e.g. new comment/vote on your post); member lists, marks one/all read, deletes. |
| **AI chatbot** | Floating ChatBox; `POST /ai/chat` | Sends message + recent history + dietary context. Calls Gemini if configured; fallback response on failure. Always returns disclaimer; each call logged to `ai_logs`. Guests get shared daily quota (3/day/IP); members unlimited. |
| **AI weekly meal plan** | MealPlan dialog/`/ai/meal-planner/generate` | Inputs: height/weight/age/goal/activity/allergies/pantry. Deterministic planner filters by diet/allergies, distributes calories across meals, uses available/seasonal ingredients; returns 7-day preview. |
| **Journal & meal planning** | `/nhat-ky`, `workspace`, `meal-plans` | View today's diary and weekly plan; add/delete manual diary entries; set a meal for a date; record plan to diary; apply saved AI plan; auto-copies due plan meals into diary (plan_key unique). |
| **Uploads** | Post composer; `uploads` | `POST /upload/post-media` (multipart, auth) validates and stores images/videos; returns URLs. `GET /api/uploads/...` serves files statically (supports range for video). |
| **Admin dashboard** | `/admin?tab=dashboard` | Aggregated counts/charts: members, posts, categories, pending moderation jobs, AI metrics. |
| **Admin members** | `/admin?tab=members` | List/filter/get/create/update members; change status; soft-delete; restore (restores prior post/comment states). |
| **Admin content** | `/admin?tab=posts`, `comments` | Admin can view any post/comment, create/edit/delete, change status; promote a video to **Expert Clip** by updating video transcript metadata (`isExpertVerified`, `expertName`, `expertRole`). |
| **Admin categories & diet types** | `/admin?tab=categories`, `diet-types` | CRUD categories/diet types. Delete is blocked (409) if referenced by posts/recipes/restaurants/health profiles. Usage counts shown in UI. |
| **AI Moderation** | `/admin?tab=ai-moderation` | Queue of `content_moderation_jobs` (AI-flagged post/comment). Admin decision: **APPROVE** restores content, **REMOVE** hides content, **ESCALATE** leaves content unchanged. Decision also writes accuracy label to the linked `ai_logs` row and an admin audit log. |
| **AI Monitoring** | `/admin?tab=ai-monitor` | SQL-driven KPIs from `ai_logs`: total requests, success/warning/error rates, average + **p95** latency, accuracy (with sample count), broken down by model and filters (date, feature, model). |
| **AI Management** | `/admin?tab=ai-management` | Sub-tabs: AI logs, stats, manual intervention (view/reset guest quota). Admin actions are logged as `ADMIN_*` audit rows and excluded from AI KPI. AI model list is derived from logs (model create/update/delete endpoints return 501). |
| **System health** | `/admin/system-health` | Reports API/database health information. |
| **Diet selection** | `features/diet`, global context | Chosen diet type (diet_type_id) is kept in context and passed to recipes/AI/scan-related calls. |
| **Global catalog** | `DatabaseProvider` + `GET /workspace/catalog` | Loads categories, diets, ingredients, swaps, recipes and current user once for many screens; admin actions emit `syncEvents` to refresh. |

**Current behavior notes**

- Member posts are `PUBLISHED` immediately; admin review is post-moderation (no pre-approval queue).
- `content_moderation_jobs` are currently created through the admin API; there is no automatic background worker flagging every new post.
- `/admin/ai-models` create/update/delete return **501** — the model list is read-only/derived from AI logs.
- The `/kiem-tra-mon` Food Scanner page and its endpoints were removed. Some legacy `FOOD_SCAN` records may still exist in `ai_logs`/enums.

---

## 3. Endpoint dictionary

### 3.1 System, static files, and top-level aliases

| Method | Path (under `/api`) | Access | Purpose |
|---|---|---|---|
| GET | `/health` | P | API health/status, environment, databaseConfigured, timestamp |
| GET | `/uploads/*` | P | Static uploaded media (images/videos; supports Range) |
| GET | `/diet-types` | P | Alias of `GET /categories/diet-types` |
| GET | `/ingredients` | P | Alias of `GET /nutrition/ingredients` |
| GET | `/recipes` | P | Alias of `GET /nutrition/recipes` |
| GET | `/recipes/suggestions` | P | Alias of `GET /nutrition/recipes/suggestions` |
| GET | `/recipes/:id` | P | Alias of `GET /nutrition/recipes/:id` |

### 3.2 Authentication — `/auth`

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | P | Create a member account |
| POST | `/auth/login` | P | Authenticate; return user + access token, set refresh cookie |
| POST | `/auth/refresh` | P | Exchange refresh cookie for a new access token |
| POST | `/auth/forgot-password/otp` | P | Send 6-digit reset OTP to email |
| POST | `/auth/forgot-password` | P | Alias of the OTP request |
| POST | `/auth/verify-password-reset-otp` | P | Verify OTP → issue one-time reset token |
| POST | `/auth/reset-password` | P | Set new password with reset token |
| GET | `/auth/me` | M | Current user/session profile |
| PATCH | `/auth/me` | M | Update personal profile fields |
| PUT | `/auth/me` | M | Alias of PATCH `/auth/me` |
| POST | `/auth/me/weight` | M | Record weight; appends health history/BMI |
| GET | `/auth/me/health-history` | M | List weight/BMI history |
| POST | `/auth/change-password` | M | Change password (requires current password) |
| POST | `/auth/logout` | P/M | Clear session and revoke refresh token |

### 3.3 Users — `/users`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/users/me` | M | Full current profile (health profile, preferences, allergies) |
| PUT | `/users/me/health-profile` | M | Create/update health profile |
| PUT | `/users/me/preferences` | M | Update calorie/macro goal preferences |
| PUT | `/users/me/allergies` | M | Replace the user's allergy list |

### 3.4 Categories & diet types — `/categories`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/categories/diet-types` | P | List diet types |
| POST | `/categories/diet-types` | A | Create diet type |
| PATCH | `/categories/diet-types/:id` | A | Update diet type |
| DELETE | `/categories/diet-types/:id` | A | Delete diet type (blocked 409 if in use) |
| GET | `/categories` | P | List recipe/post categories |
| POST | `/categories` | A | Create category |
| PATCH | `/categories/:id` | A | Update category |
| DELETE | `/categories/:id` | A | Delete category (blocked 409 if in use) |

### 3.5 Nutrition — `/nutrition`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/nutrition/ingredients` | P | List/search ingredients (same as `/ingredients`) |
| GET | `/nutrition/recipes` | P | List/search recipes (same as `/recipes`) |
| GET | `/nutrition/recipes/suggestions` | P | Suggest recipes from available ingredients |
| GET | `/nutrition/recipes/:id` | P | Recipe detail with ingredients/instructions |
| GET | `/nutrition/health-profile` | M | Current user's health profile + BMI |
| PUT | `/nutrition/health-profile` | M | Upsert health profile (same feature as `/users/me/health-profile`) |

### 3.6 Meal plans — `/meal-plans`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/meal-plans` | M | List current user's weekly meal plans |
| POST | `/meal-plans/generate` | M | Generate a 7-day plan (member generator) |
| POST | `/meal-plans` | M | Create a meal plan manually |
| GET | `/meal-plans/:id` | M | Get one plan with details |
| PUT | `/meal-plans/:id` | M | Update a plan |
| DELETE | `/meal-plans/:id` | M | Delete a plan |

### 3.7 Food diary — `/food-diary`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/food-diary` | M | List diary entries (`?date=YYYY-MM-DD` optional) |
| POST | `/food-diary` | M | Add a diary entry (today only) with optional nutrients |

### 3.8 AI — `/ai`, `/ai-generations`, `/ai-logs`, `/guest-quotas`

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/ai/chat` | P/M | AI nutrition chat (guest quota applies) |
| GET | `/ai/chat/quota` | P/M | Current quota status |
| GET | `/ai/chat/usage` | P/M | Alias of quota status |
| GET | `/ai/quota` | P/M | Alias of quota status |
| POST | `/ai/meal-planner/generate` | P/M | Weekly meal-plan preview with BMI/goal/allergies/pantry (guest quota) |
| GET | `/ai/chat/history` | M | Member's chat history |
| POST | `/ai/meal-plans/generate` | M | AI meal-plan generation (same handler as `/meal-plans/generate`) |
| POST | `/ai/video-summary` | M | Summarise a community video into recipe JSON (title/transcript/ingredients/steps) |
| GET | `/ai-generations` | M | List current user's AI generations |
| GET | `/ai-generations/:id` | M | Get one AI generation |
| GET | `/ai-logs` | A | Paginated AI execution/audit logs |
| GET | `/ai-logs/stats` | A | Aggregated AI log statistics |
| GET | `/guest-quotas/:guestId` | A | Inspect a guest's current quota |
| DELETE | `/guest-quotas/:guestId` | A | Reset a guest's quota |

### 3.9 Posts — `/posts`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/posts/trending` | P | Trending published posts |
| GET | `/posts` | P | List/filter posts (type, category, author, search, pagination) |
| GET | `/posts/me/stats` | M | Current user's post statistics |
| GET | `/posts/me` | M | Current user's posts (optionally by status) |
| GET | `/posts/:id/related` | P | Related posts |
| GET | `/posts/:id` | P | Post detail (with comments/categories/video/blog) |
| POST | `/posts` | M | Create BLOG or VIDEO post (publishes immediately) |
| PUT | `/posts/:id` | M (owner) / A | Update post |
| DELETE | `/posts/:id` | M (owner) / A | Soft-delete post |
| POST | `/posts/:id/attachments` | M (owner) / A | Add attachment record |
| DELETE | `/posts/:id/attachments/:attachmentId` | M (owner) / A | Remove attachment |

### 3.10 Restaurants — `/restaurants`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/restaurants` | P | List approved restaurants with filters |
| GET | `/restaurants/cities` | P | City list + counts |
| GET | `/restaurants/nearby` | P | Approved restaurants near lat/lng, sorted by distance |
| GET | `/restaurants/suggest` | P | Dish-based restaurant suggestions (`food=...`) |
| GET | `/restaurants/:id` | P | Restaurant detail (menu, best-sellers, related) |
| GET | `/restaurants/:id/reviews` | P | Reviews list/filter/sort + rating breakdown |
| POST | `/restaurants/:id/reviews` | M | Create review (stars 1–5, content) |
| PUT | `/restaurants/:id/reviews/:reviewId` | M (owner) / A | Update review |
| DELETE | `/restaurants/:id/reviews/:reviewId` | M (owner) / A | Delete review; recalculate rating |

### 3.11 Interactions — directly at API root

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/comments/me` | M | Current user's comments |
| GET | `/posts/:postId/comments` | P | Comments of a post |
| POST | `/posts/:postId/comments` | M | Add comment to a post |
| PUT | `/comments/:id` | M (owner) / A | Edit comment |
| DELETE | `/comments/:id` | M (owner) / A | Soft-delete comment |
| GET | `/votes/me` | M | Posts the current user voted on |
| GET | `/posts/:postId/votes` | P | Vote summary for a post |
| GET | `/posts/:postId/vote/me` | M | Current user's vote on a post |
| POST | `/posts/:postId/vote` | M | Toggle UPVOTE/DOWNVOTE (same=remove, different=switch) |
| GET | `/reports/me` | M | Current user's reports (`?status=...`) |
| POST | `/reports` | M | Create report (one of post_id/comment_id, reason) |
| DELETE | `/reports/:id` | M (reporter) | Withdraw a PENDING report |

### 3.12 Workspace — `/workspace`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/workspace/catalog` | P | Global catalog (categories, diets, ingredients, swaps, recipes) |
| GET | `/workspace/mine` | M | Current user's posts for workspace |
| GET | `/workspace/moderation-jobs` | M | Current user's moderation-job history |
| GET | `/workspace/journal` | M | Aggregated journal: diary, weekly plan, targets |
| PATCH | `/workspace/profile` | M | Update profile from workspace view |
| POST | `/workspace/diary` | M | Add diary entry |
| DELETE | `/workspace/diary/:id` | M (owner, manual only) | Delete a manual diary entry |
| PUT | `/workspace/plan` | M | Set a meal in the weekly plan |
| POST | `/workspace/plan/apply-ai` | M | Apply a saved AI meal-plan generation |
| POST | `/workspace/plan/record` | M | Copy a planned meal into the diary |
| POST | `/workspace/restaurants` | M | Propose a restaurant (saved APPROVED, source=proposal) |
| POST | `/workspace/restaurants/:id/reviews` | M | Add a restaurant review |

### 3.13 Notifications — `/notifications`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/notifications` | M | List current user's notifications + unreadCount |
| PATCH | `/notifications/read-all` | M | Mark all as read |
| PATCH | `/notifications/:id/read` | M | Mark one as read |
| DELETE | `/notifications/:id` | M | Delete one notification |

### 3.14 Upload — `/upload`

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/upload/post-media` | M | Upload images/videos (`multipart/form-data`) for posts; returns `{ files: [{url,type,name,mimeType,size}] }` |

### 3.15 Admin — `/admin` (all endpoints require Admin role)

**Session, dashboard, health**

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/me` | Admin session info |
| GET | `/admin/dashboard` | Dashboard overview/charts |
| GET | `/admin/dashboard/stats` | Same dashboard data |
| GET | `/admin/system-health` | System health data |

**Members**

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/members` | List/search members |
| POST | `/admin/members` | Create member |
| GET | `/admin/members/filter` | Filtered member list |
| GET | `/admin/members/:id` | Member detail |
| GET | `/admin/members/:id/posts` | Member's posts |
| PATCH | `/admin/members/:id` | Update member |
| PATCH | `/admin/members/:id/status` | Change member status |
| DELETE | `/admin/members/:id` | Soft-delete member |
| POST | `/admin/members/:id/restore` | Restore deleted member |

**Posts**

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/posts` | List all posts |
| POST | `/admin/posts` | Create post as admin |
| GET | `/admin/posts/filter` | Advanced post filter |
| GET | `/admin/posts/:id` | Post detail |
| PATCH | `/admin/posts/:id` | Update post |
| PATCH | `/admin/posts/:id/status` | Change post status (PUBLISHED/HIDDEN/…) |
| DELETE | `/admin/posts/:id` | Delete post |

**Comments**

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/comments` | List all comments |
| POST | `/admin/comments` | Create comment as admin |
| GET | `/admin/comments/filter` | Filtered comments |
| GET | `/admin/comments/:id` | Comment detail |
| PATCH | `/admin/comments/:id` | Update comment |
| PATCH | `/admin/comments/:id/status` | Change comment status |
| DELETE | `/admin/comments/:id` | Delete comment |

**Categories and diet types**

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/categories` | List categories with usage counts |
| POST | `/admin/categories` | Create category |
| GET | `/admin/categories/:id` | Category detail |
| PATCH | `/admin/categories/:id` | Update category |
| DELETE | `/admin/categories/:id` | Delete category (409 if in use) |
| GET | `/admin/diet-types` | List diet types with usage counts |
| POST | `/admin/diet-types` | Create diet type |
| GET | `/admin/diet-types/:id` | Diet type detail |
| PATCH | `/admin/diet-types/:id` | Update diet type |
| DELETE | `/admin/diet-types/:id` | Delete diet type (409 if in use) |

**AI moderation**

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/ai-moderation` | List moderation jobs (queue/history) |
| POST | `/admin/ai-moderation` | Create a moderation job (flag content) |
| GET | `/admin/ai-moderation/:id` | Moderation-job detail |
| PATCH | `/admin/ai-moderation/:id/review` | Review decision: APPROVE / REMOVE / ESCALATE |
| DELETE | `/admin/ai-moderation/:id` | Delete moderation job |
| POST | `/admin/ai/intervene` | Record a manual AI intervention |

**AI monitor**

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/ai-monitor/metrics` | KPI summary + per-model metrics (avg & p95 latency, accuracy, rates) |
| GET | `/admin/ai-monitor/logs` | List/filter AI logs |
| POST | `/admin/ai-monitor/logs` | Create AI log |
| GET | `/admin/ai-monitor/logs/:id` | AI log detail |
| PATCH | `/admin/ai-monitor/logs/:id` | Update AI log |
| DELETE | `/admin/ai-monitor/logs/:id` | Delete AI log |

**AI models and generations**

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/ai-models` | Model list derived from AI logs/metrics |
| POST | `/admin/ai-models` | 501 — model configuration is not persisted |
| GET | `/admin/ai-models/:id` | Model detail |
| PATCH | `/admin/ai-models/:id` | 501 — not persisted |
| DELETE | `/admin/ai-models/:id` | 501 — not persisted |
| GET | `/admin/ai-generations` | List all AI generations |
| DELETE | `/admin/ai-generations/:id` | Delete an AI generation |

**Violation reports**

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/reports` | List/filter reports |
| POST | `/admin/reports` | Create report |
| GET | `/admin/reports/:id` | Report detail |
| PATCH | `/admin/reports/:id` | Update report status/resolution action |
| DELETE | `/admin/reports/:id` | Delete report |

---

## 4. Metrics you may see in the UI

- **Total requests:** count of AI execution logs with status `SUCCESS`, `WARNING`, `ERROR`, or legacy `FAILED`; excludes `kind = 'ADMIN'` audit rows, `ADMIN_*` actions and `RESOLVED_BY_ADMIN`.
- **Success / warning / error rate:** each count divided by total, ×100. `ERROR` + `FAILED` count as errors.
- **Average latency:** `AVG(latency_ms)` over execution logs with non-null latency.
- **p95 latency:** `percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms)` — 95% of requests are at or below this value; it measures the slow tail. Null when there are no latency samples (shown as “—”).
- **Accuracy:** average `accuracy_score` ×100 over non-null samples; UI also shows the sample count. An admin **REMOVE** decision writes `accuracy_score = 1` to the linked AI log; **APPROVE/restore** writes `0`.
- **By model:** the same metrics grouped by `model_name`; filters include date range, feature/action and model name.

---

## 5. Short glossary

| Term | Meaning |
|---|---|
| SPA | Single-page app; React Router changes views without full page reload |
| JWT | Signed access token sent in `Authorization: Bearer …` |
| Refresh cookie | httpOnly cookie used to get a new access token |
| Middleware | Express function that runs before a controller (auth, validation, quota, upload) |
| Service | Server function that contains business logic and calls Prisma |
| Prisma | ORM; `schema.prisma` defines the 41 tables and relations |
| Zod | Schema validation for request bodies/queries |
| Envelope | Standard response `{ success, message, data }` |
| Guest quota | Free AI trial limit for unauthenticated visitors (3/day by IP) |
| AI moderation job | `content_moderation_job`: AI-flagged content awaiting Admin decision |
| Expert Clip | Community video promoted/verified by Admin (`isExpertVerified` in video transcript metadata) |
| p95 | 95th percentile latency — a tail-latency threshold, not an average or success rate |
| Seed | Script that fills the database with sample data (`db:seed` / `db:reseed`) |
| `syncEvents` | Browser event/broadcast channel used to refresh UI across components/tabs after mutations |
