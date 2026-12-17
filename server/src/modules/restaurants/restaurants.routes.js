import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import {
  createRestaurantReviewHandler,
  deleteRestaurantReviewHandler,
  getNearbyRestaurantsHandler,
  getRestaurantByIdHandler,
  listRestaurantCitiesHandler,
  listRestaurantReviewsHandler,
  listRestaurantsHandler,
  suggestRestaurantsHandler,
  updateRestaurantReviewHandler,
} from './restaurants.controller.js';

const restaurantsRouter = Router();

// Public discovery routes (REQ-USR-05, REQ-USR-06) — static paths must stay above /:id
restaurantsRouter.get('/', listRestaurantsHandler);
restaurantsRouter.get('/cities', listRestaurantCitiesHandler);
restaurantsRouter.get('/nearby', getNearbyRestaurantsHandler);
restaurantsRouter.get('/suggest', suggestRestaurantsHandler);
restaurantsRouter.get('/:id', getRestaurantByIdHandler);
restaurantsRouter.get('/:id/reviews', listRestaurantReviewsHandler);

// Authenticated review routes
restaurantsRouter.post('/:id/reviews', requireAuth, createRestaurantReviewHandler);
restaurantsRouter.put('/:id/reviews/:reviewId', requireAuth, updateRestaurantReviewHandler);
restaurantsRouter.delete('/:id/reviews/:reviewId', requireAuth, deleteRestaurantReviewHandler);

export default restaurantsRouter;
