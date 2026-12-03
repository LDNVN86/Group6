import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error.middleware.js';
import aiRouter from './modules/ai/ai.routes.js';
import authRouter from './modules/auth/auth.routes.js';
import categoriesRouter from './modules/categories/categories.routes.js';
import mealPlansRouter from './modules/meal-plans/meal-plans.routes.js';
import nutritionRouter from './modules/nutrition/nutrition.routes.js';
import postsRouter from './modules/posts/posts.routes.js';
import { sendError, sendSuccess } from './utils/response.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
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

  // Domain module routes (add new modules here as team members implement them)
  app.use('/api/auth', authRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/nutrition', nutritionRouter);
  app.use('/api/meal-plans', mealPlansRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/posts', postsRouter);

  // 404 fallback
  app.use((_req, res) => {
    return sendError(res, 'Route not found', 404);
  });

  // Global error handler
  app.use(errorHandler);

  return app;
}
