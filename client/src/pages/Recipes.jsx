// D:/SWP391/SWP391/client/src/pages/Recipes.jsx
import { useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import { useDatabase } from '../hooks/useDatabase.js';
import { filterRecipes } from '../utils/recipeFilters.js';
import ContentDialog from '../components/common/ContentDialog.jsx';
import RecipeImage from '../components/common/RecipeImage.jsx';
import RecipeInstructions from '../components/common/RecipeInstructions.jsx';
import { formatIngredientDisplay, calculateTotalCalories } from '../utils/recipeCalculator.js';
import RelatedContent, { recipeKeyword } from '../features/recipes/components/RelatedContent.jsx';
import SeasonalSuitabilityPanel from '../features/recipes/components/SeasonalSuitabilityPanel.jsx';
import {
    loadRegionalPreference,
    saveRegionalPreference,
    scoreRecipeForSeason,
} from '../features/recipes/utils/seasonalRegional.js';

export default function Recipes() {
    const { data } = useDatabase();
    const [searchParams, setSearchParams] = useSearchParams();
    const recipes = data.recipes || [];
    const liquidDensities = data.liquidIngredientDensities || [];

    const recipeCategories = [
        { category_id: null, name: 'Tất Cả Món', icon: 'grid' },
        ...data.categories.map((c) => ({ ...c, icon: 'leaf' })),
    ];
    const recipeDietLabels = data.diets.map((d) => ({ ...d, icon: 'leaf', tone: 'green' }));
    const { diet } = useOutletContext() || {};
    const activeDietId = diet?.diet_type_id ?? null;
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState(null);
    const [matchDiet, setMatchDiet] = useState(false);
    const [selectedRecipe, setSelectedRecipe] = useState(null);

    // REQ-USR-13: Seasonal & Regional preference
    const [regionalPref, setRegionalPref] = useState(() => loadRegionalPreference());
    const [prioritizeSeasonal, setPrioritizeSeasonal] = useState(true);

    const handleChangeRegion = (region) => {
        const next = { ...regionalPref, region };
        setRegionalPref(next);
        saveRegionalPreference(next);
    };

    const handleChangeSeason = (season) => {
        const next = { ...regionalPref, season };
        setRegionalPref(next);
        saveRegionalPreference(next);
    };

    // Deep-link support from Fridge Recognition (REQ-USR-10): /cong-thuc?id=123
    useEffect(() => {
        const idParam = searchParams.get('id');
        if (!idParam || !recipes.length) return;
        const found = recipes.find((r) => String(r.recipe_id) === String(idParam));
        if (found) {
            setSelectedRecipe(found);
            setSearchParams({}, { replace: true });
        }
    }, [searchParams, recipes, setSearchParams]);

    const filtered = useMemo(() => {
        const base = filterRecipes(recipes, {
            query,
            category_id: category,
            matchDiet: matchDiet && Boolean(activeDietId),
            diet_type_id: activeDietId,
        });
        const withSeason = base.map((recipe) => ({
            recipe,
            seasonal: scoreRecipeForSeason(recipe, regionalPref.region, regionalPref.season),
        }));
        if (prioritizeSeasonal) {
            withSeason.sort((a, b) => b.seasonal.score - a.seasonal.score);
        }
        return withSeason;
    }, [recipes, query, category, matchDiet, activeDietId, regionalPref, prioritizeSeasonal]);

    return (
        <main className="cx-explore-page flex-grow-1" aria-label="Kho công thức chay">
            <div className="container-fluid cx-explore-shell">
                <section className="cx-page-toolbar" aria-labelledby="recipes-title">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                        <div>
                            <h1 id="recipes-title">
                                <span className="cx-heading-icon">
                                    <i className="bi bi-book-half" aria-hidden="true" />
                                </span>
                                Kho Công Thức Chay Phân Loại Theo Chế Độ
                            </h1>
                            <p>
                                Mỗi món ăn chỉ gắn các nhãn phù hợp với nguyên liệu trong công thức.
                            </p>
                        </div>
                        {activeDietId && (
                            <div className="cx-auto-filter">
                                <span>
                                    <i className="bi bi-funnel-fill" aria-hidden="true" /> Khớp chế độ của tôi:
                                </span>
                                <button
                                    type="button"
                                    className="btn btn-sm"
                                    aria-pressed={matchDiet}
                                    onClick={() => setMatchDiet(!matchDiet)}
                                >
                                    {matchDiet ? 'Tắt lọc tự động' : 'Bật lọc tự động'}
                                </button>
                            </div>
                        )}
                    </div>
                    <div className="cx-recipe-controls">
                        <div className="cx-search-field">
                            <i className="bi bi-search" aria-hidden="true" />
                            <label htmlFor="recipe-search" className="visually-hidden">
                                Tìm công thức theo tên món hoặc nguyên liệu
                            </label>
                            <input
                                id="recipe-search"
                                type="search"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Tìm theo tên món, nguyên liệu (đậu hủ, nấm...)"
                            />
                        </div>
                        <div className="cx-category-filters" aria-label="Lọc loại món ăn">
                            {recipeCategories.map((item) => (
                                <button
                                    type="button"
                                    key={item.category_id ?? 'all'}
                                    className={category === item.category_id ? 'is-active' : ''}
                                    aria-pressed={category === item.category_id}
                                    onClick={() => setCategory(item.category_id)}
                                >
                                    <i className={`bi bi-${item.icon}`} aria-hidden="true" />
                                    {item.name}
                                </button>
                            ))}
                        </div>
                    </div>
                </section>

                <SeasonalSuitabilityPanel
                    region={regionalPref.region}
                    season={regionalPref.season}
                    prioritizeSeasonal={prioritizeSeasonal}
                    onChangeRegion={handleChangeRegion}
                    onChangeSeason={handleChangeSeason}
                    onTogglePrioritize={setPrioritizeSeasonal}
                    onPickIngredient={(produceName) => setQuery(produceName)}
                    recipes={recipes}
                    onSelectRecipe={setSelectedRecipe}
                />

                <p className="cx-sample-note">Tìm thấy {filtered.length} món.</p>
                <RelatedContent keyword={query} title="Video & bài viết liên quan đến từ khóa" />
                <div className="row g-4">
                    {filtered.map(({ recipe, seasonal }) => {
                        const totalCalories = calculateTotalCalories(recipe, liquidDensities);
                        return (
                            <div className="col-12 col-md-6 col-xl-4" key={recipe.recipe_id}>
                                <article className="cx-recipe-card h-100">
                                    <div className="position-relative">
                                        <RecipeImage
                                            src={recipe.image}
                                            alt={recipe.recipe_name}
                                            className="cx-recipe-image"
                                        />
                                        <span className="cx-recipe-meta">
                                            <i className="bi bi-stopwatch" aria-hidden="true" /> {recipe.prep_time} phút{' '}
                                            <span>·</span> <i className="bi bi-fire" aria-hidden="true" />{' '}
                                            {totalCalories.toFixed(0)} kcal
                                        </span>
                                    </div>
                                    <div className="cx-recipe-body">
                                        {seasonal.badgeLabel && (
                                            <div className="mb-1">
                                                <span className="badge bg-success bg-opacity-10 text-success border border-success-subtle fw-normal">
                                                    <i className="bi bi-sun me-1" aria-hidden="true" />
                                                    {seasonal.badgeLabel}
                                                </span>
                                            </div>
                                        )}
                                        <h2>{recipe.recipe_name}</h2>
                                        <p>{recipe.description}</p>
                                        <div className="cx-diet-tags">
                                            <span className="cx-diet-tags-label">CÁC CHẾ ĐỘ PHÙ HỢP:</span>
                                            <div className="d-flex flex-wrap gap-1">
                                                {recipeDietLabels
                                                    .filter((label) =>
                                                        recipe.compatible_diet_type_ids.includes(label.diet_type_id)
                                                    )
                                                    .map((label) => (
                                                        <span
                                                            key={label.diet_type_id}
                                                            className={`cx-diet-tag ${label.tone} ${activeDietId === label.diet_type_id ? 'is-matched' : ''
                                                                }`}
                                                        >
                                                            <i
                                                                className={`bi bi-${label.icon}`}
                                                                aria-hidden="true"
                                                            /> {label.name}
                                                            {activeDietId === label.diet_type_id && (
                                                                <i
                                                                    className="bi bi-star-fill ms-1"
                                                                    aria-label="Phù hợp với chế độ của bạn"
                                                                />
                                                            )}
                                                        </span>
                                                    ))}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            className="btn cx-recipe-detail"
                                            onClick={() => setSelectedRecipe(recipe)}
                                        >
                                            Xem Cách Chế Biến Chi Tiết{' '}
                                            <i className="bi bi-chevron-right" aria-hidden="true" />
                                        </button>
                                    </div>
                                </article>
                            </div>
                        );
                    })}
                </div>
                {!filtered.length && (
                    <div className="cx-empty-state">
                        <i className="bi bi-search" aria-hidden="true" />
                        <h2>Chưa tìm thấy món phù hợp</h2>
                        <p>Thử đổi từ khóa, loại món hoặc bộ lọc chế độ ăn.</p>
                        <button
                            type="button"
                            className="btn btn-success"
                            onClick={() => {
                                setQuery('');
                                setCategory(null);
                                setMatchDiet(false);
                            }}
                        >
                            Xóa bộ lọc
                        </button>
                    </div>
                )}
            </div>

            {selectedRecipe && (
                <ContentDialog
                    title={selectedRecipe.recipe_name}
                    onClose={() => setSelectedRecipe(null)}
                >
                    <p className="text-secondary small">
                        {selectedRecipe.prep_time} phút · công thức tham khảo
                    </p>
                    <h3 className="h6 fw-bold">Nguyên liệu</h3>
                    <ul>
                        {selectedRecipe.recipeIngredients && selectedRecipe.recipeIngredients.length > 0 ? (
                            selectedRecipe.recipeIngredients.map((recipeIng, index) => {
                                const ingredient = recipeIng.ingredient;
                                const displayText = formatIngredientDisplay(recipeIng, ingredient, liquidDensities);
                                return <li key={index}>{displayText}</li>;
                            })
                        ) : selectedRecipe.ingredients ? (
                            selectedRecipe.ingredients.map((item) => <li key={item}>{item}</li>)
                        ) : (
                            <li>Chưa cập nhật nguyên liệu</li>
                        )}
                    </ul>

                    {selectedRecipe.recipeIngredients &&
                        selectedRecipe.recipeIngredients.some(
                            (ing) =>
                                !['gram', 'g', 'milliliter', 'ml'].includes(ing.unit)
                        ) && (
                            <p className="text-muted small mt-2">
                                <em>
                                    * Các giá trị được đánh dấu là giá trị trung bình per 100g của nguyên liệu.
                                    Giá trị thực tế có thể khác tùy vào kích thước và chất lượng của từng sản phẩm.
                                </em>
                            </p>
                        )}

                    <h3 className="h6 fw-bold mt-4">Cách chế biến</h3>
                    <RecipeInstructions instructions={selectedRecipe.instructions} />
                    <RelatedContent keyword={recipeKeyword(selectedRecipe.recipe_name)} />
                </ContentDialog>
            )}
        </main>
    );
}
