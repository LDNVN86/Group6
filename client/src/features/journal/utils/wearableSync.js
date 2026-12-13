const STORAGE_PREFIX = 'chayxanh-wearable-sync-v1';

export const WEARABLE_PROVIDERS = [
  { id: 'apple_health', name: 'Apple Health', icon: 'bi-heart-pulse-fill', accent: 'danger', desc: 'iPhone & Apple Watch' },
  { id: 'google_fit', name: 'Google Fit', icon: 'bi-activity', accent: 'primary', desc: 'Android & Wear OS' },
  { id: 'wearable', name: 'Garmin / Mi Fit', icon: 'bi-smartwatch', accent: 'success', desc: 'Đồng hồ thể thao & vòng đeo tay' },
];

function storageKey(userId) {
  return `${STORAGE_PREFIX}:${userId || 'guest'}`;
}

export function loadWearableState(userId) {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveWearableState(userId, state) {
  try {
    if (!state) {
      localStorage.removeItem(storageKey(userId));
    } else {
      localStorage.setItem(storageKey(userId), JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Generates realistic synced wearable telemetry for the selected date & provider.
 */
export function buildSyncedSnapshot(providerId, date, activityMultiplier = 1) {
  const seed = String(date || '')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const baseSteps = 5400 + ((seed * 137) % 4800);
  const steps = Math.round(baseSteps * activityMultiplier);
  const activeCaloriesBurned = Math.round(steps * 0.042);
  const restingHeartRate = 62 + (seed % 11);
  const activeMinutes = Math.round(steps / 115);

  return {
    connected: true,
    providerId,
    syncedDate: date,
    lastSyncedAt: new Date().toISOString(),
    steps,
    activeCaloriesBurned,
    restingHeartRate,
    activeMinutes,
  };
}

/**
 * Compares FoodDiary intake against target + wearable active burn and recommends
 * real-time meal adjustments (REQ-USR-12).
 */
export function evaluateCalorieAdjustment({ actualIntake = 0, targetCalories = 1800, activeBurn = 0 }) {
  const safeTarget = targetCalories > 0 ? targetCalories : 1800;
  const adjustedTarget = safeTarget + activeBurn;
  const netBalance = actualIntake - adjustedTarget;

  if (netBalance < -350) {
    return {
      status: 'UNDER',
      badge: 'Cần bổ sung năng lượng',
      variant: 'info',
      adjustedTarget,
      delta: Math.abs(Math.round(netBalance)),
      summary: `Bạn đã đốt thêm ${activeBurn} kcal qua vận động. Thực tế nạp (${Math.round(actualIntake)} kcal) đang thiếu ${Math.abs(Math.round(netBalance))} kcal so với mức điều chỉnh (${adjustedTarget} kcal).`,
      suggestedMeal: {
        name: 'Sinh tố bơ hạt chia & đậu hũ áp chảo (Điều chỉnh sau vận động)',
        calories: Math.min(420, Math.max(220, Math.abs(Math.round(netBalance)))),
        protein: 18,
        carbs: 32,
        fat: 14,
      },
    };
  }

  if (netBalance > 200) {
    return {
      status: 'OVER',
      badge: 'Vượt mục tiêu điều chỉnh',
      variant: 'warning',
      adjustedTarget,
      delta: Math.round(netBalance),
      summary: `Lượng calo đã nạp (${Math.round(actualIntake)} kcal) vượt mức mục tiêu sau vận động (${adjustedTarget} kcal) khoảng ${Math.round(netBalance)} kcal. Gợi ý chọn bữa kế tiếp nhẹ bụng, ít tinh bột.`,
      suggestedMeal: {
        name: 'Canh rong biển nấm kim châm thanh đạm (Điều chỉnh giảm tải)',
        calories: 140,
        protein: 9,
        carbs: 12,
        fat: 4,
      },
    };
  }

  return {
    status: 'BALANCED',
    badge: 'Cân bằng tối ưu',
    variant: 'success',
    adjustedTarget,
    delta: Math.abs(Math.round(netBalance)),
    summary: `Lượng nạp (${Math.round(actualIntake)} kcal) đang rất sát mục tiêu đã hiệu chỉnh theo vận động (${adjustedTarget} kcal). Tiếp tục duy trì thực đơn AI gợi ý!`,
    suggestedMeal: null,
  };
}
