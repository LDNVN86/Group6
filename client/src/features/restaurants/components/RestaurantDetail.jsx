// D:/SWP391/SWP391/client/src/features/restaurants/components/RestaurantDetail.jsx
import { useState } from 'react';
import ContentDialog from '../../../components/common/ContentDialog.jsx';
import RestaurantImage from './RestaurantImage.jsx';
import { restaurantTypes } from '../../../constants/restaurantLabels.js';
import { restaurantDirections } from '../../../utils/restaurantDirections.js';
import { resolveRestaurantPhoto } from '../utils/nearbyHelpers.js';

const money = (value) => `${Number(value).toLocaleString('vi-VN')}đ`;

function splitMenuItems(place) {
  const rawMenu = Array.isArray(place.menu) ? place.menu : [];
  if (!rawMenu.length) return { bestSellers: [], otherDishes: [] };

  const hasFlags = rawMenu.some((item) => typeof item.is_best_seller === 'boolean');
  const bestSellers = hasFlags
    ? rawMenu.filter((item) => item.is_best_seller)
    : rawMenu.slice(0, 2);
  const bestSellerIds = new Set(bestSellers.map((item) => item.recipe_id ?? item.name));
  const otherDishes = rawMenu.filter((item) => !bestSellerIds.has(item.recipe_id ?? item.name));

  return { bestSellers, otherDishes };
}

export default function RestaurantDetail({
  place,
  otherPlaces = [],
  onSelectPlace,
  user,
  onReview,
  onClose,
}) {
  const [stars, setStars] = useState(5);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState('');
  const allReviews = Array.isArray(place.reviews) ? place.reviews : [];
  const { bestSellers, otherDishes } = splitMenuItems(place);
  const totalMenuCount = bestSellers.length + otherDishes.length;
  const priceRange = place.price_range;

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(place.address);
      setNotice('Đã sao chép địa chỉ.');
    } catch {
      setNotice('Không thể sao chép tự động. Bạn có thể chọn và sao chép dòng địa chỉ phía trên.');
    }
  }

  async function submitReview(event) {
    event.preventDefault();
    if (!text.trim()) {
      setNotice('Vui lòng nhập nội dung đánh giá.');
      return;
    }
    try {
      await onReview({ stars, text: text.trim() });
      setText('');
      setNotice('Đã gửi đánh giá của bạn.');
    } catch (e) {
      setNotice(e.message);
    }
  }

  return (
    <ContentDialog
      title={`Chi tiết ${place.name}`}
      onClose={onClose}
      className="cx-restaurant-detail-dialog"
      hideHeader
    >
      <div className="cx-restaurant-detail-hero">
        <RestaurantImage
          src={resolveRestaurantPhoto(place)}
          name={place.name}
          alt={`Ảnh quán ${place.name}`}
          type={place.type}
          dietTypeId={place.diet_type_id}
          isShop={place.type === 'shop'}
          variant="hero"
        />
        <button type="button" className="cx-detail-close" onClick={onClose} aria-label="Đóng chi tiết quán">
          ×
        </button>
        <div>
          <span>{restaurantTypes.find((item) => item.id === place.type)?.name}</span>
          <h2>{place.name}</h2>
        </div>
      </div>

      <div className="cx-restaurant-detail-body">
        <div className="cx-detail-stats">
          {[
            ['star-fill', 'Đánh giá chung', place.rating ? `${place.rating} / 5.0` : 'Chưa đánh giá'],
            ['clock-fill', 'Giờ mở cửa', place.hours || 'Chưa cập nhật'],
            ['tag-fill', 'Mức giá trung bình', place.proposed ? 'Chưa cập nhật' : priceRange || 'Chưa cập nhật'],
          ].map(([icon, label, value]) => (
            <div key={label}>
              <i className={`bi bi-${icon}`} aria-hidden="true" />
              <span>
                <small>{label}</small>
                <strong>{value}</strong>
              </span>
            </div>
          ))}
        </div>

        <div className="cx-detail-address">
          <div>
            <i className="bi bi-geo-alt-fill" aria-hidden="true" />
            <p>
              <strong>Địa chỉ:</strong>
              <span>{place.address}</span>
            </p>
          </div>
          <div className="cx-detail-address-actions">
            <a href={restaurantDirections(place)} target="_blank" rel="noreferrer">
              <i className="bi bi-sign-turn-right-fill" aria-hidden="true" /> Chỉ Đường Google Maps
            </a>
            <span>
              <i className="bi bi-telephone-fill" aria-hidden="true" /> {place.phone || 'Chưa có số liên hệ'}
            </span>
            <button type="button" onClick={copyAddress}>
              <i className="bi bi-copy" aria-hidden="true" /> Sao Chép Địa Chỉ
            </button>
          </div>
        </div>

        {!resolveRestaurantPhoto(place) && (
          <div className="cx-detail-photo-contribution">
            <div className="cx-photo-contrib-icon">
              <i className="bi bi-camera-fill" aria-hidden="true" />
            </div>
            <div className="cx-photo-contrib-text">
              <strong>Bạn từng ghé quán {place.name}?</strong>
              <p>
                Quán hiện chưa có ảnh thực tế. Hãy chia sẻ cảm nhận của bạn trong phần đánh giá bên dưới để giúp cộng đồng ẩm thực chay nhé!
              </p>
            </div>
          </div>
        )}

        <section className="cx-detail-menu">
          <div className="cx-detail-menu-header">
            <h3>
              <i className="bi bi-fork-knife" aria-hidden="true" /> Món Ăn Nổi Bật
            </h3>
            {totalMenuCount > 0 && (
              <span className="cx-detail-menu-count">{totalMenuCount} món trong thực đơn</span>
            )}
          </div>

          {bestSellers.length > 0 && (
            <div className="cx-detail-bestseller-group">
              <div className="cx-detail-menu-subtitle">
                <i className="bi bi-fire" aria-hidden="true" /> Best Seller của quán
              </div>
              <div className="cx-detail-menu-grid">
                {bestSellers.map((item) => (
                  <div key={item.recipe_id ?? item.name} className="cx-detail-menu-item is-bestseller">
                    <div className="cx-detail-menu-item-info">
                      <span className="cx-detail-bestseller-tag">
                        <i className="bi bi-fire" aria-hidden="true" /> Best Seller
                      </span>
                      <strong>{item.name || item.recipe_name}</strong>
                      {item.total_calories ? (
                        <small>{item.total_calories} kcal</small>
                      ) : null}
                    </div>
                    <span className="cx-detail-menu-price">
                      {item.price ? money(item.price) : 'Chưa cập nhật giá'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {otherDishes.length > 0 && (
            <div className="cx-detail-other-menu">
              <div className="cx-detail-menu-subtitle is-regular">
                <i className="bi bi-list-ul" aria-hidden="true" /> Thực đơn các món khác
              </div>
              <div className="cx-detail-menu-grid">
                {otherDishes.map((item) => (
                  <div key={item.recipe_id ?? item.name} className="cx-detail-menu-item">
                    <div className="cx-detail-menu-item-info">
                      <strong>{item.name || item.recipe_name}</strong>
                      {item.total_calories ? (
                        <small>{item.total_calories} kcal</small>
                      ) : null}
                    </div>
                    <span className="cx-detail-menu-price">
                      {item.price ? money(item.price) : 'Chưa cập nhật giá'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!totalMenuCount && <p>Quán chưa cập nhật thực đơn.</p>}
        </section>

        {otherPlaces.length > 0 && (
          <section className="cx-detail-suggestions" aria-label="Gợi ý quán chay khác">
            <div className="cx-detail-reviews-title">
              <h3>
                <i className="bi bi-stars" aria-hidden="true" /> Gợi Ý Khác
              </h3>
              <span>Khám phá thêm</span>
            </div>
            <div className="cx-detail-suggestions-grid">
              {otherPlaces.map((other) => {
                const topDish =
                  (other.best_sellers && other.best_sellers[0]) ||
                  (other.menu && other.menu[0]) ||
                  null;
                return (
                  <button
                    key={other.id}
                    type="button"
                    className="cx-detail-suggestion-card"
                    onClick={() => onSelectPlace?.(other)}
                  >
                    <RestaurantImage
                      src={resolveRestaurantPhoto(other)}
                      name={other.name}
                      alt={other.name}
                      type={other.type}
                      dietTypeId={other.diet_type_id}
                      isShop={other.isIngredientShop}
                      variant="card"
                    />
                    <div className="cx-detail-suggestion-info">
                      <strong>{other.name}</strong>
                      <small>
                        ⭐ {other.rating || '—'} · {other.city}
                      </small>
                      {topDish && (
                        <span className="cx-detail-suggestion-dish">
                          <i className="bi bi-fire" aria-hidden="true" /> {topDish.name || topDish.recipe_name}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <section className="cx-detail-reviews">
          <div className="cx-detail-reviews-title">
            <h3>
              <i className="bi bi-chat-fill" aria-hidden="true" /> Đánh Giá Từ Cộng Đồng ({allReviews.length})
            </h3>
            <span>Trải nghiệm thực tế</span>
          </div>
          {allReviews.map((review) => (
            <article key={review.id}>
              <span className="cx-review-avatar">
                <i className="bi bi-person-fill" aria-hidden="true" />
              </span>
              <div>
                <header>
                  <strong>{review.name}</strong>
                  <span>★ {review.stars}/5</span>
                </header>
                <p>{review.text}</p>
                <small>{new Date(review.date).toLocaleDateString('vi-VN')}</small>
              </div>
            </article>
          ))}
          {!allReviews.length && <p>Chưa có đánh giá. Thêm trải nghiệm đầu tiên của bạn.</p>}
        </section>

        <form className="cx-detail-review-form" onSubmit={submitReview}>
          <h3>Viết Đánh Giá Của Bạn</h3>
          <label>
            Số sao:
            <select value={stars} onChange={(event) => setStars(Number(event.target.value))}>
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {'★'.repeat(value)} ({value}/5)
                </option>
              ))}
            </select>
          </label>
          <label className="visually-hidden" htmlFor="restaurant-review">
            Nội dung đánh giá
          </label>
          <textarea
            id="restaurant-review"
            value={text}
            onChange={(event) => setText(event.target.value)}
            required
            maxLength={1000}
            placeholder="Chia sẻ trải nghiệm về không gian, thái độ phục vụ và hương vị món ăn..."
            rows={3}
          />
          <div>
            <button type="submit" disabled={!user}>
              Gửi Đánh Giá
            </button>
          </div>
        </form>
        {notice && (
          <p className="cx-detail-notice" role="status">
            {notice}
          </p>
        )}
        <p className="cx-detail-disclaimer">Liên hệ quán để biết thực đơn và giờ mở cửa mới nhất.</p>
      </div>

      <footer className="cx-restaurant-detail-footer">
        <button type="button" onClick={onClose}>
          Đóng
        </button>
      </footer>
    </ContentDialog>
  );
}
