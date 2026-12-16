// d:/Projects/FPT/SWP391/client/src/pages/Restaurants.jsx
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { restaurantTypes } from '../constants/restaurantLabels.js';
import { useDatabase } from '../hooks/useDatabase.js';
import { workspaceService } from '../services/workspaceService.js';
import { normalizeSearch } from '../utils/recipeFilters.js';
import RestaurantImage from '../features/restaurants/components/RestaurantImage.jsx';
import ContentDialog from '../components/common/ContentDialog.jsx';
import RestaurantDetail from '../features/restaurants/components/RestaurantDetail.jsx';
import RestaurantProposalForm from '../features/restaurants/components/RestaurantProposalForm.jsx';
import NearbyPlaces from '../features/restaurants/components/NearbyPlaces.jsx';
import RestaurantMap from '../features/restaurants/components/RestaurantMap.jsx';
import { hasCoordinates, restaurantDirections } from '../utils/restaurantDirections.js';
import { resolveRestaurantPhoto, isVegetarianPlace } from '../features/restaurants/utils/nearbyHelpers.js';
import { compareRestaurantPrices } from '../features/restaurants/utils/restaurantSort.js';

const typeName = (type) =>
  type === 'external'
    ? 'Quán từ ZIOMAP'
    : restaurantTypes.find((item) => item.id === type)?.name || type;
const directions = restaurantDirections;
const formatPrice = (value) => (value ? `${Number(value).toLocaleString('vi-VN')}đ` : '');

function getBestSellers(place) {
  if (Array.isArray(place?.best_sellers) && place.best_sellers.length > 0) {
    return place.best_sellers;
  }
  const menu = Array.isArray(place?.menu) ? place.menu : [];
  const flagged = menu.filter((item) => item.is_best_seller);
  return flagged.length > 0 ? flagged : menu.slice(0, 2);
}

function rankOtherSuggestions(focused, candidates) {
  if (!focused) return candidates;
  const focusedCity = focused.city;
  return [...candidates].sort((a, b) => {
    const aSameCity = focusedCity && a.city === focusedCity ? 1 : 0;
    const bSameCity = focusedCity && b.city === focusedCity ? 1 : 0;
    if (aSameCity !== bSameCity) return bSameCity - aSameCity;
    return (b.rating ?? 0) - (a.rating ?? 0);
  });
}

export default function Restaurants() {
  const { data, user, reload } = useDatabase();
  const [searchParams, setSearchParams] = useSearchParams();
  const places = (data.restaurants || []).filter(isVegetarianPlace);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [city, setCity] = useState('all');
  const [sort, setSort] = useState('rating');
  const [selectedId, setSelectedId] = useState(() => {
    const paramId = searchParams.get('restaurantId');
    if (!paramId) return null;
    const numeric = Number(paramId);
    return Number.isNaN(numeric) ? paramId : numeric;
  });
  const [nearbyPlaces, setNearbyPlaces] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [searchContext, setSearchContext] = useState(null);
  const [proposing, setProposing] = useState(false);
  const [notice, setNotice] = useState('');
  const [detail, setDetail] = useState(null);
  const map = useRef(null);
  const list = useRef(null);

  const paramRestaurantId = searchParams.get('restaurantId');

  // Đồng bộ khi người dùng click 1 quán từ Trang chủ (/quan-chay?restaurantId=...)
  useEffect(() => {
    if (!paramRestaurantId) return;
    const matched = places.find(
      (p) => String(p.id) === String(paramRestaurantId) || String(p.restaurant_id) === String(paramRestaurantId)
    );
    if (matched) {
      setSelectedId(matched.id);
      list.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [paramRestaurantId, places]);

  const search = normalizeSearch(query.trim());
  const sorted = places
    .filter(
      (place) =>
        (type === 'all' || place.type === type) &&
        (city === 'all' || place.city === city) &&
        normalizeSearch(`${place.name} ${place.address} ${place.dishes}`).includes(search)
    )
    .sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name, 'vi')
        : sort === 'price'
          ? compareRestaurantPrices(a, b)
          : b.rating - a.rating
    );

  const visibleNearby = nearbyPlaces
    .filter(isVegetarianPlace)
    .filter((place) => !places.some((p) => p.id === place.restaurant_id || p.id === place.id))
    .filter(
      (place) =>
        (type === 'all' || place.type === type) &&
        (city === 'all' || place.city === city) &&
        normalizeSearch(`${place.name} ${place.address}`).includes(search)
    );

  // Quán đích danh mà người dùng vừa click (từ trang chủ, danh sách, bản đồ hoặc tìm gần tôi)
  const focusedPlace =
    selectedId !== null
      ? places.find((place) => String(place.id) === String(selectedId)) ||
        visibleNearby.find((place) => String(place.id) === String(selectedId)) ||
        null
      : null;

  const otherSuggestions = focusedPlace
    ? rankOtherSuggestions(
        focusedPlace,
        sorted.filter((place) => String(place.id) !== String(focusedPlace.id))
      )
    : [];

  const filtered = focusedPlace ? [focusedPlace, ...otherSuggestions] : sorted;
  const mapPlaces = focusedPlace
    ? [focusedPlace, ...otherSuggestions, ...visibleNearby.filter((p) => String(p.id) !== String(focusedPlace.id))]
    : [...filtered, ...visibleNearby];
  const selected = focusedPlace || mapPlaces[0];
  const hasLocation = mapPlaces.some(hasCoordinates);
  const mapSelection = hasCoordinates(selected) ? selected : mapPlaces.find(hasCoordinates);

  function selectPlace(place, { openDetail = false } = {}) {
    setQuery('');
    setType('all');
    setCity('all');
    const matchedInCatalog = places.find(
      (p) => String(p.id) === String(place.restaurant_id ?? place.id) || String(p.id) === String(place.id)
    );
    const resolved = matchedInCatalog || place;
    setSelectedId(resolved.id);
    setSearchParams({ restaurantId: String(resolved.id) }, { replace: true });
    if (openDetail) {
      setDetail(resolved);
    }
    list.current?.scrollTo({ top: 0, behavior: 'smooth' });
    map.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function clearFocus() {
    setSelectedId(null);
    setSearchParams({}, { replace: true });
  }

  async function addProposal(proposal) {
    const place = await workspaceService.suggestRestaurant(proposal);
    await reload();
    setQuery('');
    setType('all');
    setCity('all');
    const nextId = place.restaurant_id || place.id;
    setSelectedId(nextId);
    setSearchParams({ restaurantId: String(nextId) }, { replace: true });
    setProposing(false);
    setNotice('Đã thêm địa điểm mới.');
  }

  function renderRestaurantCard(place, { isFocused = false } = {}) {
    const bestSellers = getBestSellers(place);
    const totalMenuCount = Array.isArray(place.menu) ? place.menu.length : 0;
    const remainingMenuCount = Math.max(0, totalMenuCount - bestSellers.length);

    return (
      <article
        className={`cx-restaurant-card ${selected?.id === place.id ? 'is-selected' : ''} ${isFocused ? 'is-focused' : ''}`}
        key={place.id}
      >
        <div
          className="cx-restaurant-summary cx-restaurant-summary-clickable"
          role="button"
          tabIndex={0}
          onClick={() => selectPlace(place)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              selectPlace(place);
            }
          }}
          aria-label={`Chọn quán ${place.name}`}
        >
          <RestaurantImage
            src={resolveRestaurantPhoto(place)}
            name={place.name}
            alt={`Ảnh quán ${place.name}`}
            type={place.type}
            dietTypeId={place.diet_type_id}
            isShop={place.isIngredientShop}
            variant="card"
          />
          <div>
            <div className="cx-restaurant-badges-row">
              <span className={`cx-restaurant-type is-${place.type}`}>
                {typeName(place.type)}
              </span>
              {isFocused && (
                <span className="cx-restaurant-focused-pill">
                  <i className="bi bi-pin-angle-fill" aria-hidden="true" /> Đang xem
                </span>
              )}
            </div>
            <h2>{place.name}</h2>
            <p>
              <i className="bi bi-geo-alt-fill" aria-hidden="true" /> {place.address}
            </p>
            <div className="cx-restaurant-meta">
              <span>
                <i className="bi bi-star-fill" aria-hidden="true" />{' '}
                {place.rating ? `${place.rating} (${place.reviews?.length ?? 0})` : 'Chưa đánh giá'}
              </span>
              <span>▣ {place.price}</span>
              <span>{place.proposed ? 'Đề xuất mới' : place.city}</span>
            </div>
          </div>
        </div>

        <div className="cx-restaurant-kitchen">
          <div>
            <span>
              🍳 Dụng cụ nấu riêng:{' '}
              <strong>
                {place.separate
                  ? '✓ Có bếp riêng'
                  : place.type === 'shop'
                    ? 'Cửa hàng'
                    : 'Chưa xác minh'}
              </strong>
            </span>
            <span>⏰ {place.hours}</span>
          </div>

          {bestSellers.length > 0 ? (
            <div className="cx-restaurant-bestsellers">
              <span className="cx-restaurant-bestsellers-label">
                <i className="bi bi-fire" aria-hidden="true" /> Best Seller:
              </span>
              <div className="cx-restaurant-bestsellers-list">
                {bestSellers.map((dish) => (
                  <span key={dish.recipe_id || dish.name} className="cx-bestseller-chip">
                    <strong>{dish.name || dish.recipe_name}</strong>
                    {dish.price ? <small>{formatPrice(dish.price)}</small> : null}
                  </span>
                ))}
                {remainingMenuCount > 0 && (
                  <span className="cx-bestseller-more">+{remainingMenuCount} món khác</span>
                )}
              </div>
            </div>
          ) : (
            <p>
              <strong>Món ăn nổi bật:</strong> {place.dishes || 'Đang cập nhật thực đơn'}
            </p>
          )}
        </div>

        <div className="cx-restaurant-card-actions">
          <button
            className="cx-restaurant-detail-button"
            type="button"
            onClick={() => selectPlace(place, { openDetail: true })}
          >
            <i className="bi bi-info-circle" aria-hidden="true" /> Chi Tiết &amp; Menu
          </button>
          <a
            href={directions(place, userLocation)}
            target="_blank"
            rel="noreferrer"
            title="Chỉ đường từ vị trí của bạn"
          >
            <i className="bi bi-sign-turn-right-fill" aria-hidden="true" /> Chỉ Đường
          </a>
          <button type="button" onClick={() => selectPlace(place)}>
            <i className="bi bi-crosshair" aria-hidden="true" /> Xem Bản Đồ
          </button>
        </div>
      </article>
    );
  }

  const activeDetailPlace = detail
    ? places.find((p) => String(p.id) === String(detail.id)) || detail
    : null;
  const detailSuggestions = activeDetailPlace
    ? rankOtherSuggestions(
        activeDetailPlace,
        places.filter((p) => String(p.id) !== String(activeDetailPlace.id))
      ).slice(0, 4)
    : [];

  return (
    <main className="cx-discovery-page cx-restaurants-page flex-grow-1">
      <section className="cx-restaurant-toolbar" aria-labelledby="restaurants-title">
        <div className="cx-restaurant-heading">
          <span className="cx-restaurant-heading-icon">
            <i className="bi bi-map-fill" aria-hidden="true" />
          </span>
          <div>
            <h1 id="restaurants-title">Bản Đồ Quán Chay &amp; Nhà Hàng Minh Bạch</h1>
            <p>
              Phân loại: Thuần Chay, Chay Phật Giáo, Bếp Chay Riêng &amp; Cửa Hàng Nguyên Liệu.
            </p>
          </div>
          <button
            className="cx-propose-button"
            type="button"
            disabled={!user}
            onClick={() => setProposing(true)}
          >
            <i className="bi bi-plus-circle-fill" aria-hidden="true" /> Đề Xuất Quán Chay Mới
          </button>
        </div>
        <div className="cx-restaurant-controls">
          <div className="cx-discovery-search">
            <i className="bi bi-search" aria-hidden="true" />
            <label className="visually-hidden" htmlFor="restaurant-search">
              Tìm quán chay
            </label>
            <input
              id="restaurant-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm tên quán, địa chỉ, món ăn..."
            />
          </div>
          <label>
            <span className="visually-hidden">Phân loại quán</span>
            <select
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              <option value="all">☀ Tất Cả Nhãn Minh Bạch</option>
              {restaurantTypes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="visually-hidden">Khu vực</span>
            <select
              value={city}
              onChange={(event) => setCity(event.target.value)}
            >
              <option value="all">📍 Tất Cả Khu Vực</option>
              {Array.from(new Set(places.map((place) => place.city))).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="visually-hidden">Sắp xếp quán</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="rating">⭐ Đánh Giá Cao Nhất</option>
              <option value="price">💵 Giá món thấp nhất trước</option>
              <option value="name">🔤 Tên Quán A – Z</option>
            </select>
          </label>
        </div>
        <p className="cx-restaurant-demo-note">
          <i className="bi bi-info-circle" aria-hidden="true" /> Click vào bất kỳ quán nào để xem đích danh quán đó kèm menu Best Seller; các quán còn lại sẽ hiển thị ở mục Gợi ý khác.
        </p>
      </section>

      <NearbyPlaces
        onResults={setNearbyPlaces}
        onSelect={selectPlace}
        onUserLocationChange={setUserLocation}
        onSearchContextChange={setSearchContext}
      />

      {notice && (
        <div className="cx-restaurant-notice" role="status">
          {notice}
          <button type="button" aria-label="Đóng thông báo" onClick={() => setNotice('')}>
            ×
          </button>
        </div>
      )}

      <div className="cx-restaurant-workspace">
        <section className="cx-restaurant-list" aria-label="Danh sách quán chay" ref={list}>
          <p className="visually-hidden" role="status">
            Hiển thị {filtered.length} địa điểm phù hợp.
          </p>

          {focusedPlace ? (
            <>
              <div className="cx-restaurant-section-bar is-focused">
                <span>
                  <i className="bi bi-geo-alt-fill" aria-hidden="true" /> Quán bạn đang chọn
                </span>
                <button type="button" onClick={clearFocus}>
                  Xem tất cả ({places.length})
                </button>
              </div>
              {renderRestaurantCard(focusedPlace, { isFocused: true })}

              {otherSuggestions.length > 0 && (
                <>
                  <div className="cx-restaurant-section-bar is-suggestions">
                    <span>
                      <i className="bi bi-stars" aria-hidden="true" /> Gợi ý khác ({otherSuggestions.length})
                    </span>
                    <small>Ưu tiên cùng khu vực &amp; đánh giá cao</small>
                  </div>
                  {otherSuggestions.map((place) => renderRestaurantCard(place))}
                </>
              )}
            </>
          ) : (
            filtered.map((place) => renderRestaurantCard(place))
          )}

          {!filtered.length && (
            <div className="cx-discovery-empty">
              <i className="bi bi-shop" aria-hidden="true" />
              <h2>Chưa tìm thấy quán phù hợp</h2>
              <p>Thử đổi từ khóa hoặc khu vực.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCity('all');
                  setType('all');
                  clearFocus();
                }}
              >
                Xóa bộ lọc
              </button>
            </div>
          )}
        </section>

        <section className="cx-restaurant-map" ref={map} aria-label="Bản đồ quán chay">
          <div className="cx-restaurant-map-heading">
            <strong>
              <i className="bi bi-crosshair" aria-hidden="true" />{' '}
              {focusedPlace ? `Đang xem: ${focusedPlace.name}` : 'Bản Đồ Quán Chay'}
            </strong>
            <span>
              {selected?.city || 'Không có địa điểm'} · {mapPlaces.length} kết quả
            </span>
          </div>
          {hasLocation ? (
            <RestaurantMap
              places={mapPlaces}
              selected={mapSelection}
              onSelect={selectPlace}
              userLocation={userLocation}
              searchCenter={searchContext?.center}
              searchRadius={searchContext?.radius}
            />
          ) : (
            <div className="cx-map-no-results">
              <i className="bi bi-map" aria-hidden="true" />
              <p>Chọn bộ lọc khác để hiển thị địa điểm trên bản đồ.</p>
            </div>
          )}
        </section>
      </div>

      {activeDetailPlace && (
        <RestaurantDetail
          key={activeDetailPlace.id}
          place={activeDetailPlace}
          otherPlaces={detailSuggestions}
          onSelectPlace={(otherPlace) => selectPlace(otherPlace, { openDetail: true })}
          user={user}
          onClose={() => setDetail(null)}
          onReview={async (review) => {
            await workspaceService.reviewRestaurant(activeDetailPlace.id, {
              stars: review.stars,
              text: review.text,
            });
            await reload();
          }}
        />
      )}

      {proposing && (
        <ContentDialog title="Đề Xuất Quán Chay Mới" onClose={() => setProposing(false)}>
          <RestaurantProposalForm onSubmit={addProposal} />
        </ContentDialog>
      )}
    </main>
  );
}
