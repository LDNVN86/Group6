import { normalizeSearch } from '../../../utils/recipeFilters.js';

export function buildRecognizedItems({ entries = [], catalogIngredients = [] }) {
  return entries.map(({ name, freshnessStatus = 'UNKNOWN', spoilageSigns = [] }) => ({
    id: normalizeSearch(name), detectedName: name,
    matchedCatalogName: catalogIngredients.find((item) => normalizeSearch(item.name) === normalizeSearch(name))?.name,
    freshnessStatus, spoilageSigns, estimatedShelfLifeDays: null,
  }));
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
  items = items.filter((item) => item.freshnessStatus !== "SPOILED");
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
