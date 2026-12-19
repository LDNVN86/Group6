import 'dotenv/config';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma.js';

/**
 * Full database reset.
 *
 * - Backs up every public table to prisma/backups/pre-reseed-<timestamp>.json
 * - Clears every table (including users), restarting identity sequences
 * - Seeds exactly 10 rows per table (41 tables = 410 rows)
 * - Every user account uses the password "123456"
 * - Timestamped rows are spread across different points in time
 *
 * Run with: npm run db:reseed
 */

const COUNT = 10;
const DEMO_PASSWORD = '123456';
const NOW = new Date();
const MINUTE = 60_000;
const DAY = 86_400_000;

const at = (daysAgo, minutes = 0) => new Date(NOW.getTime() - daysAgo * DAY + minutes * MINUTE);
const plusMinutes = (date, minutes) => new Date(date.getTime() + minutes * MINUTE);
const dateOnly = (date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
const shiftDays = (days) => new Date(NOW.getTime() + days * DAY);
const hash64 = (text) => createHash('sha256').update(text).digest('hex');

// A valid 1x1 transparent PNG, used for seeded ingredient images.
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6SgAAAABJRU5ErkJggg==',
  'base64',
);

function jsonReplacer(_key, value) {
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Uint8Array) return Buffer.from(value).toString('base64');
  return value;
}

async function publicTables() {
  const rows = await prisma.$queryRawUnsafe(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name",
  );
  return rows.map((row) => row.table_name);
}

async function backup(tables) {
  const directory = new URL('./backups/', import.meta.url);
  await mkdir(directory, { recursive: true });
  const snapshot = {};
  for (const table of tables) {
    snapshot[table] = await prisma.$queryRawUnsafe(`SELECT * FROM "${table}"`);
  }
  const file = new URL(`pre-reseed-${Date.now()}.json`, directory);
  await writeFile(file, JSON.stringify(snapshot, jsonReplacer, 1), 'utf8');
  const total = Object.values(snapshot).reduce((sum, rows) => sum + rows.length, 0);
  console.log(`Backup: ${total} rows -> ${file.pathname}`);
}

const dietTypesData = [
  { name: 'Vegan (Thuần chay)', description: 'Không dùng thịt, cá, trứng, sữa, mật ong' },
  { name: 'Lacto-Vegetarian (Chay có sữa)', description: 'Thực vật và các chế phẩm từ sữa' },
  { name: 'Ovo-Vegetarian (Chay có trứng)', description: 'Thực vật và trứng' },
  { name: 'Lacto-Ovo Vegetarian', description: 'Thực vật, trứng và sữa' },
  { name: 'Chay Phật giáo (Buddhist)', description: 'Kiêng ngũ vị tân: hành, tỏi, hẹ, nén, kiệu' },
  { name: 'Keto chay', description: 'Ít carbohydrate, nhiều chất béo tốt từ thực vật' },
  { name: 'Eat Clean chay', description: 'Thực phẩm nguyên cám, ít chế biến' },
  { name: 'Raw Vegan', description: 'Thực phẩm thực vật chưa nấu chín' },
  { name: 'Chay Địa Trung Hải', description: 'Dầu ô liu, ngũ cốc, đậu và rau củ theo kiểu Địa Trung Hải' },
  { name: 'Shojin Ryori (Chay Nhật)', description: 'Ẩm thực chay truyền thống Nhật Bản' },
];

const categoryNames = [
  'Món chính (Main Course)',
  'Món khai vị (Appetizer)',
  'Món canh & Súp (Soup)',
  'Salad & Gỏi chay',
  'Món tráng miệng (Dessert)',
  'Đồ uống lành mạnh (Healthy Drinks)',
  'Bữa sáng (Breakfast)',
  'Món xào (Stir-fry)',
  'Món hấp (Steamed)',
  'Cơm & Bún (Rice & Noodles)',
];

const ingredientSeed = [
  ['Đậu hũ', 76, 8.1, 4.8, 1.9, 0.3, 'protein', 'Đông Á', true, 'Đậu hũ mềm giàu đạm thực vật và canxi.', 'Chiên, hấp, kho hoặc nấu canh.', 'tofu, đậu phụ'],
  ['Nấm hương', 34, 2.2, 0.5, 6.8, 2.5, 'mushroom', 'Châu Á', true, 'Nấm hương thơm đậm vị umami tự nhiên.', 'Xào, kho hoặc hầm nước dùng.', 'shiitake, nấm đông cô'],
  ['Đậu lăng', 116, 9.0, 0.4, 20.1, 7.9, 'protein', 'Trung Đông', true, 'Đậu lăng giàu sắt và chất xơ.', 'Nấu súp, hầm cà ri hoặc trộn salad.', 'lentil, đậu triều'],
  ['Đậu gà', 164, 8.9, 2.6, 27.4, 7.6, 'protein', 'Trung Đông', true, 'Đậu gà bùi, giàu đạm và chất xơ.', 'Luộc, nghiền làm hummus hoặc nướng.', 'chickpea, đậu kê'],
  ['Rau bina', 23, 2.9, 0.4, 3.6, 2.2, 'vegetable', 'Châu Âu', true, 'Rau bina giàu sắt, folate và vitamin K.', 'Xào nhanh, nấu canh hoặc ăn sống.', 'spinach, cải bó xôi'],
  ['Cà chua', 18, 0.9, 0.2, 3.9, 1.2, 'vegetable', 'Nam Mỹ', true, 'Cà chua chín giàu lycopene và vitamin C.', 'Sốt, salad, nấu canh chua.', 'tomato, cà đỏ'],
  ['Khoai lang', 86, 1.6, 0.1, 20.1, 3.0, 'vegetable', 'Nam Mỹ', true, 'Khoai lang ngọt tự nhiên, giàu beta-carotene.', 'Luộc, nướng hoặc hấp.', 'sweet potato, khoai mật'],
  ['Gạo lứt', 111, 2.6, 0.9, 23.0, 1.8, 'vegetable', 'Đông Nam Á', true, 'Gạo lứt nguyên cám, chỉ số đường huyết thấp.', 'Nấu cơm, cháo hoặc trộn salad.', 'brown rice, gạo nguyên cám'],
  ['Sữa đậu nành', 54, 3.3, 1.8, 6.3, 0.6, 'other', 'Đông Á', true, 'Sữa đậu nành không đường, giàu protein.', 'Uống trực tiếp, làm sinh tố hoặc sốt.', 'soy milk, sữa đậu'],
  ['Gelatin', 62, 0.1, 0.0, 0.0, 0.0, 'additive', 'Châu Âu', false, 'Gelatin có nguồn gốc động vật, cần tránh.', 'Thay bằng agar hoặc pectin.', 'gelatine, E441'],
];

const alternativeSeed = [
  ['alt-beef', 'Thịt bò', '🥩', 'Thịt bò', 'Món xào & kho', ['Nấm đùi gà', 'Đậu hũ chiên', 'Tempeh'], 'Nấm đùi gà dai như thịt, áo sốt đậu nành để lên màu.', 'thịt bò, beef, bò'],
  ['alt-fish-sauce', 'Nước mắm', '🐟', 'Nước mắm', 'Gia vị', ['Nước tương đậu nành', 'Nước mắm chay', 'Muối biển'], 'Dùng nước tương nêm mặn, thêm chút miso để có vị umami.', 'nước mắm, fish sauce, mắm'],
  ['alt-egg', 'Trứng', '🥚', 'Trứng gà', 'Kết dính & bữa sáng', ['Đậu hũ non', 'Bột flaxseed', 'Bột chickpea'], 'Đậu hũ non nghiền thay trứng trong món chiên; flaxseed ngâm thay trứng trong làm bánh.', 'trứng, egg, trứng gà'],
  ['alt-milk', 'Sữa bò', '🥛', 'Sữa bò', 'Đồ uống & làm bánh', ['Sữa đậu nành', 'Sữa hạt điều', 'Sữa yến mạch'], 'Sữa đậu nành thay 1:1 trong sinh tố và bánh; sữa hạt điều béo hơn cho sốt.', 'sữa, milk, sữa bò'],
  ['alt-gelatin', 'Gelatin', '🍮', 'Gelatin', 'Làm đông', ['Agar agar', 'Pectin', 'Bột rau câu'], 'Agar cần đun sôi 2-3 phút; pectin phù hợp mứt và thạch trái cây.', 'gelatin, gelatine, E441'],
  ['alt-cheese', 'Phô mai', '🧀', 'Phô mai', 'Sốt & bánh', ['Phô mai hạt điều', 'Men dinh dưỡng', 'Đậu hũ non'], 'Hạt điều ngâm xay nhuyễn với men dinh dưỡng tạo vị béo và mùi phô mai.', 'phô mai, cheese, pho mai'],
  ['alt-chicken', 'Thịt gà', '🍗', 'Thịt gà', 'Món xào & súp', ['Nấm sò', 'Đậu hũ', 'Seitan'], 'Nấm sò xé sợi có kết cấu giống thịt gà; seitan dai hơn cho món chiên.', 'thịt gà, chicken, gà'],
  ['alt-shrimp', 'Tôm', '🍤', 'Tôm', 'Món xào & lẩu', ['Nấm sò', 'Củ sen', 'Đậu hũ'], 'Nấm sò cắt khoanh tạo hình tôm; củ sen giòn cho món xào.', 'tôm, shrimp, tôm tươi'],
  ['alt-honey', 'Mật ong', '🍯', 'Mật ong', 'Làm ngọt', ['Siro phong', 'Đường thốt nốt', 'Siro agave'], 'Siro phong thay 1:1 trong trà và bánh; đường thốt nốt cho món Việt.', 'mật ong, honey, mật'],
  ['alt-butter', 'Bơ động vật', '🧈', 'Bơ', 'Chiên & làm bánh', ['Bơ thực vật', 'Dầu dừa', 'Sốt hạt điều'], 'Dầu dừa thay bơ trong bánh nướng; bơ thực vật phù hợp chiên áp chảo.', 'bơ, butter, bơ động vật'],
];

const recipeSeed = [
  ['Đậu hũ sốt cà chua', 0, 0, 380, 15, 'Áp chảo đậu hũ vàng hai mặt, sốt cà chua với hành tím rồi rim 5 phút.'],
  ['Nấm hương kho tiêu', 1, 1, 210, 20, 'Nấm hương ngâm mềm, kho với nước tương, tiêu và đường thốt nốt.'],
  ['Súp đậu lăng cà rốt', 2, 2, 260, 30, 'Đậu lăng hầm cùng cà rốt, cần tây, thêm chút nghệ và nước cốt dừa.'],
  ['Salad đậu gà rau bina', 3, 3, 320, 15, 'Đậu gà luộc trộn rau bina, cà chua bi, sốt chanh mè.'],
  ['Cơm gạo lứt rau củ', 9, 4, 450, 25, 'Gạo lứt nấu chín trộn rau củ hấp và mè rang.'],
  ['Chè khoai lang đậu xanh', 4, 5, 240, 35, 'Khoai lang và đậu xanh nấu mềm với đường thốt nốt, thêm nước cốt dừa.'],
  ['Sinh tố sữa đậu nành chuối', 5, 6, 190, 5, 'Xay sữa đậu nành với chuối chín và hạt chia.'],
  ['Bún xào nấm đùi gà', 9, 7, 410, 20, 'Bún xào nấm đùi gà, cà rốt, cải thìa với nước tương.'],
  ['Chả giò chay hấp', 8, 8, 300, 30, 'Bọc nhân đậu hũ, miến và mộc nhĩ rồi hấp thay vì chiên.'],
  ['Cà ri đậu gà khoai lang', 0, 9, 470, 40, 'Nấu cà ri với nước cốt dừa, đậu gà và khoai lang đến khi sánh.'],
];

const restaurantSeed = [
  ['ChayXanh Bistro Quận 1', '12 Nguyễn Huệ, Quận 1, TP.HCM', '02838223344', 10.7735, 106.7031, 'TP.HCM'],
  ['Lá Xanh Vegan Kitchen', '45 Pasteur, Quận 3, TP.HCM', '02838221155', 10.7798, 106.6901, 'TP.HCM'],
  ['Bếp Chay An Nhiên', '88 Trần Hưng Đạo, Quận 5, TP.HCM', '02838556677', 10.7541, 106.6792, 'TP.HCM'],
  ['Nấm & Rau Farm Eatery', '21 Ung Văn Khiêm, Bình Thạnh, TP.HCM', '02835112288', 10.8021, 106.7112, 'TP.HCM'],
  ['Sen Vegetarian', '17 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội', '02439335566', 21.0245, 105.8456, 'Hà Nội'],
  ['Chay Bốn Mùa', '63 Tô Hiến Thành, Hai Bà Trưng, Hà Nội', '02439774411', 21.0129, 105.8536, 'Hà Nội'],
  ['Đậu & Hạt Corner', '9 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', '02363667788', 16.0544, 108.2022, 'Đà Nẵng'],
  ['Vườn Chay Đà Lạt', '34 Trần Phú, TP. Đà Lạt', '02633889900', 11.9404, 108.4583, 'Đà Lạt'],
  ['Cửa hàng thực phẩm chay An Lành', '102 Cách Mạng Tháng 8, Quận 3, TP.HCM', '02839334455', 10.7822, 106.6799, 'TP.HCM'],
  ['Vegan Pantry Thảo Điền', '27 Xuân Thủy, Thảo Điền, TP.HCM', '02837442266', 10.8037, 106.7363, 'TP.HCM'],
];

const blogTitles = [
  '5 món chay thanh đạm dễ làm trong 15 phút',
  'Bí quyết nấu nước dùng chay ngọt tự nhiên',
  'Ăn chay đủ đạm: thực đơn mẫu cho người mới',
  'Cách làm đậu hũ non tại nhà',
  'Mẹo thay thế nước mắm trong món Việt',
  'Bữa sáng chay nhanh gọn cho người đi làm',
  'Nấm hương: nguyên liệu tạo vị umami',
  'Chuyện đi chợ của người ăn chay',
  'Giảm cân bằng thực đơn chay khoa học',
  'Đồ ngọt chay: thay trứng và bơ đúng cách',
];

const videoTitles = [
  'Nấu phở chay chuẩn vị Hà Nội',
  'Làm chả giò chay giòn rụm',
  'Bánh xèo chay giòn cho cả gia đình',
  'Cơm tấm chay cho bữa trưa',
  'Lẩu nấm chay cuối tuần',
  'Cuốn gỏi chay Đà Nẵng',
  'Bún bò chay miền Trung',
  'Sữa hạt điều tự làm tại nhà',
  'Cà ri chay kiểu Ấn',
  'Chè khoai lang nước cốt dừa',
];

const healthSeed = [
  [165, 58, -400, 'female', 'Giảm cân'],
  [172, 70, 200, 'male', 'Tăng cơ'],
  [158, 52, -200, 'female', 'Duy trì'],
  [178, 76, 100, 'male', 'Giảm mỡ'],
  [160, 55, -150, 'female', 'Duy trì'],
  [170, 68, 250, 'male', 'Tăng cơ'],
  [155, 48, -100, 'female', 'Giảm cân'],
  [182, 80, 150, 'male', 'Duy trì'],
  [163, 57, -300, 'female', 'Giảm cân'],
  [175, 72, 200, 'male', 'Tăng cơ'],
];

const memberNames = [
  'Quản Trị Viên ChayXanh',
  'Nguyễn Văn An',
  'Trần Thanh Bình',
  'Lê Ngọc Chi',
  'Phạm Tiến Dũng',
  'Hoàng Thu Giang',
  'Vũ Minh Hà',
  'Đặng Đăng Khoa',
  'Đỗ Thị Lan',
  'Bùi Nhật Minh',
];

async function seed(tx) {
  // ---------- Users (password = 123456 for all 10) ----------
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = [];
  for (let index = 0; index < COUNT; index += 1) {
    const isAdmin = index === 0;
    users.push(await tx.user.create({
      data: {
        email: isAdmin ? 'admin@chayxanh.local' : `member${String(index).padStart(2, '0')}@chayxanh.local`,
        full_name: memberNames[index],
        password_hash: passwordHash,
        role: isAdmin ? 1 : 2,
        status: 'ACTIVE',
        tokenVersion: 0,
        created_at: at(90 - index * 7, index * 13),
      },
    }));
  }

  // ---------- Taxonomies ----------
  const dietTypes = [];
  for (const data of dietTypesData) dietTypes.push(await tx.dietType.create({ data }));
  const categories = [];
  for (const name of categoryNames) categories.push(await tx.category.create({ data: { name } }));

  // ---------- Ingredients ----------
  const ingredients = [];
  for (let index = 0; index < COUNT; index += 1) {
    const [name, calories, protein, fat, carbs, fiber, category, origin, plant, description, cooking, aliases] = ingredientSeed[index];
    const ingredient = await tx.ingredient.create({
      data: {
        name,
        calories_per_100g: calories,
        protein,
        fat,
        carbs,
        fiber,
        details: {
          create: {
            category,
            origin,
            plant,
            description,
            cooking,
            aliases,
            image_url: `https://placehold.co/400x300?text=${encodeURIComponent(name)}`,
          },
        },
        image: {
          create: {
            mime_type: 'image/png',
            image_data: PNG_1X1,
            attribution: 'Group6 seed',
            source_url: 'https://placehold.co/400x300',
            license: 'CC0',
            license_text: 'Public Domain',
          },
        },
      },
    });
    ingredients.push(ingredient);
    await tx.liquidIngredientDensity.create({
      data: { ingredient_id: ingredient.ingredient_id, density: category === 'other' ? 1.03 : 1 },
    });
  }

  for (const [id, chip, emoji, original, role, alternatives, description, keywords] of alternativeSeed) {
    await tx.ingredientAlternative.create({ data: { id, chip, emoji, original, role, alternatives, description, keywords } });
  }

  // ---------- Health profiles ----------
  for (let index = 0; index < COUNT; index += 1) {
    const [height, weight, delta, gender, goal] = healthSeed[index];
    const userId = users[index].user_id;
    const bmi = Number((weight / (height / 100) ** 2).toFixed(1));
    await tx.healthProfile.create({
      data: {
        user_id: userId,
        diet_type_id: dietTypes[index].diet_type_id,
        height,
        weight,
        dob: new Date(Date.UTC(1990 + index, (index * 3) % 12, 10)),
        gender,
        health_goal: goal,
      },
    });
    await tx.healthHistory.create({
      data: { user_id: userId, recorded_date: at(70 - index * 5, index * 17), weight, bmi },
    });
    await tx.profilePreference.create({
      data: {
        user_id: userId,
        calorie_goal: 1800 + index * 50 + delta,
        goal,
        protein_goal: 60 + index,
        carbs_goal: 200 + index * 5,
        fat_goal: 45 + index,
        fiber_goal: 28 + index,
      },
    });
    await tx.userAllergy.create({
      data: { user_id: userId, ingredient_id: ingredients[index].ingredient_id },
    });
  }

  // ---------- Recipes ----------
  const recipes = [];
  for (let index = 0; index < COUNT; index += 1) {
    const [name, categoryIndex, dietIndex, calories, prepTime, instructions] = recipeSeed[index];
    const recipe = await tx.recipe.create({
      data: {
        recipe_name: name,
        category_id: categories[categoryIndex].category_id,
        diet_type_id: dietTypes[dietIndex].diet_type_id,
        description: `${name} — món chay dễ làm, phù hợp bữa ăn hằng ngày.`,
        image_url: `https://placehold.co/600x400?text=${encodeURIComponent(name)}`,
        prep_time: prepTime,
        total_calories: calories,
        instructions,
      },
    });
    recipes.push(recipe);
    await tx.recipeIngredient.create({
      data: {
        recipe_id: recipe.recipe_id,
        ingredient_id: ingredients[index].ingredient_id,
        quantity: 100 + index * 10,
        unit: index % 3 === 2 ? 'ml' : 'g',
      },
    });
  }

  // ---------- Restaurants ----------
  const reviewStars = [5, 4, 5, 4, 5, 4, 5, 4, 5, 4];
  const restaurants = [];
  for (let index = 0; index < COUNT; index += 1) {
    const [name, address, phone, latitude, longitude, city] = restaurantSeed[index];
    const createdAt = at(85 - index * 6, index * 11);
    const restaurant = await tx.restaurant.create({
      data: {
        name,
        address,
        phone,
        image_url: `https://placehold.co/640x360?text=${encodeURIComponent(name)}`,
        rating: reviewStars[index],
        latitude,
        longitude,
        diet_type_id: dietTypes[index].diet_type_id,
        isIngredientShop: index >= 8,
        source: 'seed',
        status: 'APPROVED',
        place_id: `seed-place-${String(index + 1).padStart(2, '0')}`,
        created_at: createdAt,
        updated_at: plusMinutes(createdAt, 300 + index * 20),
        details: {
          create: {
            city,
            hours: '07:00 - 22:00',
            price_range: index % 2 ? '$$' : '$',
            separate_kitchen: index % 3 !== 0,
          },
        },
      },
    });
    restaurants.push(restaurant);
    await tx.restaurantRecipe.create({
      data: { restaurant_id: restaurant.restaurant_id, recipe_id: recipes[index].recipe_id },
    });
    await tx.restaurantMenuPrice.create({
      data: { restaurant_id: restaurant.restaurant_id, recipe_id: recipes[index].recipe_id, price: 45000 + index * 5000 },
    });
  }
  for (let index = 0; index < COUNT; index += 1) {
    await tx.restaurantReview.create({
      data: {
        restaurant_id: restaurants[index].restaurant_id,
        user_id: users[(index + 1) % COUNT].user_id,
        stars: reviewStars[index],
        content: `Không gian sạch, món ${recipeSeed[index][0].toLowerCase()} rất vừa vị. (${index + 1})`,
        created_at: at(35 - index * 3, index * 19),
      },
    });
  }

  // ---------- Posts, comments, engagement ----------
  const posts = [];
  for (let index = 0; index < COUNT; index += 1) {
    const post = await tx.post.create({
      data: {
        author_id: users[index].user_id,
        post_type: index % 2 === 0 ? 'BLOG' : 'VIDEO',
        status: 'PUBLISHED',
        moderationVersion: 1,
        created_at: at(55 - index * 5, index * 23),
        blog: {
          create: {
            title: blogTitles[index],
            content: `${blogTitles[index]}.\n\nChia sẻ từ cộng đồng ChayXanh: nguyên liệu dễ tìm, cách làm đơn giản và những lưu ý khi chuyển sang ăn chay. (#${index + 1})`,
          },
        },
        video: {
          create: {
            title: videoTitles[index],
            video_url: `https://www.youtube.com/watch?v=seedVid${String(index + 1).padStart(4, '0')}`,
            thumbnail_url: `https://placehold.co/640x360?text=${encodeURIComponent(videoTitles[index])}`,
            duration: 300 + index * 45,
            transcript: `Xin chào, hôm nay mình hướng dẫn ${videoTitles[index].toLowerCase()}. Nguyên liệu gồm đậu hũ, nấm và rau củ.`,
          },
        },
      },
    });
    posts.push(post);
  }
  for (let index = 0; index < COUNT; index += 1) {
    await tx.postCategory.create({
      data: { post_id: posts[index].post_id, category_id: categories[index].category_id },
    });
    await tx.postAttachment.create({
      data: {
        post_id: posts[index].post_id,
        file_url: `https://placehold.co/800x600?text=attachment-${index + 1}`,
        file_type: 'image',
        file_name: `attachment-${index + 1}.png`,
        created_at: at(54 - index * 5, index * 23 + 75),
      },
    });
  }
  const comments = [];
  for (let index = 0; index < COUNT; index += 1) {
    comments.push(await tx.comment.create({
      data: {
        post_id: posts[index].post_id,
        user_id: users[(index + 2) % COUNT].user_id,
        content: `Món này nhìn hấp dẫn quá, mình sẽ thử vào cuối tuần! (${index + 1})`,
        is_flagged_by_ai: index % 4 === 0,
        status: 'ACTIVE',
        created_at: at(50 - index * 5, index * 23 + 125),
      },
    }));
  }
  for (let index = 0; index < COUNT; index += 1) {
    await tx.postVote.create({
      data: {
        user_id: users[(index + 3) % COUNT].user_id,
        post_id: posts[index].post_id,
        vote_type: index % 4 === 3 ? 'DOWNVOTE' : 'UPVOTE',
      },
    });
  }
  for (let index = 0; index < COUNT; index += 1) {
    await tx.report.create({
      data: {
        reporter_id: users[(index + 4) % COUNT].user_id,
        post_id: index % 2 === 0 ? posts[index].post_id : null,
        comment_id: index % 2 === 1 ? comments[index].comment_id : null,
        reason: index % 2 ? 'Nội dung quảng cáo không phù hợp' : 'Thông tin dinh dưỡng chưa chính xác',
        status: ['PENDING', 'REVIEWING', 'RESOLVED', 'DISMISSED'][index % 4],
        created_at: at(28 - index * 2, index * 9),
      },
    });
  }
  for (let index = 0; index < COUNT; index += 1) {
    await tx.notification.create({
      data: {
        user_id: users[index].user_id,
        content: index % 2 ? 'Bài viết của bạn vừa nhận một bình luận mới.' : 'Thực đơn tuần này đã được đồng bộ vào nhật ký.',
        is_read: index % 3 === 0,
        created_at: at(20 - index, index * 13),
      },
    });
  }

  // ---------- Moderation jobs ----------
  const moderationStatuses = ['COMPLETED', 'COMPLETED', 'PENDING', 'COMPLETED', 'FAILED', 'PROCESSING', 'COMPLETED', 'PENDING', 'COMPLETED', 'FAILED'];
  for (let index = 0; index < COUNT; index += 1) {
    const isPost = index < 5;
    const status = moderationStatuses[index];
    const finished = status === 'COMPLETED' || status === 'FAILED';
    const createdAt = at(22 - index, index * 7);
    const post = isPost ? posts[index] : null;
    const comment = isPost ? null : comments[index];
    await tx.contentModerationJob.create({
      data: {
        id: randomUUID(),
        userId: isPost ? post.author_id : comment.user_id,
        postId: post?.post_id ?? null,
        commentId: comment?.comment_id ?? null,
        contentVersion: 1,
        title: post ? blogTitles[index] : null,
        content: post ? `${blogTitles[index]} — nội dung cần kiểm duyệt tự động.` : comment.content,
        imageUrls: post ? [`https://placehold.co/80x80?text=mod-${index + 1}`] : [],
        status,
        attempt: index % 3,
        availableAt: createdAt,
        result: status === 'COMPLETED' ? { flagged: index % 3 === 0, confidence: Number((0.12 + index * 0.07).toFixed(2)), categories: index % 4 === 0 ? ['misleading'] : [] } : null,
        applied: status === 'COMPLETED' && index % 2 === 0,
        errorCode: status === 'FAILED' ? 'MODERATION_TIMEOUT' : null,
        errorMessage: status === 'FAILED' ? 'Nhà cung cấp kiểm duyệt không phản hồi' : null,
        completedAt: finished ? plusMinutes(createdAt, 4 + index) : null,
        createdAt,
        updatedAt: plusMinutes(createdAt, 30 + index * 3),
      },
    });
  }

  // ---------- Meal plans and journal ----------
  for (let index = 0; index < COUNT; index += 1) {
    const startDate = dateOnly(shiftDays((index - 5) * 7));
    const plan = await tx.mealPlan.create({
      data: {
        user_id: users[index].user_id,
        title: `Thực đơn chay 7 ngày — tuần ${index + 1}`,
        start_date: startDate,
        end_date: new Date(startDate.getTime() + 6 * DAY),
        target_calories: 1800 + index * 60,
      },
    });
    await tx.mealPlanDetail.create({
      data: {
        plan_id: plan.plan_id,
        recipe_id: recipes[index].recipe_id,
        meal_type: ['BREAKFAST', 'LUNCH', 'DINNER'][index % 3],
        day_of_week: (index % 7) + 1,
        custom_food_name: recipeSeed[index][0],
        calories: 400 + index * 10,
        protein: 18 + index,
        carbs: 45 + index,
        fat: 12 + (index % 6),
      },
    });
  }
  for (let index = 0; index < COUNT; index += 1) {
    const consumedDate = dateOnly(shiftDays(-index));
    const mealType = ['BREAKFAST', 'LUNCH', 'DINNER'][index % 3];
    const diary = await tx.foodDiary.create({
      data: {
        plan_key: `seed:${consumedDate.toISOString().slice(0, 10)}:${mealType}:${index}`,
        user_id: users[index].user_id,
        consumed_date: consumedDate,
        meal_type: mealType,
        recipe_id: recipes[index].recipe_id,
        custom_food_name: recipeSeed[index][0],
        calories: 380 + index * 12,
      },
    });
    await tx.diaryNutrients.create({
      data: {
        diary_id: diary.diary_id,
        serving: '1 phần',
        protein: 16 + index,
        carbs: 48 + index,
        fat: 11 + (index % 5),
        fiber: 6 + (index % 4),
      },
    });
  }

  // ---------- AI records ----------
  for (let index = 0; index < COUNT; index += 1) {
    const type = index % 2 === 0 ? 'CHAT' : 'MEAL_PLAN';
    const createdAt = at(31 - index * 2, index * 17);
    const failed = index === 8;
    const completedAt = failed ? null : plusMinutes(createdAt, 1 + index);
    await tx.aiGeneration.create({
      data: {
        id: randomUUID(),
        userId: users[index].user_id,
        type,
        status: failed ? 'FAILED' : 'COMPLETED',
        modelName: type === 'MEAL_PLAN' ? 'recipe-planner-v1' : 'gemini-3.5-flash',
        requestPayload: { message: `Yêu cầu mẫu số ${index + 1}` },
        promptMessages: [{ role: 'user', content: `Yêu cầu mẫu số ${index + 1}` }],
        responsePayload: failed ? null : type === 'MEAL_PLAN'
          ? { title: `Thực đơn mẫu ${index + 1}`, weeklyPlan: [] }
          : { reply: `Trả lời mẫu số ${index + 1}`, disclaimer: 'Tham khảo, không thay thế bác sĩ.' },
        errorCode: failed ? 'PROVIDER_TIMEOUT' : null,
        errorMessage: failed ? 'Gemini không phản hồi trong thời gian chờ' : null,
        completedAt,
        createdAt,
        updatedAt: completedAt ?? createdAt,
      },
    });
    await tx.aiLog.create({
      data: {
        modelName: ['gemini-3.5-flash', 'recipe-planner-v1', 'fallback-nutrition-v1', 'moderation-guard-v1'][index % 4],
        action: ['CHAT', 'MEAL_PLAN', 'MODERATE_POST', 'VIDEO_SUMMARY'][index % 4],
        status: ['SUCCESS', 'WARNING', 'ERROR', 'SUCCESS'][index % 4],
        kind: 'AI',
        latencyMs: 120 + index * 90,
        accuracyScore: index % 3 === 0 ? null : Number((0.82 + index * 0.01).toFixed(2)),
        errorFeedback: index % 4 === 1 ? 'Gemini request timed out' : index % 4 === 2 ? 'Malformed provider response' : null,
        createdAt: at(29 - index * 2, index * 11),
      },
    });
  }

  // ---------- Guest quotas ----------
  for (let index = 0; index < COUNT; index += 1) {
    await tx.guestQuota.create({
      data: {
        guestId: `guest:seed-${String(index + 1).padStart(2, '0')}`,
        quotaDate: dateOnly(shiftDays(-(index % 4))),
        usedCount: index % 4,
        reservationRevision: index % 3,
        updatedAt: at(index, index * 5),
      },
    });
  }

  // ---------- Video recipe summary jobs + summaries ----------
  for (let index = 0; index < COUNT; index += 1) {
    const createdAt = at(27 - index * 2, index * 17);
    const videoId = `seedVid${String(index + 1).padStart(4, '0')}`;
    const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const completedAt = plusMinutes(createdAt, 12 + index * 2);
    const job = await tx.videoRecipeSummaryJob.create({
      data: {
        id: randomUUID(),
        userId: users[index].user_id,
        activeUserId: null,
        videoId,
        videoUrl,
        pipelineVersion: 'v1',
        status: 'COMPLETED',
        stage: 'SAVING_RESULT',
        attempt: 1,
        availableAt: createdAt,
        metadata: { title: videoTitles[index] },
        transcript: { segments: [`Đoạn ${index + 1}: sơ chế nguyên liệu`, 'Bước 2: nấu chín'] },
        completedAt,
        createdAt,
        updatedAt: completedAt,
      },
    });
    await tx.videoRecipeSummary.create({
      data: {
        id: randomUUID(),
        jobId: job.id,
        userId: users[index].user_id,
        videoId,
        videoUrl,
        recipe: {
          title: `Công thức từ video ${index + 1}`,
          ingredients: ['đậu hũ', 'nấm hương'],
          steps: ['Sơ chế nguyên liệu', 'Xào nấm với đậu hũ', 'Nêm nước tương và hoàn thành'],
        },
        createdAt: completedAt,
        updatedAt: completedAt,
      },
    });
  }

  // ---------- Ingredient lookup jobs ----------
  for (let index = 0; index < COUNT; index += 1) {
    const createdAt = at(26 - index * 2, index * 19);
    const failed = index === 5;
    const pending = index === 8;
    const status = failed ? 'FAILED' : pending ? 'PENDING' : 'COMPLETED';
    const completedAt = status === 'PENDING' ? null : plusMinutes(createdAt, 3 + index);
    await tx.ingredientLookupJob.create({
      data: {
        id: randomUUID(),
        ownerKey: hash64(`seed-owner-${index + 1}`),
        activeKey: null,
        ingredientName: ingredientSeed[index][0],
        status,
        ingredientId: status === 'COMPLETED' ? ingredients[index].ingredient_id : null,
        sourcePhoto: PNG_1X1,
        sourceMimeType: 'image/png',
        reservation: { reserved: true },
        errorCode: failed ? 'VISION_TIMEOUT' : null,
        errorMessage: failed ? 'Nhà cung cấp vision không phản hồi' : null,
        completedAt,
        createdAt,
        updatedAt: completedAt ?? createdAt,
      },
    });
  }

  // ---------- Password reset records ----------
  for (let index = 0; index < COUNT; index += 1) {
    const createdAt = at(18 - index, index * 5);
    const tokenExpiresAt = plusMinutes(createdAt, 30);
    await tx.passwordResetToken.create({
      data: {
        id: randomUUID(),
        userId: users[index].user_id,
        tokenHash: hash64(`seed-token-${index + 1}`),
        tokenVersion: 0,
        expiresAt: tokenExpiresAt,
        consumedAt: index % 3 === 0 ? plusMinutes(createdAt, 5) : null,
        createdAt,
        updatedAt: plusMinutes(createdAt, 5 + index),
      },
    });
    const lastSentAt = at(17 - index, index * 7);
    const otpExpiresAt = plusMinutes(lastSentAt, 10);
    const consumedAt = index % 2 === 1 ? plusMinutes(lastSentAt, 3) : null;
    await tx.passwordResetOtp.create({
      data: {
        id: randomUUID(),
        userId: users[index].user_id,
        otpHash: hash64(`seed-otp-${index + 1}`),
        tokenVersion: 0,
        attempts: index % 4,
        expiresAt: otpExpiresAt,
        lastSentAt,
        consumedAt,
        createdAt: lastSentAt,
        updatedAt: consumedAt ?? lastSentAt,
      },
    });
  }
}

async function main() {
  const tables = await publicTables();
  if (tables.length !== 41) console.warn(`Expected 41 public tables, found ${tables.length}.`);

  await backup(tables);

  await prisma.$transaction(async (tx) => {
    const list = tables.map((table) => `"${table}"`).join(', ');
    await tx.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);

    await seed(tx);

    const counts = {};
    for (const table of tables) {
      const [row] = await tx.$queryRawUnsafe(`SELECT count(*)::int AS count FROM "${table}"`);
      counts[table] = row.count;
      if (row.count !== COUNT) throw new Error(`Table ${table} has ${row.count} rows, expected ${COUNT}`);
    }
    console.log(`Reset + seed committed: ${tables.length} tables × ${COUNT} rows = ${tables.length * COUNT}.`);
  }, { timeout: 180_000, maxWait: 20_000 });

  const users = await prisma.user.findMany({ select: { email: true, password_hash: true, role: true } });
  let passwordOk = 0;
  for (const user of users) {
    if (await bcrypt.compare(DEMO_PASSWORD, user.password_hash)) passwordOk += 1;
  }
  if (users.length !== COUNT || passwordOk !== COUNT) {
    throw new Error(`User password verification failed (${passwordOk}/${users.length}).`);
  }
  console.log(`Verified: ${users.length} users; ${passwordOk}/${users.length} use password "${DEMO_PASSWORD}".`);
  console.log(`Admin login: ${users.find((user) => user.role === 1).email} / ${DEMO_PASSWORD}`);
}

try {
  await main();
} catch (error) {
  console.error('Reseed failed:', error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
