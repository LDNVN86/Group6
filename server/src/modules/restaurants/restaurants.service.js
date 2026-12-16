import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';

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
 * Lists approved vegan restaurants and ingredient shops with search/city/diet filters.
 */
export async function listRestaurants(query) {
  const where = {
    status: 'APPROVED',
  };

  if (query.dietTypeId !== undefined) {
    where.diet_type_id = query.dietTypeId;
  }

  if (query.isIngredientShop !== undefined) {
    where.isIngredientShop = query.isIngredientShop;
  }

  if (query.city) {
    where.OR = [
      { details: { is: { city: { contains: query.city, mode: 'insensitive' } } } },
      { address: { contains: query.city, mode: 'insensitive' } },
    ];
  }

  if (query.search) {
    where.AND = [
      {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { address: { contains: query.search, mode: 'insensitive' } },
          { details: { is: { city: { contains: query.search, mode: 'insensitive' } } } },
        ],
      },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.restaurant.findMany({
      where,
      include: restaurantInclude,
      orderBy: [{ rating: 'desc' }, { restaurant_id: 'asc' }],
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
 * Suggests vegan restaurants serving a searched dish/food keyword (REQ-USR-06).
 */
export async function suggestRestaurantsByFood(query) {
  const keyword = query.food;
  const kwLower = keyword.toLowerCase();

  const matches = await prisma.restaurant.findMany({
    where: {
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
    },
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
      const matched_dishes = base.menu.filter(
        (dish) =>
          dish.recipe_name.toLowerCase().includes(kwLower) ||
          (dish.description ?? '').toLowerCase().includes(kwLower),
      );
      return {
        ...base,
        matched_dishes,
      };
    })
    .sort((a, b) => {
      if (hasCoords && a.distance_km !== undefined && b.distance_km !== undefined) {
        return a.distance_km - b.distance_km;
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

    const stats = await tx.restaurantReview.aggregate({
      where: { restaurant_id: restaurantId },
      _avg: { stars: true },
    });

    const updated_rating = Number((stats._avg.stars ?? data.stars).toFixed(1));

    await tx.restaurant.update({
      where: { restaurant_id: restaurantId },
      data: { rating: updated_rating },
    });

    return {
      review,
      updated_rating,
    };
  });
}
