import { normalizeSearch } from '../../../utils/recipeFilters.js';

const STORAGE_KEY = 'chayxanh-seasonal-region-v1';

export const REGIONS = [
  { id: 'NORTH', label: 'Miền Bắc', climate: '4 mùa rõ rệt · Ưu tiên rau củ ôn đới & món nóng mùa lạnh' },
  { id: 'CENTRAL', label: 'Miền Trung', climate: 'Nắng gió & mưa bão · Ưu tiên món đậm vị, sả gừng, rau củ địa phương' },
  { id: 'SOUTH', label: 'Miền Nam', climate: 'Nhiệt đới nắng ấm · Ưu tiên rau xanh tươi, đậu quả & món thanh mát' },
];

export const SEASONS = [
  { id: 'SPRING', label: 'Mùa Xuân (T2–T4)', icon: 'bi-flower1' },
  { id: 'SUMMER', label: 'Mùa Hạ (T5–T7)', icon: 'bi-sun-fill' },
  { id: 'AUTUMN', label: 'Mùa Thu (T8–T10)', icon: 'bi-wind' },
  { id: 'WINTER', label: 'Mùa Đông (T11–T1)', icon: 'bi-snow' },
];

const SEASONAL_PRODUCE = {
  NORTH: {
    SPRING: {
      produce: ['Su hào', 'Bắp cải', 'Cà chua', 'Đậu phụ', 'Nấm hương', 'Rau cải'],
      guidance: 'Tiết trời xuân ẩm nhẹ — ưu tiên món hấp, xào ít dầu và canh rau củ tươi thanh nhẹ.',
    },
    SUMMER: {
      produce: ['Mướp', 'Rau muống', 'Bí đao', 'Đậu hũ', 'Cà chua', 'Bún', 'Gỏi cuốn'],
      guidance: 'Mùa hè nắng nóng — ưu tiên món nước thanh mát, gỏi cuốn, salad và canh giải nhiệt.',
    },
    AUTUMN: {
      produce: ['Bí đỏ', 'Khoai lang', 'Nấm đùi gà', 'Đậu gà', 'Cà rốt', 'Hạt sen'],
      guidance: 'Thu mát dịu — thích hợp với món kho nhẹ, súp bí đỏ và các món giàu đạm họ đậu.',
    },
    WINTER: {
      produce: ['Củ cải trắng', 'Cà rốt', 'Khoai lang', 'Nấm hương', 'Gừng', 'Đậu hũ', 'Cà ri', 'Phở'],
      guidance: 'Đông se lạnh — ưu tiên phở chay, cà ri ấm bụng, nấm kho tiêu và nước dùng gừng quế hồi.',
    },
  },
  CENTRAL: {
    SPRING: {
      produce: ['Rau sống', 'Đậu hũ', 'Nấm rơm', 'Bánh tráng', 'Cà chua', 'Bún'],
      guidance: 'Mùa xuân miền Trung mát mẻ — kết hợp món cuốn, bún chay và nấm kho tiêu đậm đà.',
    },
    SUMMER: {
      produce: ['Bí đao', 'Rau xanh', 'Đậu xanh', 'Bún', 'Gỏi cuốn', 'Dưa leo', 'Đậu hũ'],
      guidance: 'Nắng gió miền Trung — ưu tiên món giải nhiệt, gỏi cuốn rau củ và canh chua chay.',
    },
    AUTUMN: {
      produce: ['Khoai lang', 'Nấm đùi gà', 'Sả', 'Đậu gà', 'Cà rốt', 'Cà ri'],
      guidance: 'Giao mùa mưa ẩm — hợp các món kho sả ớt chay, cà ri đậu gà và cơm gạo lứt nóng.',
    },
    WINTER: {
      produce: ['Gừng', 'Sả', 'Nấm hương', 'Khoai lang', 'Củ cải', 'Phở', 'Đậu hũ'],
      guidance: 'Mùa mưa lạnh miền Trung — ưu tiên phở chay, nấm kho tiêu ấm bụng và thực dưỡng.',
    },
  },
  SOUTH: {
    SPRING: {
      produce: ['Đậu hũ', 'Nấm rơm', 'Bầu bí', 'Rau sống', 'Gỏi cuốn', 'Cà chua'],
      guidance: 'Mùa khô nắng ấm — ưu tiên gỏi cuốn, salad bơ đậu gà và các món trộn tươi mát.',
    },
    SUMMER: {
      produce: ['Bơ', 'Đậu gà', 'Rau sống', 'Nấm đùi gà', 'Bún', 'Đậu hũ', 'Nước cốt dừa'],
      guidance: 'Đầu mùa mưa nhiệt đới — kết hợp bún chay, cà ri béo nhẹ và rau củ tươi theo mùa.',
    },
    AUTUMN: {
      produce: ['Nấm rơm', 'Khoai lang', 'Bí đỏ', 'Đậu hũ', 'Cà rốt', 'Rong biển'],
      guidance: 'Mùa mưa miền Nam — thích hợp canh nóng thanh đạm, cơm nấm kho và món xào rau củ.',
    },
    WINTER: {
      produce: ['Đậu hũ', 'Cà chua', 'Nấm hương', 'Khoai lang', 'Cà ri', 'Gỏi cuốn', 'Bún'],
      guidance: 'Cuối năm dịu mát — đa dạng rau củ miền Nam, phù hợp cả món nước nóng lẫn gỏi cuốn.',
    },
  },
};

export function detectCurrentSeason(date = new Date()) {
  const month = date.getMonth() + 1;
  if (month >= 2 && month <= 4) return 'SPRING';
  if (month >= 5 && month <= 7) return 'SUMMER';
  if (month >= 8 && month <= 10) return 'AUTUMN';
  return 'WINTER';
}

export function loadRegionalPreference() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      region: REGIONS.some((r) => r.id === raw.region) ? raw.region : 'SOUTH',
      season: SEASONS.some((s) => s.id === raw.season) ? raw.season : detectCurrentSeason(),
    };
  } catch {
    return { region: 'SOUTH', season: detectCurrentSeason() };
  }
}

export function saveRegionalPreference(pref) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pref));
  } catch {
    // ignore
  }
}

export function getSeasonalContext(regionId, seasonId) {
  const region = REGIONS.find((r) => r.id === regionId) || REGIONS[2];
  const season = SEASONS.find((s) => s.id === seasonId) || SEASONS[3];
  const data = SEASONAL_PRODUCE[region.id]?.[season.id] || SEASONAL_PRODUCE.SOUTH.WINTER;
  return {
    region,
    season,
    produce: data.produce,
    guidance: data.guidance,
  };
}

/**
 * Scores a recipe's suitability for the chosen region & season based on
 * matching in-season produce keywords in title, description, and ingredients.
 */
export function scoreRecipeForSeason(recipe, regionId, seasonId) {
  const ctx = getSeasonalContext(regionId, seasonId);
  const ingredientText = Array.isArray(recipe.recipeIngredients)
    ? recipe.recipeIngredients.map((ri) => ri.ingredient?.name || ri.name || '').join(' ')
    : Array.isArray(recipe.ingredients)
      ? recipe.ingredients.join(' ')
      : '';
  const haystack = normalizeSearch(`${recipe.recipe_name || ''} ${recipe.description || ''} ${ingredientText}`);

  const matchedProduce = ctx.produce.filter((item) => haystack.includes(normalizeSearch(item)));
  const score = matchedProduce.length > 0 ? Math.min(100, 60 + matchedProduce.length * 15) : 35;

  return {
    score,
    isInSeason: matchedProduce.length > 0,
    matchedProduce,
    badgeLabel:
      matchedProduce.length > 0
        ? `Đúng mùa · ${ctx.region.label} (${matchedProduce.slice(0, 2).join(', ')})`
        : null,
  };
}
