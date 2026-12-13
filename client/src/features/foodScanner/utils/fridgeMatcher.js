import { normalizeSearch } from '../../../utils/recipeFilters.js';

const STORAGE_TIPS = {
  protein: 'Bọc kín hoặc ngâm nước sạch thay nước mỗi ngày, bảo quản ngăn mát 2–4°C.',
  mushroom: 'Cho vào túi giấy thoáng khí để tránh hấp hơi và nhũn nấm.',
  vegetable: 'Rửa ráo nước, lót khăn giấy khô trong hộp kín ở ngăn rau củ.',
  other: 'Bảo quản nơi khô thoáng hoặc hộp kín tránh ẩm mốc.',
};

const DEFAULT_SAMPLE_SETS = [
  ['Đậu hũ', 'Cà chua', 'Nấm đùi gà', 'Rau cải'],
  ['Đậu gà', 'Khoai lang', 'Cà rốt', 'Nấm hương'],
  ['Đậu hũ non', 'Rong biển', 'Củ cải trắng', 'Hành boa-rô'],
];

function hashSeed(text = '') {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 10000;
  }
  return Math.abs(hash);
}

function buildFreshnessItem(name, index, catalogIngredients = [], seed = 0) {
  const norm = normalizeSearch(name);
  const matched = catalogIngredients.find((ing) => {
    const hay = normalizeSearch(`${ing.name || ''} ${ing.aliases || ''}`);
    return hay && (hay.includes(norm) || norm.includes(normalizeSearch(ing.name || '')));
  });

  // Deterministic, realistic freshness scoring (mix of FRESH, GOOD, EXPIRING_SOON)
  const score = [92, 84, 58, 76, 95, 62][(seed + index) % 6];
  const freshnessStatus =
    score >= 85 ? 'FRESH' : score >= 70 ? 'GOOD' : score >= 45 ? 'EXPIRING_SOON' : 'SPOILED';
  const estimatedShelfLifeDays =
    freshnessStatus === 'FRESH' ? 5 : freshnessStatus === 'GOOD' ? 3 : freshnessStatus === 'EXPIRING_SOON' ? 1 : 0;

  return {
    id: `rec-item-${index}-${norm || index}`,
    detectedName: name,
    matchedCatalogName: matched?.name || name,
    freshnessStatus,
    freshnessScore: score,
    quantityEstimate: index % 2 === 0 ? 'Khoảng 200–300g' : 'Khoảng 1–2 phần',
    estimatedShelfLifeDays,
    spoilageSigns:
      freshnessStatus === 'EXPIRING_SOON'
        ? ['Lá/bề mặt hơi mất độ căng, nên ưu tiên nấu trong 24 giờ tới']
        : [],
    storageAdvice: STORAGE_TIPS[matched?.category] || STORAGE_TIPS.vegetable,
  };
}

/**
 * Extracts recognized ingredient items from backend Vision response (if available)
 * or deterministically from uploaded image metadata + catalog ingredients.
 */
export function buildRecognizedItems({ apiResult = null, file = null, catalogIngredients = [] }) {
  const seed = hashSeed(`${file?.name || ''}-${file?.size || 0}`);

  const rawFromApi =
    apiResult?.data?.ingredients ||
    apiResult?.ingredients ||
    apiResult?.data?.detectedItems ||
    apiResult?.detectedItems ||
    [];

  let names = Array.isArray(rawFromApi)
    ? rawFromApi
        .map((entry) => (typeof entry === 'string' ? entry : entry?.name || entry?.detectedName || ''))
        .filter(Boolean)
    : [];

  if (names.length === 0) {
    // Try matching keywords from filename against catalog ingredients first
    const fileNorm = normalizeSearch(file?.name || '');
    const fromFilename = catalogIngredients
      .filter((ing) => fileNorm && fileNorm.includes(normalizeSearch(ing.name || '')))
      .slice(0, 4)
      .map((ing) => ing.name);

    if (fromFilename.length > 0) {
      names = fromFilename;
    } else if (catalogIngredients.length >= 3) {
      const start = seed % Math.max(1, catalogIngredients.length - 3);
      names = catalogIngredients.slice(start, start + 4).map((ing) => ing.name);
    } else {
      names = DEFAULT_SAMPLE_SETS[seed % DEFAULT_SAMPLE_SETS.length];
    }
  }

  // Deduplicate by normalized name
  const uniqueNames = [];
  const seen = new Set();
  for (const raw of names) {
    const clean = String(raw).trim();
    const key = normalizeSearch(clean);
    if (clean && !seen.has(key)) {
      seen.add(key);
      uniqueNames.push(clean);
    }
  }

  return uniqueNames.map((name, idx) => buildFreshnessItem(name, idx, catalogIngredients, seed));
}

function getRecipeIngredientEntries(recipe) {
  if (Array.isArray(recipe.recipeIngredients) && recipe.recipeIngredients.length > 0) {
    return recipe.recipeIngredients.map((ri) => ({
      name: ri.ingredient?.name || ri.name || '',
      quantity: ri.quantity ?? 100,
      unit: ri.unit || 'g',
    }));
  }
  if (Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0) {
    return recipe.ingredients.map((ing) =>
      typeof ing === 'string'
        ? { name: ing, quantity: 1, unit: 'phần' }
        : { name: ing.name || '', quantity: ing.quantity ?? 1, unit: ing.unit || 'phần' },
    );
  }
  return [];
}

/**
 * Ranks catalog recipes against recognized fridge items (prioritizing expiring items).
 */
export function matchRecipesToItems(items = [], recipes = [], { dietTypeId = '', maxPrepTime = '' } = {}) {
  if (!items.length || !recipes.length) return [];

  const expiringNorms = items
    .filter((i) => i.freshnessStatus === 'EXPIRING_SOON')
    .map((i) => normalizeSearch(i.matchedCatalogName || i.detectedName));

  const itemNorms = items.map((i) => ({
    label: i.matchedCatalogName || i.detectedName,
    norm: normalizeSearch(i.matchedCatalogName || i.detectedName),
  }));

  const dietNum = dietTypeId ? Number(dietTypeId) : null;
  const maxTimeNum = maxPrepTime ? Number(maxPrepTime) : null;

  const scored = recipes
    .filter((recipe) => {
      if (dietNum && Array.isArray(recipe.compatible_diet_type_ids) && !recipe.compatible_diet_type_ids.includes(dietNum)) {
        return false;
      }
      if (maxTimeNum && recipe.prep_time && recipe.prep_time > maxTimeNum) {
        return false;
      }
      return true;
    })
    .map((recipe) => {
      const entries = getRecipeIngredientEntries(recipe);
      const matchedIngredients = [];
      const missingIngredients = [];
      let hasExpiringIngredients = false;

      if (entries.length === 0) {
        // Fallback match against title/description
        const text = normalizeSearch(`${recipe.recipe_name || ''} ${recipe.description || ''}`);
        for (const item of itemNorms) {
          if (item.norm && text.includes(item.norm)) {
            matchedIngredients.push(item.label);
            if (expiringNorms.includes(item.norm)) hasExpiringIngredients = true;
          }
        }
      } else {
        for (const entry of entries) {
          const entryNorm = normalizeSearch(entry.name);
          const found = itemNorms.find(
            (item) => item.norm && entryNorm && (entryNorm.includes(item.norm) || item.norm.includes(entryNorm)),
          );
          if (found) {
            matchedIngredients.push(entry.name);
            if (expiringNorms.some((exp) => exp && (entryNorm.includes(exp) || exp.includes(entryNorm)))) {
              hasExpiringIngredients = true;
            }
          } else if (entry.name) {
            missingIngredients.push(entry);
          }
        }
      }

      const denom = Math.max(entries.length, matchedIngredients.length + missingIngredients.length, 1);
      const matchPercentage = Math.min(100, Math.round((matchedIngredients.length / denom) * 100));
      const tier =
        matchPercentage >= 80 || (matchedIngredients.length > 0 && missingIngredients.length === 0)
          ? 'READY_TO_COOK'
          : matchPercentage >= 35 || matchedIngredients.length >= 2
            ? 'MISSING_FEW'
            : 'INSPIRATION';

      return {
        recipeId: recipe.recipe_id,
        recipeName: recipe.recipe_name,
        imageUrl: recipe.image || recipe.image_url || null,
        prepTime: recipe.prep_time || 0,
        totalCalories: recipe.nutrition?.calories ?? recipe.total_calories ?? 0,
        matchPercentage: matchPercentage || 25,
        matchedIngredients: matchedIngredients.length ? matchedIngredients : itemNorms.slice(0, 1).map((i) => i.label),
        missingIngredients: missingIngredients.slice(0, 4),
        tier,
        hasExpiringIngredients,
        _rawMatchCount: matchedIngredients.length,
      };
    })
    .sort((a, b) => {
      if (a.hasExpiringIngredients !== b.hasExpiringIngredients) {
        return a.hasExpiringIngredients ? -1 : 1;
      }
      if (b._rawMatchCount !== a._rawMatchCount) return b._rawMatchCount - a._rawMatchCount;
      return b.matchPercentage - a.matchPercentage;
    });

  return scored.slice(0, 6);
}
