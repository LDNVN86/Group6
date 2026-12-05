import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import {
  createRestaurantReviewHandler,
  getNearbyRestaurantsHandler,
  getRestaurantByIdHandler,
  listRestaurantsHandler,
  suggestRestaurantsHandler,
} from './restaurants.controller.js';

const restaurantsRouter = Router();

// Public discovery routes (REQ-USR-05, REQ-USR-06) — static paths must stay above /:id
restaurantsRouter.get('/', listRestaurantsHandler);
restaurantsRouter.get('/nearby', getNearbyRestaurantsHandler);
restaurantsRouter.get('/suggest', suggestRestaurantsHandler);
restaurantsRouter.get('/:id', getRestaurantByIdHandler);

// Authenticated review route
restaurantsRouter.post('/:id/reviews', requireAuth, createRestaurantReviewHandler);

export default restaurantsRouter;
