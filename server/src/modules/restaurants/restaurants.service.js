import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
import { ROLES } from '../../middleware/rbac.middleware.js';

const EARTH_RADIUS_KM = 6371;

const restaurantInclude = {
  details: true,
  diet_type: true,
  restaurant_recipes: {
    orderBy: { recipe_id: 'asc' },
    include: {
      recipe: {
        select: {
          recipe_id: true,
          recipe_name: true,
          description: true,
          image_url: true,
          prep_time: true,
          total_calories: true,
        },
      },
      price: true,
    },
  },
  _count: {
    select: {
      reviews: true,
    },
  },
};

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Calculates great-circle distance in kilometers using the Haversine formula.
 */
export function calculateHaversineKm(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

function formatRestaurant(restaurant, userLat, userLng) {
  const latitude = restaurant.latitude !== null ? Number(restaurant.latitude) : null;
  const longitude = restaurant.longitude !== null ? Number(restaurant.longitude) : null;

  const distance_km =
    userLat !== undefined &&
    userLng !== undefined &&
    latitude !== null &&
    longitude !== null
      ? calculateHaversineKm(userLat, userLng, latitude, longitude)
      : null;

  const menu = (restaurant.restaurant_recipes ?? []).map((item, index) => ({
    recipe_id: item.recipe_id,
    recipe_name: item.recipe.recipe_name,
    description: item.recipe.description,
    image_url: item.recipe.image_url,
    prep_time: item.recipe.prep_time ?? 0,
    total_calories: item.recipe.total_calories,
    price: item.price?.price !== undefined && item.price?.price !== null ? Number(item.price.price) : null,
    is_best_seller: index < 2,
  }));

  const best_sellers = menu.filter((dish) => dish.is_best_seller);

  const { restaurant_recipes: _ignored, ...rest } = restaurant;

  return {
    ...rest,
    latitude,
    longitude,
    ...(distance_km !== null ? { distance_km } : {}),
    menu,
    best_sellers,
  };
}

/**
 * Computes star distribution (1..5) and total review count from a list of reviews.
 */
export function computeRatingBreakdown(reviews) {
  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, total: 0 };
  for (const review of reviews) {
    if (review.stars >= 1 && review.stars <= 5) {
      breakdown[review.stars] += 1;
      breakdown.total += 1;
    }
  }
  return breakdown;
}

/**
 * Computes relevance score of a menu dish against a lowercase search keyword.
 */
export function computeDishMatchScore(dish, keywordLower) {
  const nameLower = (dish.recipe_name ?? '').toLowerCase();
  const descLower = (dish.description ?? '').toLowerCase();
  let score = 0;

  if (nameLower === keywordLower) {
    score += 100;
  } else if (nameLower.startsWith(keywordLower)) {
    score += 60;
  } else if (nameLower.includes(keywordLower)) {
    score += 40;
  } else if (descLower.includes(keywordLower)) {
    score += 15;
  }

  if (score > 0 && dish.is_best_seller) {
    score += 5;
  }

  return score;
}

async function recalculateRestaurantRating(tx, restaurantId, fallbackRating = 4.5) {
  const stats = await tx.restaurantReview.aggregate({
    where: { restaurant_id: restaurantId },
    _avg: { stars: true },
  });

  const updated_rating =
    stats._avg.stars !== null ? Number(stats._avg.stars.toFixed(1)) : fallbackRating;

  await tx.restaurant.update({
    where: { restaurant_id: restaurantId },
    data: { rating: updated_rating },
  });

  return updated_rating;
}

/**
 * Lists approved vegan restaurants and ingredient shops with search/city/diet/rating filters and sorting.
 */
export async function listRestaurants(query) {
  const andConditions = [];
  const where = {
    status: 'APPROVED',
  };

  if (query.dietTypeId !== undefined) {
    where.diet_type_id = query.dietTypeId;
  }

  if (query.isIngredientShop !== undefined) {
    where.isIngredientShop = query.isIngredientShop;
  }

  if (query.minRating !== undefined) {
    where.rating = { gte: query.minRating };
  }

  if (query.separateKitchen !== undefined) {
    andConditions.push({
      details: { is: { separate_kitchen: query.separateKitchen } },
    });
  }

  if (query.city) {
    andConditions.push({
      OR: [
        { details: { is: { city: { contains: query.city, mode: 'insensitive' } } } },
        { address: { contains: query.city, mode: 'insensitive' } },
      ],
    });
  }

  if (query.search) {
    andConditions.push({
      OR: [
        { name: { contains: query.search, mode: 'insensitive' } },
        { address: { contains: query.search, mode: 'insensitive' } },
        { details: { is: { city: { contains: query.search, mode: 'insensitive' } } } },
      ],
    });
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  const orderByMap = {
    rating_desc: [{ rating: 'desc' }, { restaurant_id: 'asc' }],
    rating_asc: [{ rating: 'asc' }, { restaurant_id: 'asc' }],
    newest: [{ created_at: 'desc' }, { restaurant_id: 'desc' }],
    name_asc: [{ name: 'asc' }, { restaurant_id: 'asc' }],
  };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.restaurant.findMany({
      where,
      include: restaurantInclude,
      orderBy: orderByMap[query.sort] ?? orderByMap.rating_desc,
      skip,
      take: query.limit,
    }),
    prisma.restaurant.count({ where }),
  ]);

  return {
    items: items.map((item) => formatRestaurant(item)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

/**
 * Returns city summary statistics (restaurant count, ingredient shop count, average rating) for approved places.
 */
export async function listRestaurantCities() {
  const rows = await prisma.restaurant.findMany({
    where: { status: 'APPROVED' },
    select: {
      isIngredientShop: true,
      rating: true,
      details: {
        select: { city: true },
      },
    },
  });

  const grouped = new Map();

  for (const row of rows) {
    const cityName = row.details?.city?.trim() || 'Khác';
    if (!grouped.has(cityName)) {
      grouped.set(cityName, {
        city: cityName,
        total: 0,
        restaurant_count: 0,
        shop_count: 0,
        ratingSum: 0,
        ratingCount: 0,
      });
    }
    const bucket = grouped.get(cityName);
    bucket.total += 1;
    if (row.isIngredientShop) {
      bucket.shop_count += 1;
    } else {
      bucket.restaurant_count += 1;
    }
    if (typeof row.rating === 'number') {
      bucket.ratingSum += row.rating;
      bucket.ratingCount += 1;
    }
  }

  const cities = Array.from(grouped.values())
    .map(({ ratingSum, ratingCount, ...bucket }) => ({
      ...bucket,
      avg_rating: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : null,
    }))
    .sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      return (b.avg_rating ?? 0) - (a.avg_rating ?? 0);
    });

  return {
    total_cities: cities.length,
    items: cities,
  };
}

/**
 * Finds approved vegan restaurants/shops within `radius` km of (lat, lng), sorted by distance (REQ-USR-05).
 */
export async function findNearbyRestaurants(query) {
  const where = {
    status: 'APPROVED',
    latitude: { not: null },
    longitude: { not: null },
  };

  if (query.dietTypeId !== undefined) {
    where.diet_type_id = query.dietTypeId;
  }

  if (query.isIngredientShop !== undefined) {
    where.isIngredientShop = query.isIngredientShop;
  }

  const candidates = await prisma.restaurant.findMany({
    where,
    include: restaurantInclude,
  });

  const nearby = candidates
    .map((restaurant) => formatRestaurant(restaurant, query.lat, query.lng))
    .filter((item) => item.distance_km !== undefined && item.distance_km <= query.radius)
    .sort((a, b) => {
      if (a.distance_km !== b.distance_km) {
        return a.distance_km - b.distance_km;
      }
      return (b.rating ?? 0) - (a.rating ?? 0);
    })
    .slice(0, query.limit);

  return {
    center: {
      lat: query.lat,
      lng: query.lng,
      radius_km: query.radius,
    },
    items: nearby,
    total: nearby.length,
  };
}

/**
 * Suggests vegan restaurants serving a searched dish/food keyword with optional filters & match scoring (REQ-USR-06).
 */
export async function suggestRestaurantsByFood(query) {
  const keyword = query.food;
  const kwLower = keyword.toLowerCase();
  const andConditions = [];

  const where = {
    status: 'APPROVED',
    restaurant_recipes: {
      some: {
        recipe: {
          OR: [
            { recipe_name: { contains: keyword, mode: 'insensitive' } },
            { description: { contains: keyword, mode: 'insensitive' } },
            { instructions: { contains: keyword, mode: 'insensitive' } },
          ],
        },
      },
    },
  };

  if (query.dietTypeId !== undefined) {
    where.diet_type_id = query.dietTypeId;
  }

  if (query.isIngredientShop !== undefined) {
    where.isIngredientShop = query.isIngredientShop;
  }

  if (query.separateKitchen !== undefined) {
    andConditions.push({
      details: { is: { separate_kitchen: query.separateKitchen } },
    });
  }

  if (query.city) {
    andConditions.push({
      OR: [
        { details: { is: { city: { contains: query.city, mode: 'insensitive' } } } },
        { address: { contains: query.city, mode: 'insensitive' } },
      ],
    });
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  const matches = await prisma.restaurant.findMany({
    where,
    include: restaurantInclude,
    orderBy: [{ rating: 'desc' }, { restaurant_id: 'asc' }],
  });

  const hasCoords = query.lat !== undefined && query.lng !== undefined;

  const formatted = matches
    .map((restaurant) => {
      const base = formatRestaurant(
        restaurant,
        hasCoords ? query.lat : undefined,
        hasCoords ? query.lng : undefined,
      );
      const matched_dishes = base.menu.filter((dish) => {
        const textMatches =
          dish.recipe_name.toLowerCase().includes(kwLower) ||
          (dish.description ?? '').toLowerCase().includes(kwLower);
        if (!textMatches) return false;
        if (query.maxPrice !== undefined) {
          return dish.price !== null && dish.price <= query.maxPrice;
        }
        return true;
      });
      const match_score = matched_dishes.reduce(
        (best, dish) => Math.max(best, computeDishMatchScore(dish, kwLower)),
        0,
      );
      return {
        ...base,
        matched_dishes,
        match_score,
      };
    })
    .filter((item) => query.maxPrice === undefined || item.matched_dishes.length > 0)
    .sort((a, b) => {
      if (hasCoords && a.distance_km !== undefined && b.distance_km !== undefined) {
        return a.distance_km - b.distance_km;
      }
      if (b.match_score !== a.match_score) {
        return b.match_score - a.match_score;
      }
      return (b.rating ?? 0) - (a.rating ?? 0);
    })
    .slice(0, query.limit);

  return {
    food: keyword,
    items: formatted,
    total: formatted.length,
  };
}

/**
 * Gets full restaurant details, menu, and latest 20 reviews.
 */
export async function getRestaurantById(restaurantId) {
  const restaurant = await prisma.restaurant.findFirst({
    where: {
      restaurant_id: restaurantId,
      status: 'APPROVED',
    },
    include: {
      ...restaurantInclude,
      reviews: {
        include: {
          user: {
            select: {
              user_id: true,
              full_name: true,
            },
          },
        },
        orderBy: { created_at: 'desc' },
        take: 20,
      },
    },
  });

  if (!restaurant) {
    throw new AppError('Restaurant not found', 404);
  }

  const city = restaurant.details?.city;
  const relatedCandidates = await prisma.restaurant.findMany({
    where: {
      restaurant_id: { not: restaurantId },
      status: 'APPROVED',
    },
    include: restaurantInclude,
    orderBy: [{ rating: 'desc' }, { restaurant_id: 'asc' }],
    take: 12,
  });

  const related_restaurants = relatedCandidates
    .sort((a, b) => {
      const aSameCity = city && a.details?.city === city ? 1 : 0;
      const bSameCity = city && b.details?.city === city ? 1 : 0;
      if (aSameCity !== bSameCity) return bSameCity - aSameCity;
      return (b.rating ?? 0) - (a.rating ?? 0);
    })
    .slice(0, 4)
    .map((item) => formatRestaurant(item));

  return {
    ...formatRestaurant(restaurant),
    related_restaurants,
  };
}

/**
 * Lists paginated reviews for an approved restaurant with optional star filter and rating breakdown.
 */
export async function listRestaurantReviews(restaurantId, query) {
  const restaurant = await prisma.restaurant.findFirst({
    where: {
      restaurant_id: restaurantId,
      status: 'APPROVED',
    },
    select: {
      restaurant_id: true,
      rating: true,
    },
  });

  if (!restaurant) {
    throw new AppError('Restaurant not found', 404);
  }

  const where = {
    restaurant_id: restaurantId,
    ...(query.stars !== undefined ? { stars: query.stars } : {}),
  };

  const orderByMap = {
    newest: [{ created_at: 'desc' }, { review_id: 'desc' }],
    highest: [{ stars: 'desc' }, { created_at: 'desc' }],
    lowest: [{ stars: 'asc' }, { created_at: 'desc' }],
  };

  const skip = (query.page - 1) * query.limit;

  const [allStars, items, total] = await Promise.all([
    prisma.restaurantReview.findMany({
      where: { restaurant_id: restaurantId },
      select: { stars: true },
    }),
    prisma.restaurantReview.findMany({
      where,
      include: {
        user: {
          select: {
            user_id: true,
            full_name: true,
          },
        },
      },
      orderBy: orderByMap[query.sort] ?? orderByMap.newest,
      skip,
      take: query.limit,
    }),
    prisma.restaurantReview.count({ where }),
  ]);

  return {
    restaurant_id: restaurantId,
    average_rating: restaurant.rating,
    rating_breakdown: computeRatingBreakdown(allStars),
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

/**
 * Creates a review for an approved restaurant and recalculates its average rating.
 */
export async function createRestaurantReview(restaurantId, userId, data) {
  return prisma.$transaction(async (tx) => {
    const restaurant = await tx.restaurant.findFirst({
      where: {
        restaurant_id: restaurantId,
        status: 'APPROVED',
      },
      select: { restaurant_id: true },
    });

    if (!restaurant) {
      throw new AppError('Restaurant not found', 404);
    }

    const review = await tx.restaurantReview.create({
      data: {
        restaurant_id: restaurantId,
        user_id: userId,
        stars: data.stars,
        content: data.content,
      },
      include: {
        user: {
          select: {
            user_id: true,
            full_name: true,
          },
        },
      },
    });

    const updated_rating = await recalculateRestaurantRating(tx, restaurantId, data.stars);

    return {
      review,
      updated_rating,
    };
  });
}

/**
 * Updates an existing restaurant review after verifying author or Admin ownership, then recalculates rating.
 */
export async function updateRestaurantReview(restaurantId, reviewId, userId, userRole, data) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.restaurantReview.findFirst({
      where: {
        review_id: reviewId,
        restaurant_id: restaurantId,
      },
      select: {
        review_id: true,
        user_id: true,
      },
    });

    if (!existing) {
      throw new AppError('Review not found', 404);
    }

    if (existing.user_id !== userId && userRole !== ROLES.ADMIN) {
      throw new AppError('Forbidden: you can only modify your own reviews', 403);
    }

    const review = await tx.restaurantReview.update({
      where: { review_id: reviewId },
      data: {
        ...(data.stars !== undefined ? { stars: data.stars } : {}),
        ...(data.content !== undefined ? { content: data.content } : {}),
      },
      include: {
        user: {
          select: {
            user_id: true,
            full_name: true,
          },
        },
      },
    });

    const updated_rating = await recalculateRestaurantRating(tx, restaurantId, review.stars);

    return {
      review,
      updated_rating,
    };
  });
}

/**
 * Deletes a restaurant review after verifying author or Admin ownership, then recalculates rating.
 */
export async function deleteRestaurantReview(restaurantId, reviewId, userId, userRole) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.restaurantReview.findFirst({
      where: {
        review_id: reviewId,
        restaurant_id: restaurantId,
      },
      select: {
        review_id: true,
        user_id: true,
      },
    });

    if (!existing) {
      throw new AppError('Review not found', 404);
    }

    if (existing.user_id !== userId && userRole !== ROLES.ADMIN) {
      throw new AppError('Forbidden: you can only delete your own reviews', 403);
    }

    await tx.restaurantReview.delete({
      where: { review_id: reviewId },
    });

    const updated_rating = await recalculateRestaurantRating(tx, restaurantId, 4.5);

    return {
      review_id: reviewId,
      restaurant_id: restaurantId,
      deleted: true,
      updated_rating,
    };
  });
}
