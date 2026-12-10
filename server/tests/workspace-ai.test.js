import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bmiCategoryOf, matchesAnyTerm, normalizeText, targetDailyCalories } from '../src/modules/ai/ai.mealPlanner.js';
import { aiChatSchema, weeklyMealPlanSchema } from '../src/modules/ai/ai.validation.js';
import { nextQuotaReset } from '../src/middleware/guestQuota.middleware.js';
import { weekRangeOf } from '../src/modules/workspace/workspace.service.js';
import { diaryEntrySchema, suggestRestaurantSchema } from '../src/modules/workspace/workspace.validation.js';

describe('AI meal planner helpers (REQ-USR-04, REQ-NFR-03)', () => {
  it('matches allergens regardless of accents and letter case', () => {
    const terms = ['Đậu Phộng', 'hạt chia'].map(normalizeText);
    assert.equal(matchesAnyTerm('Bơ đậu phộng', terms), true);
    assert.equal(matchesAnyTerm('Hạt chia hữu cơ', terms), true);
    assert.equal(matchesAnyTerm('Đậu hũ trắng', terms), false);
    assert.equal(matchesAnyTerm('Đậu hũ trắng', []), false);
  });

  it('estimates daily calories from body metrics, activity and goal', () => {
    const base = { heightCm: 170, weightKg: 66.5, age: 26, gender: 'male', activityLevel: 'light', goal: 'maintenance' };
    assert.equal(targetDailyCalories(base), 2203);
    assert.equal(targetDailyCalories({ ...base, goal: 'weight_loss' }), 1803);
    assert.equal(targetDailyCalories({ ...base, goal: 'muscle_gain' }), 2503);
    assert.equal(targetDailyCalories({ heightCm: 140, weightKg: 30, age: 80, gender: 'female', activityLevel: 'sedentary', goal: 'weight_loss' }), 1200);
  });

  it('classifies BMI with the Asia-Pacific thresholds', () => {
    assert.deepEqual([17, 21, 23.5, 27].map(bmiCategoryOf), ['Thiếu cân', 'Bình thường', 'Thừa cân', 'Béo phì']);
  });

  it('validates meal plan and chat requests', () => {
    assert.equal(weeklyMealPlanSchema.safeParse({ heightCm: 170, weightKg: 60 }).success, true);
    assert.equal(weeklyMealPlanSchema.parse({ heightCm: 170, weightKg: 60 }).days, 7);
    assert.equal(weeklyMealPlanSchema.safeParse({ heightCm: 40, weightKg: 60 }).success, false);
    assert.equal(weeklyMealPlanSchema.safeParse({ heightCm: 170, weightKg: 60, days: 8 }).success, false);
    assert.equal(aiChatSchema.safeParse({ message: '  ' }).success, false);
    assert.equal(aiChatSchema.safeParse({ message: 'Xin chào', history: [{ role: 'system', content: 'x' }] }).success, false);
  });

  it('resets the guest quota at the next midnight in Vietnam (REQ-GST-02)', () => {
    const reset = new Date(nextQuotaReset());
    assert.equal(reset.getUTCHours(), 17);
    assert.ok(reset.getTime() > Date.now());
    assert.ok(reset.getTime() - Date.now() <= 24 * 60 * 60 * 1000);
  });
});

describe('Workspace journal helpers', () => {
  it('finds the Monday-Sunday week of a date', () => {
    const iso = ({ monday, sunday }) => [monday, sunday].map((date) => date.toISOString().slice(0, 10));
    assert.deepEqual(iso(weekRangeOf('2026-12-10')), ['2026-12-07', '2026-12-13']);
    assert.deepEqual(iso(weekRangeOf('2026-12-07')), ['2026-12-07', '2026-12-13']);
    assert.deepEqual(iso(weekRangeOf('2026-12-13')), ['2026-12-07', '2026-12-13']);
  });

  it('validates diary entries and restaurant proposals', () => {
    const entry = { date: '2026-12-10', group: 'LUNCH', name: 'Cơm chay', calories: 400 };
    assert.equal(diaryEntrySchema.parse(entry).serving, '1 phần');
    assert.equal(diaryEntrySchema.safeParse({ ...entry, date: '2026-02-30' }).success, false);
    assert.equal(diaryEntrySchema.safeParse({ ...entry, calories: -1 }).success, false);
    const place = { name: 'Quán Chay', address: '1 Lê Lợi', city: 'TP.HCM', diet_type_id: 1, latitude: 10.77, longitude: 106.7 };
    assert.equal(suggestRestaurantSchema.safeParse(place).success, true);
    assert.equal(suggestRestaurantSchema.safeParse({ ...place, isIngredientShop: true }).success, false);
    assert.equal(suggestRestaurantSchema.safeParse({ ...place, latitude: 120 }).success, false);
  });
});
