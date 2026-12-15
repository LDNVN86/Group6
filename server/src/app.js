import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { requireAuth } from './middleware/auth.middleware.js';
import { errorHandler } from './middleware/error.middleware.js';
import { requireRole, ROLES } from './middleware/rbac.middleware.js';
import { isAdminMockMode } from './modules/admin/admin.auth.middleware.js';
import adminRouter from './modules/admin/admin.routes.js';
import aiRouter, { aiGenerationsRouter, aiLogsRouter, guestQuotasRouter } from './modules/ai/ai.routes.js';
import authRouter from './modules/auth/auth.routes.js';
import {
  createCategoryHandler,
  createDietTypeHandler,
  deleteCategoryHandler,
  deleteDietTypeHandler,
  listDietTypesHandler,
  updateCategoryHandler,
  updateDietTypeHandler,
} from './modules/categories/categories.controller.js';
import categoriesRouter from './modules/categories/categories.routes.js';
import interactionsRouter from './modules/interactions/interactions.routes.js';
import foodDiaryRouter from './modules/meal-plans/food-diary.routes.js';
import mealPlansRouter from './modules/meal-plans/meal-plans.routes.js';
import {
  getRecipeByIdHandler,
  getRecipeSuggestionsHandler,
  listIngredientsHandler,
  listRecipesHandler,
} from './modules/nutrition/nutrition.controller.js';
import notificationsRouter from './modules/notifications/notifications.routes.js';
import nutritionRouter from './modules/nutrition/nutrition.routes.js';
import postsRouter from './modules/posts/posts.routes.js';
import restaurantsRouter from './modules/restaurants/restaurants.routes.js';
import { createUploadRouter, createUploadsStatic } from './modules/uploads/uploads.routes.js';
import usersRouter from './modules/users/users.routes.js';
import workspaceRouter from './modules/workspace/workspace.routes.js';
import { sendError, sendSuccess } from './utils/response.js';

function createApiRouter() {
  const api = Router();

  // Health check endpoint
  api.get('/health', (_req, res) => {
    return sendSuccess(
      res,
      {
        status: 'ok',
        environment: env.NODE_ENV,
        databaseConfigured: Boolean(env.DATABASE_URL),
        timestamp: new Date().toISOString(),
      },
      'Group6 Backend API is running',
    );
  });

  // Domain module routes
  api.use('/auth', authRouter);
  api.use('/users', usersRouter);
  api.use('/categories', categoriesRouter);
  api.use('/nutrition', nutritionRouter);
  api.use('/meal-plans', mealPlansRouter);
  api.use('/food-diary', foodDiaryRouter);
  api.use('/ai', aiRouter);
  api.use('/ai-generations', aiGenerationsRouter);
  api.use('/ai-logs', aiLogsRouter);
  api.use('/guest-quotas', guestQuotasRouter);
  api.use('/posts', postsRouter);
  api.use('/restaurants', restaurantsRouter);
  api.use('/workspace', workspaceRouter);
  api.use('/notifications', notificationsRouter);
  api.use('/upload', createUploadRouter());
  api.use('/uploads', createUploadsStatic());
  api.use('/', interactionsRouter);

  // Exact api-spec.md top-level aliases
  api.get('/diet-types', listDietTypesHandler);
  if (isAdminMockMode()) {
    api.use('/admin', adminRouter);
  } else {
    api.post('/admin/categories', requireAuth, requireRole(ROLES.ADMIN), createCategoryHandler);
    api.patch('/admin/categories/:id', requireAuth, requireRole(ROLES.ADMIN), updateCategoryHandler);
    api.delete('/admin/categories/:id', requireAuth, requireRole(ROLES.ADMIN), deleteCategoryHandler);
    api.post('/admin/diet-types', requireAuth, requireRole(ROLES.ADMIN), createDietTypeHandler);
    api.patch('/admin/diet-types/:id', requireAuth, requireRole(ROLES.ADMIN), updateDietTypeHandler);
    api.delete('/admin/diet-types/:id', requireAuth, requireRole(ROLES.ADMIN), deleteDietTypeHandler);
    api.use('/admin', adminRouter);
  }

  api.get('/ingredients', listIngredientsHandler);
  api.get('/recipes', listRecipesHandler);
  api.get('/recipes/suggestions', getRecipeSuggestionsHandler);
  api.get('/recipes/:id', getRecipeByIdHandler);

  return api;
}

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    }),
  );
  app.use(['/api/auth/me', '/api/v1/auth/me'], express.json({ limit: '512kb' }));
  app.use(['/api/ai', '/api/v1/ai'], express.json({ limit: '15mb' }));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  const apiRouter = createApiRouter();
  app.use('/api/v1', apiRouter);
  app.use('/api', apiRouter);

  // 404 fallback
  app.use((_req, res) => {
    return sendError(res, 'Route not found', 404);
  });

  // Global error handler
  app.use(errorHandler);

  return app;
}
