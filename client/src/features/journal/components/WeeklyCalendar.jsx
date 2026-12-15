import { useState } from 'react';
import ContentDialog from '../../../components/common/ContentDialog.jsx';
import { mealGroups } from '../../../utils/journal.js';
import { normalizeSearch } from '../../../utils/recipeFilters.js';
import MealPlanDialog from '../../mealPlan/components/MealPlanDialog.jsx';
import '../styles/calendar.css';

const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const short = day => day.slice(8) + '/' + day.slice(5, 7);
const shift = (day, weeks) => new Date(Date.parse(day) + weeks * 604800000).toISOString().slice(0, 10);

function Photo({ recipe, icon }) {
  const [failed, setFailed] = useState(false);
  return recipe?.image && !failed
    ? <img src={recipe.image} alt="" loading="lazy" onError={() => setFailed(true)} />
    : <i className={'bi bi-' + icon + ' wc-placeholder'} aria-hidden="true" />;
}

export default function WeeklyCalendar({ week, date, today, setDate, data, user, catalog, goal, onChange, onView }) {
  const [draft, setDraft] = useState({});
  const [slot, setSlot] = useState(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState(false);
  const [editingDay, setEditingDay] = useState(null);
  const recipes = new Map(catalog.recipes.map(r => [String(r.recipe_id), r]));
  const allergies = new Set(user.allergies?.map(a => a.ingredient_id));
  const conflicts = recipe => recipe?.recipeIngredients?.filter(p => allergies.has(p.ingredient_id)).map(p => p.ingredient.name) || [];

  const results = slot ? catalog.recipes.filter(r => normalizeSearch(r.recipe_name).includes(normalizeSearch(query))) : [];

  function menu(day, group) {
    if (day < today) return data.days[day]?.find(m => m.planned && m.group === group);
    const hasDraft = day === today && Object.prototype.hasOwnProperty.call(draft, group);
    const recipeId = hasDraft ? draft[group] : data.plans[day]?.[group];
    if (hasDraft && !recipeId) return null;
    const recipe = recipes.get(String(recipeId));
    return recipe ? { name: recipe.recipe_name, calories: recipe.total_calories, recipe_id: recipe.recipe_id }
      : data.customPlans?.[day]?.[group] || data.days?.[day]?.find(m => m.planned && m.group === group);
  }

  async function commitToday() {
    const [first, ...rest] = Object.entries(draft).filter(([, id]) => id)
      .map(([group, recipe_id]) => ({ group: group.toUpperCase(), recipe_id }));
    if (!first || busy) return;
    setBusy(true);
    try {
      if (await onChange(today, first.group, first.recipe_id, rest)) setDraft({});
    } finally { setBusy(false); }
  }

  async function choose(id) {
    if (slot.day === today) {
      setDraft({ ...draft, [slot.group.id]: id });
      setSlot(null);
      return;
    }
    setBusy(true);
    try {
      if (await onChange(slot.day, slot.group.id, id)) setSlot(null);
      else setSlot(prev => ({ ...prev, error: 'Không thể cập nhật. Hãy tải lại lịch và thử lại.' }));
    } finally { setBusy(false); }
  }

  const selectedIndex = week.indexOf(date);
  const isPast = date < today;
  const isToday = date === today;
  const isLockedToday = isToday && Boolean(data.days[date]?.length);
  const isEditing = editingDay === date && !isPast && !isLockedToday;
  const meals = mealGroups.map(group => menu(date, group.id));
  const kcal = Math.round(meals.reduce((sum, meal) => sum + (meal?.calories || 0), 0));

  return <section className="wc" aria-label="Kế hoạch tuần">
    <header>
      <div><h1>Thực đơn tuần</h1><p>{short(week[0])} – {short(week[6])}/{week[6].slice(0, 4)} · {goal ? goal + ' kcal/ngày' : 'Chưa đặt mục tiêu'}</p></div>
      <div className="wc-controls">
        <button aria-label="Tuần trước" onClick={() => { setEditingDay(null); setDate(shift(date, -1)); }}><i className="bi bi-chevron-left" /></button>
        <button onClick={() => { setEditingDay(null); setDate(today); }}>Hôm nay</button>
        <button aria-label="Tuần sau" onClick={() => { setEditingDay(null); setDate(shift(date, 1)); }}><i className="bi bi-chevron-right" /></button>
        {week[6] >= today && <button className="wc-ai" onClick={() => setAi(true)}><i className="bi bi-stars" /> Tạo menu AI</button>}
      </div>
    </header>
    <div className="wc-days" aria-label="Chọn ngày trong tuần">{week.map((day, i) =>
      <button key={day} aria-pressed={date === day} className={day === today ? 'is-today' : ''}
        onClick={() => { setEditingDay(null); setDate(day); }}>{labels[i]}<strong>{day.slice(8)}</strong>
        {mealGroups.some(group => menu(day, group.id)) && <i aria-label="Có thực đơn" />}</button>)}</div>
    <article className={['wc-selected-day', isToday ? 'current' : '', isPast || isLockedToday ? 'locked' : ''].join(' ')}>
      <header><div><h2>{isToday ? 'Hôm nay' : labels[selectedIndex]} · {short(date)}</h2>
        <p>{new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(`${date}T12:00:00Z`))}</p></div>
        <strong>{kcal} kcal</strong></header>
      <div className="wc-meals">{mealGroups.map((group, index) => {
        const meal = meals[index];
        const recipe = recipes.get(String(meal?.recipe_id));
        const warning = conflicts(recipe);
        return <div key={group.id} className="wc-meal-row">
          <small>{['Bữa sáng', 'Bữa trưa', 'Bữa tối', 'Bữa phụ'][index]}</small>
          {isEditing ? <button className="wc-cell" disabled={busy}
            aria-label={[short(date), group.name, meal?.name || 'Chọn món'].join(' · ')}
            onClick={() => { setQuery(''); setSlot({ day: date, group, meal, recipe, locked: false }); }}>
            {meal ? <><Photo key={recipe?.image} recipe={recipe} icon={group.icon} /><strong>{meal.name}</strong><span>{Math.round(meal.calories || 0)} kcal</span>
              {!!warning.length && <em>Dị ứng · {warning.join(', ')}</em>}</> : <span className="wc-empty">＋ Chọn món</span>}
          </button> : <div className="wc-meal-detail">
            {meal ? <><strong>{meal.name}</strong><span>{Math.round(meal.calories || 0)} kcal</span>
              {!!warning.length && <em>Dị ứng · {warning.join(', ')}</em>}</> : <span className="wc-empty">Chưa có món</span>}
          </div>}
        </div>;
      })}</div>
      <footer>{goal > 0 && <div className="wc-calorie-progress">
        <div><span>Tiến độ so với mục tiêu kcal/ngày</span><strong>{Math.round((kcal / goal) * 100)}%</strong></div>
        <progress aria-label="Tiến độ thực đơn so với mục tiêu kcal mỗi ngày" max={goal} value={Math.min(kcal, goal)} />
      </div>}
        <div className="wc-actions">
          {!isPast && !isLockedToday && <button className="wc-edit" onClick={() => setEditingDay(isEditing ? null : date)}>{isEditing ? 'Xong' : 'Sửa'}</button>}
          {isToday && <button className="wc-ai" onClick={commitToday} disabled={busy || !Object.values(draft).some(Boolean)}>
            {isLockedToday ? 'Hôm nay đã ghi nhật ký' : 'Ghi vào nhật ký'}
          </button>}
          {isPast && <button className="wc-ai" onClick={() => onView(date)}>Xem nhật ký</button>}
        </div>
      </footer>
    </article>
    {ai && <MealPlanDialog targetDate={date} user={user} catalog={catalog} dietTypeId={user.health_profile?.diet_type_id} onClose={() => setAi(false)} />}
    {slot && <ContentDialog title={slot.group.name + ' · ' + short(slot.day)} onClose={() => !busy && setSlot(null)}>
      <div className="wc-picker">
        {slot.meal && <div><h3>{slot.meal.name}</h3><p>{slot.meal.serving || '1 phần'} · {Math.round(slot.meal.calories || 0)} kcal</p>
          <p>{slot.recipe?.ingredients?.join(', ')}</p>
          {conflicts(slot.recipe).length > 0 && <em>Dị ứng · {conflicts(slot.recipe).join(', ')}</em>}</div>}
        {slot.error && <p role="alert">{slot.error}</p>}
        {slot.locked || slot.day < today ? <button className="btn btn-success" onClick={() => { setSlot(null); onView(slot.day); }}>Xem nhật ký</button> : <>
          {slot.day === today && <p>Chọn các bữa rồi bấm “Chốt hôm nay” để lưu một lần. Sau đó bạn vẫn có thể ghi thêm món trong nhật ký.</p>}
          {slot.meal && <button disabled={busy} className="btn btn-outline-danger mb-3" onClick={() => choose(null)}>Bỏ món</button>}
          <input className="form-control" value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm món ăn…" aria-label="Tìm món ăn" />
          {!results.length && <p role="status">Không tìm thấy món phù hợp.</p>}
          <div className="wc-options">
            {results.map(r => {
              const warning = conflicts(r);
              return <button key={r.recipe_id} disabled={busy || !!warning.length} onClick={() => choose(r.recipe_id)}>
                <Photo recipe={r} icon={slot.group.icon} />
                <span>{r.recipe_name}{!!warning.length && <em>Dị ứng · {warning.join(', ')}</em>}</span>
                <small>{Math.round(r.total_calories || 0)} kcal</small>
              </button>;
            })}
          </div>
        </>}
      </div>
    </ContentDialog>}
  </section>;
}
