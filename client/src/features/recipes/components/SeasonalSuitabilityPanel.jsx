import { Badge, Button, Col, Form, Row } from 'react-bootstrap';
import {
  REGIONS,
  SEASONS,
  getSeasonalContext,
  scoreRecipeForSeason,
} from '../utils/seasonalRegional.js';

/**
 * REQ-USR-13: Seasonal & Regional Meal Suitability UI Panel
 * Lets members pick their Vietnam region & season, highlights in-season local produce,
 * allows filtering by seasonal ingredients, and suggests top in-season vegetarian dishes.
 */
export default function SeasonalSuitabilityPanel({
  region,
  season,
  prioritizeSeasonal,
  onChangeRegion,
  onChangeSeason,
  onTogglePrioritize,
  onPickIngredient,
  recipes = [],
  onSelectRecipe,
}) {
  const ctx = getSeasonalContext(region, season);

  const topSeasonalRecipes = recipes
    .map((recipe) => ({
      recipe,
      suitability: scoreRecipeForSeason(recipe, region, season),
    }))
    .filter((entry) => entry.suitability.isInSeason)
    .sort((a, b) => b.suitability.score - a.suitability.score)
    .slice(0, 3);

  return (
    <section
      className="bg-white border border-success-subtle rounded-4 p-3 p-md-4 mb-4 shadow-sm"
      aria-labelledby="seasonal-suitability-title"
    >
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <h2 id="seasonal-suitability-title" className="h6 fw-bold mb-0 text-success">
              <i className={`bi ${ctx.season.icon} me-2`} aria-hidden="true" />
              Gợi Ý Món Chay Theo Mùa &amp; Vùng Miền
            </h2>
            <Badge bg="success" className="bg-opacity-10 text-success border border-success-subtle">
              {ctx.region.label} · {ctx.season.label}
            </Badge>
          </div>
          <p className="text-muted small mb-0 mt-1">{ctx.guidance}</p>
        </div>

        <Form.Check
          type="switch"
          id="prioritize-seasonal-switch"
          checked={prioritizeSeasonal}
          onChange={(e) => onTogglePrioritize(e.target.checked)}
          label={<span className="small fw-semibold text-dark">Ưu tiên xếp món đúng mùa lên đầu</span>}
        />
      </div>

      <Row className="g-2 mb-3">
        <Col xs={12} md={6}>
          <Form.Group controlId="seasonal-region-select">
            <Form.Label className="small fw-semibold text-muted mb-1">Vùng miền của bạn</Form.Label>
            <Form.Select
              size="sm"
              value={region}
              onChange={(e) => onChangeRegion(e.target.value)}
            >
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label} — {r.climate}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col xs={12} md={6}>
          <Form.Group controlId="seasonal-season-select">
            <Form.Label className="small fw-semibold text-muted mb-1">Mùa hiện tại</Form.Label>
            <Form.Select
              size="sm"
              value={season}
              onChange={(e) => onChangeSeason(e.target.value)}
            >
              {SEASONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
      </Row>

      <div className="mb-3">
        <div className="small fw-semibold text-dark mb-1">
          <i className="bi bi-basket2 text-success me-1" />
          Nông sản đúng mùa tại {ctx.region.label} (nhấn để tìm nhanh):
        </div>
        <div className="d-flex flex-wrap gap-1">
          {ctx.produce.map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant="outline-success"
              className="rounded-pill py-0 px-2"
              style={{ fontSize: '0.78rem' }}
              onClick={() => onPickIngredient?.(item)}
            >
              🌱 {item}
            </Button>
          ))}
        </div>
      </div>

      {topSeasonalRecipes.length > 0 && (
        <div className="pt-2 border-top">
          <div className="small fw-semibold text-dark mb-2">
            <i className="bi bi-stars text-warning me-1" />
            Món chay nổi bật phù hợp khí hậu {ctx.region.label} ({ctx.season.label}):
          </div>
          <Row className="g-2">
            {topSeasonalRecipes.map(({ recipe, suitability }) => (
              <Col xs={12} md={4} key={recipe.recipe_id}>
                <button
                  type="button"
                  className="btn btn-light border rounded-3 w-100 h-100 text-start p-2.5"
                  onClick={() => onSelectRecipe?.(recipe)}
                >
                  <div className="d-flex justify-content-between align-items-center gap-1 mb-1">
                    <strong className="small text-dark text-truncate">{recipe.recipe_name}</strong>
                    <Badge bg="success" pill>
                      {suitability.score}%
                    </Badge>
                  </div>
                  <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                    Đúng mùa: {suitability.matchedProduce.slice(0, 3).join(', ')}
                  </div>
                </button>
              </Col>
            ))}
          </Row>
        </div>
      )}
    </section>
  );
}
