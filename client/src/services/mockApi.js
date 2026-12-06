import { getSession, setSession } from '../utils/session.js';

const KEY = 'chayxanh-mock-state';
const image = '/src/assets/images/chayxanh-bowl.webp';
const seed = {
  diets: [
    { diet_type_id: 1, name: 'Thuần chay', description: 'Không sử dụng thực phẩm có nguồn gốc động vật.' },
    { diet_type_id: 2, name: 'Chay có trứng sữa', description: 'Thực vật cùng trứng và sữa.' },
    { diet_type_id: 3, name: 'Chay linh hoạt', description: 'Ưu tiên bữa ăn thực vật.' },
  ],
  categories: [{ category_id: 1, name: 'Món chính' }, { category_id: 2, name: 'Món nước' }, { category_id: 3, name: 'Món nhẹ' }],
  recipes: [
    { recipe_id: 1, recipe_name: 'Bún riêu chay', category_id: 2, image, prep_time: 35, total_calories: 360, compatible_diet_type_ids: [1, 2, 3], nutrition: { calories: 360, protein: 18, carbs: 52, fat: 9, fiber: 8 }, ingredients: ['đậu hũ', 'cà chua', 'bún'], instructions: ['Sơ chế nguyên liệu.', 'Nấu nước dùng cà chua.', 'Thêm đậu hũ và dùng với bún.'] },
    { recipe_id: 2, recipe_name: 'Cơm nấm kho tiêu', category_id: 1, image, prep_time: 25, total_calories: 420, compatible_diet_type_ids: [1, 2, 3], nutrition: { calories: 420, protein: 15, carbs: 64, fat: 11, fiber: 7 }, ingredients: ['nấm đùi gà', 'gạo lứt', 'tiêu'], instructions: ['Ướp nấm với gia vị.', 'Kho nấm đến khi thấm.', 'Ăn cùng cơm nóng.'] },
    { recipe_id: 3, recipe_name: 'Gỏi cuốn rau củ', category_id: 3, image, prep_time: 20, total_calories: 240, compatible_diet_type_ids: [1, 2, 3], nutrition: { calories: 240, protein: 10, carbs: 35, fat: 6, fiber: 9 }, ingredients: ['bánh tráng', 'bún', 'rau sống'], instructions: ['Rửa sạch rau.', 'Cuốn rau và bún trong bánh tráng.', 'Dùng kèm nước chấm.'] },
    { recipe_id: 4, recipe_name: 'Cà ri đậu gà', category_id: 1, image, prep_time: 40, total_calories: 390, compatible_diet_type_ids: [1, 2, 3], nutrition: { calories: 390, protein: 17, carbs: 48, fat: 13, fiber: 11 }, ingredients: ['đậu gà', 'khoai lang', 'nước cốt dừa'], instructions: ['Nấu mềm đậu gà.', 'Thêm rau củ và gia vị cà ri.', 'Om đến khi sánh.'] },
  ],
  ingredients: [
    { id: 'dau-hu', name: 'Đậu hũ', category: 'protein', plant: true, origin: 'Đậu nành', description: 'Nguồn đạm thực vật giàu canxi.', cooking: 'Kho, chiên áp chảo hoặc nấu canh.', aliases: 'đậu phụ', image },
    { id: 'nam-dui-ga', name: 'Nấm đùi gà', category: 'mushroom', plant: true, origin: 'Nấm ăn', description: 'Nấm có thớ dai, vị ngọt dịu.', cooking: 'Nướng, xào hoặc kho.', aliases: 'nấm bào ngư vua', image },
    { id: 'y-en-mach', name: 'Yến mạch', category: 'other', plant: true, origin: 'Ngũ cốc', description: 'Ngũ cốc nguyên hạt giàu chất xơ.', cooking: 'Nấu cháo hoặc ngâm qua đêm.', aliases: 'oat', image },
  ],
  restaurants: [
    { id: 'r1', name: 'Bếp Xanh An Nhiên', address: 'Quận 1, TP. Hồ Chí Minh', lat: 10.776, lng: 106.701, rating: 4.7, type: 'VEGETARIAN', diet_type_id: 1, image, phone: '0900000001', opening_hours: '09:00–21:00' },
    { id: 'r2', name: 'Mộc Nhiên', address: 'Quận 3, TP. Hồ Chí Minh', lat: 10.783, lng: 106.684, rating: 4.5, type: 'VEGETARIAN', diet_type_id: 1, image, phone: '0900000002', opening_hours: '08:00–20:00' },
    { id: 'r3', name: 'Chay Nhà Lá', address: 'Bình Thạnh, TP. Hồ Chí Minh', lat: 10.802, lng: 106.711, rating: 4.6, type: 'VEGETARIAN', diet_type_id: 1, image, phone: '0900000003', opening_hours: '10:00–22:00' },
  ],
  posts: [
    { post_id: 1, post_type: 'BLOG', title: 'Bữa chay đủ chất cho ngày bận rộn', content: 'Một bát cơm gạo lứt, đậu hũ và rau theo mùa giúp bữa trưa nhanh gọn mà vẫn cân bằng.', author_full_name: 'ChayXanh', author: { full_name: 'ChayXanh' }, author_id: 2, created_at: '2026-01-15T03:00:00.000Z', comments: [], post_votes: [], vote_count: 8, attachments: [] },
    { post_id: 2, post_type: 'VIDEO', title: 'Sơ chế rau củ trong 5 phút', content: '', author_full_name: 'Bếp Chay', author: { full_name: 'Bếp Chay' }, author_id: 2, created_at: '2026-01-12T03:00:00.000Z', comments: [], post_votes: [], vote_count: 12, thumbnail_url: image, video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
  ],
  swaps: [
    { id: 'meat', chip: 'Thịt', emoji: '🍄', original: 'Thịt', role: 'Đạm và độ dai', alternatives: ['Đậu hũ', 'Nấm đùi gà', 'Đậu gà'], description: 'Ướp gia vị và áp chảo hoặc kho để tạo độ đậm đà.', keywords: 'thịt bò heo gà cá' },
    { id: 'fish-sauce', chip: 'Nước mắm', emoji: '🥣', original: 'Nước mắm', role: 'Vị mặn umami', alternatives: ['Nước tương', 'Nước mắm chay'], description: 'Nêm từ từ, kết hợp nấm hoặc rong biển để tăng vị umami.', keywords: 'nước mắm cá' },
    { id: 'egg', chip: 'Trứng', emoji: '🌱', original: 'Trứng', role: 'Kết dính và tạo cấu trúc', alternatives: ['Bột hạt lanh', 'Đậu hũ non'], description: 'Dùng hạt lanh ngâm nước cho món nướng hoặc đậu hũ cho món mặn.', keywords: 'trứng' },
  ],
  users: [
    { user_id: 1, email: 'admin@chayxanh.vn', password: 'admin123', full_name: 'Quản trị viên', role: 1, roleName: 'ADMIN', status: 'ACTIVE', health_profile: { diet_type_id: 1 } },
    { user_id: 2, email: 'lan@chayxanh.vn', password: 'lan123456', full_name: 'Nguyễn Thị Lan', role: 2, roleName: 'MEMBER', status: 'ACTIVE', health_profile: { diet_type_id: 1 } },
  ],
};

function readState() {
  try { return { ...seed, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return { ...seed }; }
}
let state = readState();
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* memory mock remains available */ } }
const clone = (value) => structuredClone(value);
const ok = (data, meta) => ({ success: true, data, ...(meta ? { meta } : {}) });
function currentUser() {
  const session = getSession();
  return session?.user || null;
}
function userFrom(payload = {}) {
  const email = String(payload.email || 'demo@chayxanh.vn').trim().toLowerCase();
  const admin = email.startsWith('admin');
  return { user_id: admin ? 1 : 2, email, full_name: payload.full_name || (admin ? 'Quản trị viên' : 'Nguyễn Thị Lan'), role: admin ? 1 : 2, roleName: admin ? 'ADMIN' : 'MEMBER', status: 'ACTIVE', health_profile: { diet_type_id: 1, weight: 55, height: 160, ...payload.health_profile } };
}
function paginated(items, params = {}) {
  const page = Math.max(1, Number(params.page || 1));
  const limit = Math.max(1, Number(params.limit || 10));
  return ok(items.slice((page - 1) * limit, page * limit), { page, limit, total: items.length, totalPages: Math.max(1, Math.ceil(items.length / limit)) });
}
let journal = { days: {}, customPlans: {}, profile: { weight: 55, height: 160, calorieGoal: 1800, goal: 'MAINTAIN' } };
let notices = [];
let reports = [];
let nextPostId = 10;

export async function mockRequest(config) {
  const method = (config.method || 'get').toUpperCase();
  const url = new URL(config.url, 'http://mock.local');
  let path = url.pathname.replace(/^\/api/, '').replace(/\/$/, '') || '/';
  if (path.startsWith('/v1/admin/')) path = path.replace(/^\/v1/, '');
  const params = { ...Object.fromEntries(url.searchParams), ...(config.params || {}) };
  let body = config.data;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body ||= {};

  if (path === '/workspace/catalog') return ok(clone(state));
  if (path.endsWith('/posts') && !path.includes('/admin/')) return ok(clone(state.posts));
  if (path === '/auth/login') {
    const email = String(body.email || '').trim().toLowerCase();
    const account = state.users.find((item) => item.email === email);
    if (!account) throw new Error('Tài khoản chưa được đăng ký. Vui lòng đăng ký trước.');
    if (account.password !== body.password) throw new Error('Mật khẩu không chính xác.');
    const { password, ...user } = account;
    return ok({ user, token: `mock-token-${user.user_id}` });
  }
  if (path === '/auth/register') {
    const email = String(body.email || '').trim().toLowerCase();
    if (state.users.some((item) => item.email === email)) throw new Error('Email này đã được đăng ký.');
    const user = { user_id: Math.max(0, ...state.users.map((item) => item.user_id)) + 1, email, password: body.password, full_name: body.full_name || 'Thành viên mới', role: 2, roleName: 'MEMBER', status: 'ACTIVE', health_profile: { diet_type_id: 1 } };
    state.users.push(user);
    save();
    const { password, ...publicUser } = user;
    return ok({ user: publicUser, token: `mock-token-${user.user_id}` });
  }
  if (path === '/auth/logout') { setSession(null); return ok({}); }
  if (path === '/auth/me' && method === 'GET') {
    const sessionUser = currentUser();
    const account = state.users.find((item) => item.user_id === sessionUser?.user_id && item.email === sessionUser?.email);
    if (!account) { setSession(null); return ok({ user: null }); }
    const { password, ...user } = account;
    return ok({ user: { ...user, ...sessionUser, health_profile: { ...user.health_profile, ...sessionUser.health_profile } } });
  }
  if (path === '/auth/me' && ['PUT', 'PATCH'].includes(method)) {
    const old = currentUser() || userFrom({});
    const user = { ...old, ...body, health_profile: { ...old.health_profile, ...body.health_profile } };
    setSession({ ...getSession(), user });
    return ok({ user });
  }
  if (path.startsWith('/auth/')) {
    if (path.endsWith('forgot-password')) return ok({ expiresInSeconds: 600, resendAfterSeconds: 60 });
    if (path.endsWith('verify-password-reset-otp')) return ok({ token: 'a'.repeat(64), expiresInSeconds: 600 });
    return ok({});
  }
  if (path === '/workspace/journal') return ok(clone(journal));
  if (path === '/workspace/profile') { journal.profile = { ...journal.profile, ...body }; save(); return ok(journal.profile); }
  if (path === '/workspace/diary' && method === 'POST') { const entry = { diary_id: Date.now(), ...body }; journal.diary.push(entry); save(); return ok(entry); }
  if (path.startsWith('/workspace/diary/') && method === 'DELETE') { journal.diary = journal.diary.filter((x) => String(x.diary_id) !== path.split('/').pop()); save(); return ok({}); }
  if (path === '/workspace/plan' && method === 'PUT') { journal.plan = [...journal.plan.filter((x) => x.date !== body.date || x.group !== body.group), body]; save(); return ok(journal.plan); }
  if (path.startsWith('/workspace/plan/')) return ok({ success: true, recorded: true, data: journal.plan });
  if (path === '/workspace/mine') return ok(state.posts.filter((x) => x.author_id === currentUser()?.user_id).map((post) => ({ post })));
  if (path === '/blogs' || path === '/videos' || path.match(/^\/(blogs|videos)\/\d+$/)) {
    if (method === 'DELETE') { state.posts = state.posts.filter((x) => x.post_id !== Number(path.split('/').pop())); save(); return ok({}); }
    const video = path.startsWith('/videos') || body.video_url;
    const post = { post_id: nextPostId++, post_type: video ? 'VIDEO' : 'BLOG', ...body, author_id: currentUser()?.user_id || 2, author_full_name: currentUser()?.full_name || 'Thành viên', author: currentUser() || userFrom({}), comments: [], post_votes: [], attachments: body.attachments || [], created_at: new Date().toISOString() };
    state.posts.unshift(post); save(); return ok({ ...(video ? { video: post } : { blog: post }) });
  }
  if (path === '/v1/content-moderation-jobs') return ok({ items: [] });
  if (path === '/upload/post-media') return ok({ files: [] });
  if (path === '/comments' || path === '/votes' || path.startsWith('/votes/') || path === '/reports') { if (path === '/reports') reports.push(body); return ok({}); }
  if (path === '/places/nearby') return ok({ places: clone(state.restaurants), items: clone(state.restaurants) });
  if (path === '/v1/notifications') return ok({ notifications: notices, items: notices, unreadCount: notices.filter((x) => !x.read).length });
  if (path.startsWith('/v1/notifications/')) { notices = notices.map((x) => ({ ...x, read: true })); return ok({}); }
  if (path === '/v1/ingredient-lookup-jobs') { const item = state.ingredients.find((x) => x.name.toLowerCase().includes(String(body.ingredientName || '').toLowerCase())) || state.ingredients[0]; return ok({ jobId: `mock-${Date.now()}`, status: 'COMPLETED', ingredient: item, errorCode: null, errorMessage: null }); }
  if (path.startsWith('/v1/ingredient-lookup-jobs/')) return ok({ jobId: path.split('/').pop(), status: 'COMPLETED', ingredient: state.ingredients[0], errorCode: null, errorMessage: null });
  if (path === '/ai/food-scanner/analyze') return ok({ isVegetarian: true, confidence: 0.94, dishName: body.dishName || 'Món chay', ingredients: ['rau củ', 'đậu hũ'], explanation: 'Món có thành phần thực vật theo dữ liệu minh họa.', alternatives: [] });
  if (path.includes('video-recipe-summary')) return ok({ id: 'mock-video-1', jobId: 'mock-video-1', status: 'COMPLETED', summary: 'Video hướng dẫn sơ chế và nấu món chay.', title: 'Công thức chay', videoUrl: body.videoUrl || '', ingredients: [], instructions: [] });
  if (path.includes('ai-generations')) return ok([]);
  if (path === '/admin/dashboard/stats') return ok({ members: { total: 2, active: 2, locked: 0 }, reports: { pending: reports.length }, content: { hiddenByAi: 0, posts: state.posts.length, comments: 0 } });
  if (path === '/admin/system-health') return ok({ status: 'healthy', services: [{ name: 'Mock API', status: 'healthy' }] });
  if (path === '/admin/users') return paginated([userFrom({ email: 'admin@chayxanh.vn' }), userFrom({ email: 'lan@chayxanh.vn' })], params);
  if (path === '/admin/posts') return paginated(state.posts, params);
  if (path === '/admin/comments' || path === '/admin/reports' || path === '/admin/moderation/flagged' || path === '/admin/ai/logs') return path.includes('moderation') ? ok({ posts: [], comments: [] }) : paginated([], params);
  if (path === '/admin/categories') return ok(state.categories);
  if (path === '/admin/ai/models') return ok([]);
  if (path === '/admin/ai/metrics') return ok({ requests: 0, errors: 0, latency: 0 });
  if (path.startsWith('/admin/')) return ok({});
  return ok({});
}

export function getMockCatalog() { return clone(state); }
