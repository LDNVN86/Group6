import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { todayVN, requireFuture, requireToday } from '../src/modules/meal-plans/day.js';
import { weekRangeOf, syncDiary, getJournal, setMealPlan, applyAiMealPlan, deleteDiaryEntry, addDiaryEntry } from '../src/modules/workspace/workspace.service.js';
import { prisma } from '../src/config/prisma.js';
import { updateMe, getMe } from '../src/modules/auth/auth.service.js';

test('Vietnam midnight rolls Sunday into the new ISO week', () => {
  const sunday = todayVN(new Date('2026-12-20T16:59:59Z'));
  const monday = todayVN(new Date('2026-12-20T17:00:00Z'));
  assert.equal(sunday, '2026-12-20');
  assert.equal(monday, '2026-12-21');
  assert.equal(weekRangeOf(monday).monday.toISOString().slice(0, 10), monday);
  assert.throws(() => requireFuture(todayVN()));
  assert.throws(() => requireToday('2001-01-01'));
});

test('isolated PostgreSQL: catch-up, menu locks, AI replacement, manual extras and avatar',
  { skip: process.env.JOURNAL_TEST_DB !== '1' }, async t => {
    const { user_id: id } = await prisma.user.create({ data: {
      email: randomUUID() + '@example.org', full_name: 'Test', password_hash: 'disabled',
    } });
    const { recipe_id } = await prisma.recipe.create({ data: { recipe_name: 'Phở', total_calories: 300 } });
    t.after(async () => {
      await prisma.user.delete({ where: { user_id: id } });
      await prisma.recipe.delete({ where: { recipe_id } });
    });
    const avatar = 'data:image/jpeg;base64,/9j/2Q==';
    await updateMe(id, { avatar });
    assert.equal((await getMe(id)).user.avatar, avatar);
    await updateMe(id, { avatar: null });
    assert.equal((await getMe(id)).user.avatar, null);

    const today = todayVN();
    const offset = n => new Date(Date.parse(today) + n * 86400000).toISOString().slice(0, 10);
    await prisma.mealPlan.create({ data: {
      user_id: id, start_date: new Date(offset(-3)), end_date: new Date(today),
      details: { create: [1, 2, 3, 4].map(day_of_week => ({ day_of_week, recipe_id, meal_type: 'LUNCH' })) },
    } });
    await Promise.all([syncDiary(id), syncDiary(id), syncDiary(id)]);
    const before = (await getJournal(id)).days;
    assert.equal(Object.keys(before).length, 4);
    assert.equal(before[today].length, 1);
    assert.equal(before[today][0].planned, true);
    await assert.rejects(deleteDiaryEntry(id, before[today][0].id));
    await assert.rejects(setMealPlan(id, { date: today, group: 'LUNCH', recipe_id }));
    await assert.rejects(setMealPlan(id, { date: offset(-1), group: 'BREAKFAST', recipe_id }));
    await assert.rejects(addDiaryEntry(id, { date: offset(1) }));
    const added = await addDiaryEntry(id, { date: today, name: 'Táo', group: 'SNACK', serving: '1', calories: 50 });
    await deleteDiaryEntry(id, added.diary_id);
    await setMealPlan(id, { date: offset(1), group: 'LUNCH', recipe_id });
    const generation = await prisma.aiGeneration.create({ data: {
      userId: id, type: 'MEAL_PLAN', status: 'COMPLETED', modelName: 'fixture', requestPayload: {}, promptMessages: [],
      responsePayload: { weeklyPlan: Array.from({ length: 7 }, () => ({ lunch: { name: 'Salad', estimatedCalories: 250 } })) },
    } });
    await applyAiMealPlan(id, { generationId: generation.id, date: offset(1) });
    const after = await getJournal(id);
    assert.deepEqual(after.days, before);
    assert.equal(after.customPlans[offset(1)].lunch.name, 'Salad');
    assert.equal(after.days[offset(1)], undefined);
    await setMealPlan(id, { date: offset(1), group: 'LUNCH', recipe_id: null });
    const cleared = await getJournal(id);
    assert.equal(cleared.customPlans[offset(1)]?.lunch, undefined);
    assert.equal(cleared.plans[offset(1)]?.lunch, undefined);
    const second = await prisma.user.create({ data: {
      email: randomUUID() + '@example.org', full_name: 'Second', password_hash: 'disabled',
    } });
    try {
      await setMealPlan(second.user_id, { date: today, group: 'BREAKFAST', recipe_id,
        initialMeals: [{ group: 'LUNCH', recipe_id }] });
      const initial = (await getJournal(second.user_id)).days[today];
      assert.equal(initial.length, 2);
      await assert.rejects(setMealPlan(second.user_id, { date: today, group: 'DINNER', recipe_id }));
      await prisma.recipe.update({ where: { recipe_id }, data: { recipe_name: 'New', total_calories: 111 } });
      assert.deepEqual((await getJournal(second.user_id)).days[today], initial);
    } finally {
      await prisma.user.delete({ where: { user_id: second.user_id } });
    }
  });
