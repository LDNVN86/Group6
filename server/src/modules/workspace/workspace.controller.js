import { sendSuccess } from '../../utils/response.js';
import * as categoriesService from '../categories/categories.service.js';
import * as nutritionService from '../nutrition/nutrition.service.js';
import * as postsService from '../posts/posts.service.js';
import * as restaurantsService from '../restaurants/restaurants.service.js';

function normalizePostForCatalog(post) {
  return {
    ...post,
    title: post.title ?? post.blog?.title ?? post.video?.title ?? '',
    content: post.content ?? post.blog?.content ?? '',
    thumbnail_url: post.thumbnail_url ?? post.video?.thumbnail_url ?? null,
    video_url: post.video_url ?? post.video?.video_url ?? null,
    author_full_name: post.author_full_name ?? post.author?.full_name ?? '',
    comments: Array.isArray(post.comments) ? post.comments : [],
    attachments: Array.isArray(post.attachments) ? post.attachments : [],
  };
}

function normalizeRestaurantForCatalog(place) {
  return {
    ...place,
    id: place.id ?? place.restaurant_id,
  };
}

export async function getWorkspaceCatalogHandler(_req, res, next) {
  try {
    const [diets, categories, recipesResult, ingredients, restaurantsResult, postsResult] =
      await Promise.all([
        categoriesService.listDietTypes(),
        categoriesService.listCategories(),
        nutritionService.listRecipes({ page: 1, limit: 50 }),
        nutritionService.listIngredients({ limit: 100 }),
        restaurantsService.listRestaurants({ page: 1, limit: 50 }),
        postsService.listPosts({ page: 1, limit: 50 }),
      ]);

    const data = {
      diets: Array.isArray(diets) ? diets : [],
      categories: Array.isArray(categories) ? categories : [],
      recipes: Array.isArray(recipesResult?.items) ? recipesResult.items : [],
      ingredients: Array.isArray(ingredients) ? ingredients : [],
      restaurants: (restaurantsResult?.items ?? []).map(normalizeRestaurantForCatalog),
      posts: (postsResult?.items ?? []).map(normalizePostForCatalog),
    };

    return sendSuccess(res, data, 'Fetched workspace catalog successfully');
  } catch (err) {
    return next(err);
  }
}
