import { sendSuccess } from '../../utils/response.js';
import * as restaurantsService from './restaurants.service.js';
import {
  createReviewSchema,
  listRestaurantsQuerySchema,
  nearbyRestaurantsQuerySchema,
  restaurantIdParamSchema,
  suggestRestaurantsQuerySchema,
} from './restaurants.validation.js';

export async function listRestaurantsHandler(req, res, next) {
  try {
    const query = listRestaurantsQuerySchema.parse(req.query);
    const result = await restaurantsService.listRestaurants(query);
    return sendSuccess(res, result, 'Fetched restaurants successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getNearbyRestaurantsHandler(req, res, next) {
  try {
    const query = nearbyRestaurantsQuerySchema.parse(req.query);
    const result = await restaurantsService.findNearbyRestaurants(query);
    return sendSuccess(res, result, 'Fetched nearby vegan restaurants successfully');
  } catch (err) {
    return next(err);
  }
}

export async function suggestRestaurantsHandler(req, res, next) {
  try {
    const query = suggestRestaurantsQuerySchema.parse(req.query);
    const result = await restaurantsService.suggestRestaurantsByFood(query);
    return sendSuccess(res, result, 'Fetched suggested vegan restaurants successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getRestaurantByIdHandler(req, res, next) {
  try {
    const { id } = restaurantIdParamSchema.parse(req.params);
    const restaurant = await restaurantsService.getRestaurantById(id);
    return sendSuccess(res, restaurant, 'Fetched restaurant details successfully');
  } catch (err) {
    return next(err);
  }
}

export async function createRestaurantReviewHandler(req, res, next) {
  try {
    const { id } = restaurantIdParamSchema.parse(req.params);
    const body = createReviewSchema.parse(req.body);
    const result = await restaurantsService.createRestaurantReview(id, req.user.userId, body);
    return sendSuccess(res, result, 'Submitted restaurant review successfully', 201);
  } catch (err) {
    return next(err);
  }
}
