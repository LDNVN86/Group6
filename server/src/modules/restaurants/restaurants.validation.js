import { z } from 'zod';

const optionalBooleanSchema = z.preprocess((value) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return value;
}, z.boolean().optional());

export const listRestaurantsQuerySchema = z.object({
  search: z.string().trim().optional(),
  city: z.string().trim().optional(),
  dietTypeId: z.coerce.number().int().positive().optional(),
  isIngredientShop: optionalBooleanSchema,
  separateKitchen: optionalBooleanSchema,
  minRating: z.coerce.number().min(0).max(5).optional(),
  sort: z.enum(['rating_desc', 'rating_asc', 'newest', 'name_asc']).default('rating_desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const nearbyRestaurantsQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().min(0.1).max(200).default(10),
  dietTypeId: z.coerce.number().int().positive().optional(),
  isIngredientShop: optionalBooleanSchema,
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const suggestRestaurantsQuerySchema = z.preprocess(
  (input) => {
    if (input && typeof input === 'object') {
      const obj = /** @type {Record<string, unknown>} */ (input);
      return {
        ...obj,
        food: obj.food ?? obj.q,
      };
    }
    return input;
  },
  z.object({
    food: z.string().trim().min(1, 'Food keyword is required').max(150),
    city: z.string().trim().optional(),
    dietTypeId: z.coerce.number().int().positive().optional(),
    isIngredientShop: optionalBooleanSchema,
    separateKitchen: optionalBooleanSchema,
    maxPrice: z.coerce.number().min(0).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  }),
);

export const restaurantIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const reviewIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  reviewId: z.coerce.number().int().positive(),
});

export const listRestaurantReviewsQuerySchema = z.object({
  stars: z.coerce.number().int().min(1).max(5).optional(),
  sort: z.enum(['newest', 'highest', 'lowest']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createReviewSchema = z.object({
  stars: z.coerce.number().int().min(1).max(5),
  content: z.string().trim().min(1, 'Review content is required').max(1000),
});

export const updateReviewSchema = z
  .object({
    stars: z.coerce.number().int().min(1).max(5).optional(),
    content: z.string().trim().min(1).max(1000).optional(),
  })
  .refine((data) => data.stars !== undefined || data.content !== undefined, {
    message: 'Provide stars or content to update review',
  });
