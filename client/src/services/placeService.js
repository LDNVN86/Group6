// client/src/services/placeService.js
import apiClient from './apiClient.js';

const EARTH_RADIUS_M = 6371000;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

function distanceMeters(from, to) {
  if (![from?.lat, from?.lng, to?.lat, to?.lng].every(Number.isFinite)) return null;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export const placeService = {
  // Tìm quán chay lân cận theo tọa độ tâm, bán kính, chế độ ăn; kèm khoảng cách thực tế từ vị trí người dùng
  getNearbyPlaces: async (
    { lat, lng, userLat, userLng, radiusKm = 10, limit = 10, dietTypeId } = {},
    config = {}
  ) => {
    const response = await apiClient.get('/restaurants/nearby', {
      params: { lat, lng, radius: radiusKm, limit, dietTypeId: dietTypeId || undefined },
      ...config,
    });
    const user = { lat: userLat, lng: userLng };
    const places = (response?.data?.items || []).map((place) => ({
      ...place,
      id: place.restaurant_id,
      lat: place.latitude,
      lng: place.longitude,
      city: place.details?.city,
      hours: place.details?.hours,
      price_range: place.details?.price_range,
      separate: place.details?.separate_kitchen ?? null,
      menu: (place.menu || []).map((item) => ({ ...item, name: item.recipe_name })),
      distance_m: Number.isFinite(place.distance_km) ? Math.round(place.distance_km * 1000) : null,
      user_distance_m: distanceMeters(user, { lat: place.latitude, lng: place.longitude }),
    }));
    return { success: true, data: { places, center: response?.data?.center }, meta: { total: places.length } };
  },
};
