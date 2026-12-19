import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma.js';

/**
 * Full database reset: clears every table EXCEPT "users", then seeds at least
 * 10 rows per table with coherent, cross-referenced demo data.
 *
 * - Existing users are kept untouched.
 * - 10 demo members are added (needed by one-row-per-user tables such as
 *   health_profiles / profile_preferences / password_reset_otps).
 * - A JSON backup of the pre-reset contents is written to prisma/backups/.
 *
 * Run with: npm run db:reseed
 */

const DEMO_PASSWORD = 'Demo@12345';
const today = new Date();
const day = (offset) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
const iso = (date) => date.toISOString();
const dateOnly = (date) => new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));

const managedTables = Prisma.dmmf.datamodel.models
  .map((model) => model.dbName ?? model.name)
  .filter((table) => table !== 'users');

function jsonReplacer(_key, value) {
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Uint8Array) return Buffer.from(value).toString('base64');
  return value;
}

async function backup() {
  const directory = new URL('./backups/', import.meta.url);
  await mkdir(directory, { recursive: true });
  const snapshot = {};
  for (const table of managedTables) {
    snapshot[table] = await prisma.$queryRawUnsafe(`SELECT * FROM "${table}"`);
  }
  const file = new URL(`pre-reseed-${Date.now()}.json`, directory);
  await writeFile(file, JSON.stringify(snapshot, jsonReplacer, 1), 'utf8');
  const total = Object.values(snapshot).reduce((sum, rows) => sum + rows.length, 0);
  console.log(`Backup: ${total} rows -> ${file.pathname}`);
}

async function truncate() {
  const list = managedTables.map((table) => `"${table}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
  console.log(`Cleared ${managedTables.length} tables (users kept).`);
}

async function seedUsers() {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const people = [
    ['an.nguyen@group6.local', 'Nguyễn Văn An'],
    ['binh.tran@group6.local', 'Trần Thanh Bình'],
    ['chi.le@group6.local', 'Lê Ngọc Chi'],
    ['dung.pham@group6.local', 'Phạm Tiến Dũng'],
    ['giang.hoang@group6.local', 'Hoàng Thu Giang'],
    ['ha.vu@group6.local', 'Vũ Minh Hà'],
    ['khoa.dang@group6.local', 'Đặng Đăng Khoa'],
    ['lan.do@group6.local', 'Đỗ Thị Lan'],
    ['minh.bui@group6.local', 'Bùi Nhật Minh'],
    ['nga.ngo@group6.local', 'Ngô Thanh Nga'],
  ];
  for (const [email, fullName] of people) {
    await prisma.user.upsert({
      where: { email },
      update: { full_name: fullName, status: 'ACTIVE' },
      create: { email, full_name: fullName, password_hash: hash, role: 2, status: 'ACTIVE' },
    });
  }
  const users = await prisma.user.findMany({
    where: { deleted_at: null, status: 'ACTIVE' },
    select: { user_id: true, email: true, full_name: true },
    orderBy: { user_id: 'asc' },
  });
  console.log(`Users: ${users.length} active (2 existing + ${people.length} demo).`);
  return users;
}

async function main() {
  await backup();
  await truncate();

  const users = await seedUsers();
  const userAt = (index) => users[index % users.length].user_id;
  const tenUsers = users.slice(0, Math.max(10, users.length));

  // ---------- Taxonomies ----------
  const dietTypes = await Promise.all([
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
  ].map((data) => prisma.dietType.create({ data })));

  const categories = await Promise.all([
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
  ].map((name) => prisma.category.create({ data: { name } })));

  // ---------- Ingredients ----------
  const ingredientSeed = [
    ['Đậu hũ', 76, 8.1, 4.8, 1.9, 0.3, 'protein', 'Đông Á', true, 'Đậu hũ mềm giàu đạm thực vật và canxi.', 'Chiên, hấp, kho hoặc nấu canh.', 'tofu, đậu phụ'],
    ['Nấm hương', 34, 2.2, 0.5, 6.8, 2.5, 'mushroom', 'Châu Á', true, 'Nấm hương thơm đậm vị umami tự nhiên.', 'Xào, kho hoặc hầm nước dùng.', 'shiitake, nấm đông cô'],
    ['Đậu lăng', 116, 9.0, 0.4, 20.1, 7.9, 'protein', 'Trung Đông', true, 'Đậu lăng giàu sắt và chất xơ.', 'Nấu súp, hầm cà ri hoặc trộn salad.', 'lentil, đậu triều'],
    ['Đậu gà', 164, 8.9, 2.6, 27.4, 7.6, 'protein', 'Trung Đông', true, 'Đậu gà bùi, giàu đạm và chất xơ.', 'Luộc, nghiền làm hummus hoặc nướng.', 'chickpea, đậu kê'],
    ['Rau bina', 23, 2.9, 0.4, 3.6, 2.2, 'vegetable', 'Châu Âu', true, 'Rau bina giàu sắt, folate và vitamin K.', 'Xào nhanh, nấu canh hoặc ăn sống.', 'spinach, cải bó xôi'],
    ['Cà chua', 18, 0.9, 0.2, 3.9, 1.2, 'vegetable', 'Nam Mỹ', true, 'Cà chua chín giàu lycopene và vitamin C.', 'Sốt, salad, nấu canh chua.', 'tomato, cà đỏ'],
    ['Khoai lang', 86, 1.6, 0.1, 20.1, 3.0, 'vegetable', 'Nam Mỹ', true, 'Khoai lang ngọt tự nhiên, giàu beta-carotene.', 'Luộc, nướng hoặc hấp.', 'sweet potato, khoai mật'],
    ['Gạo lứt', 111, 2.6, 0.9, 23.0, 1.8, 'vegetable', 'Đông Nam Á', true, 'Gạo lứt nguyên cám, chỉ số đường huyết thấp.', 'Nấu cơm, cháo hoặc trộn salad.', 'brown rice, gạo nguyên cám'],
    ['Hạt điều', 553, 18.2, 43.9, 30.2, 3.3, 'vegetable', 'Ấn Độ', true, 'Hạt điều béo bùi, giàu magie.', 'Rang, làm sữa hạt hoặc sốt.', 'cashew, đào lộn hột'],
    ['Sữa đậu nành', 54, 3.3, 1.8, 6.3, 0.6, 'other', 'Đông Á', true, 'Sữa đậu nành không đường, giàu protein.', 'Uống trực tiếp, làm sinh tố hoặc sốt.', 'soy milk, sữa đậu'],
    ['Gelatin', 62, 0.1, 0.0, 0.0, 0.0, 'additive', 'Châu Âu', false, 'Gelatin có nguồn gốc động vật, cần tránh.', 'Thay bằng agar hoặc pectin.', 'gelatine, E441'],
    ['Agar agar', 26, 0.5, 0.0, 6.2, 0.5, 'additive', 'Đông Á', true, 'Agar từ rong biển, dùng làm đông thực vật.', 'Nấu với nước để làm thạch.', 'agar, thạch rau câu'],
  ];
  const ingredients = [];
  for (const [name, calories, protein, fat, carbs, fiber, category, origin, plant, description, cooking, aliases] of ingredientSeed) {
    const ingredient = await prisma.ingredient.create({
      data: {
        name,
        calories_per_100g: calories,
        protein,
        fat,
        carbs,
        fiber,
        details: { create: { category, origin, plant, description, cooking, aliases, image_url: `https://placehold.co/400x300?text=${encodeURIComponent(name)}` } },
        image: {
          create: {
            mime_type: 'image/png',
            image_data: Buffer.from('89504E470D0A1A0A', 'hex'),
            attribution: 'Group6 seed',
            source_url: 'https://placehold.co/400x300',
            license: 'CC0',
            license_text: 'Public Domain',
          },
        },
      },
    });
    ingredients.push(ingredient);
    await prisma.liquidIngredientDensity.create({
      data: { ingredient_id: ingredient.ingredient_id, density: category === 'other' ? 1.03 : 1 },
    });
  }

  const alternatives = [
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
  for (const [id, chip, emoji, original, role, list, description, keywords] of alternatives) {
    await prisma.ingredientAlternative.create({
      data: { id, chip, emoji, original, role, alternatives: list, description, keywords },
    });
  }

  // ---------- Recipes ----------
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
  const recipes = [];
  for (const [name, categoryIndex, dietIndex, calories, prepTime, instructions] of recipeSeed) {
    recipes.push(await prisma.recipe.create({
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
    }));
  }
  for (let index = 0; index < recipes.length; index += 1) {
    await prisma.recipeIngredient.create({
      data: {
        recipe_id: recipes[index].recipe_id,
        ingredient_id: ingredients[index % ingredients.length].ingredient_id,
        quantity: 100 + index * 10,
        unit: 'g',
      },
    });
  }

  // ---------- Restaurants ----------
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
  const restaurants = [];
  for (let index = 0; index < restaurantSeed.length; index += 1) {
    const [name, address, phone, latitude, longitude, city] = restaurantSeed[index];
    const restaurant = await prisma.restaurant.create({
      data: {
        name,
        address,
        phone,
        image_url: `https://placehold.co/640x360?text=${encodeURIComponent(name)}`,
        rating: 4.2 + (index % 5) * 0.1,
        latitude,
        longitude,
        diet_type_id: dietTypes[index % dietTypes.length].diet_type_id,
        isIngredientShop: index >= 8,
        source: 'seed',
        status: 'APPROVED',
        place_id: `seed-place-${String(index + 1).padStart(2, '0')}`,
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
    await prisma.restaurantRecipe.create({
      data: { restaurant_id: restaurant.restaurant_id, recipe_id: recipes[index % recipes.length].recipe_id },
    });
    await prisma.restaurantMenuPrice.create({
      data: {
        restaurant_id: restaurant.restaurant_id,
        recipe_id: recipes[index % recipes.length].recipe_id,
        price: 45000 + index * 5000,
      },
    });
  }
  for (let index = 0; index < 10; index += 1) {
    await prisma.restaurantReview.create({
      data: {
        restaurant_id: restaurants[index].restaurant_id,
        user_id: userAt(index),
        stars: 4 + (index % 2),
        content: `Không gian sạch, món ${recipeSeed[index % recipeSeed.length][0].toLowerCase()} rất vừa vị.`,
        created_at: day(-index),
      },
    });
  }

  // ---------- Posts, comments, engagement ----------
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
  const posts = [];
  for (let index = 0; index < 10; index += 1) {
    posts.push(await prisma.post.create({
      data: {
        author_id: userAt(index),
        post_type: 'BLOG',
        status: 'PUBLISHED',
        moderationVersion: 1,
        created_at: day(-(index + 1)),
        blog: { create: { title: blogTitles[index], content: `${blogTitles[index]}.\n\nChia sẻ từ cộng đồng ChayXanh: nguyên liệu dễ tìm, cách làm đơn giản và những lưu ý khi chuyển sang ăn chay.` } },
      },
    }));
  }
  for (let index = 0; index < 10; index += 1) {
    posts.push(await prisma.post.create({
      data: {
        author_id: userAt(index + 1),
        post_type: 'VIDEO',
        status: 'PUBLISHED',
        moderationVersion: 1,
        created_at: day(-(index + 11)),
        video: {
          create: {
            title: videoTitles[index],
            video_url: `https://www.youtube.com/watch?v=seedVid${String(index + 1).padStart(4, '0')}`,
            thumbnail_url: `https://placehold.co/640x360?text=${encodeURIComponent(videoTitles[index])}`,
            duration: 300 + index * 60,
            transcript: `Xin chào, hôm nay mình hướng dẫn ${videoTitles[index].toLowerCase()}. Nguyên liệu gồm đậu hũ, nấm và rau củ.`,
          },
        },
      },
    }));
  }
  for (let index = 0; index < 10; index += 1) {
    await prisma.postCategory.create({
      data: { post_id: posts[index].post_id, category_id: categories[index % categories.length].category_id },
    });
  }
  for (let index = 0; index < 10; index += 1) {
    await prisma.postAttachment.create({
      data: {
        post_id: posts[index].post_id,
        file_url: `https://placehold.co/800x600?text=attachment-${index + 1}`,
        file_type: 'image',
        file_name: `attachment-${index + 1}.png`,
        created_at: day(-(index + 1)),
      },
    });
  }
  for (let index = 0; index < 10; index += 1) {
    await prisma.comment.create({
      data: {
        post_id: posts[index].post_id,
        user_id: userAt(index + 2),
        content: `Món này nhìn hấp dẫn quá, mình sẽ thử vào cuối tuần! (${index + 1})`,
        status: 'ACTIVE',
        created_at: day(-index),
      },
    });
  }
  for (let index = 0; index < 10; index += 1) {
    await prisma.postVote.create({
      data: { user_id: userAt(index), post_id: posts[index].post_id, vote_type: 'UP' },
    });
  }
  for (let index = 0; index < 10; index += 1) {
    await prisma.report.create({
      data: {
        reporter_id: userAt(index + 3),
        post_id: posts[index].post_id,
        reason: index % 2 ? 'Nội dung quảng cáo không phù hợp' : 'Thông tin dinh dưỡng chưa chính xác',
        status: index % 3 === 0 ? 'RESOLVED' : 'PENDING',
        created_at: day(-index),
      },
    });
  }
  for (let index = 0; index < 10; index += 1) {
    await prisma.notification.create({
      data: {
        user_id: userAt(index),
        content: index % 2 ? 'Bài viết của bạn vừa nhận một bình luận mới.' : 'Thực đơn tuần này đã được đồng bộ vào nhật ký.',
        is_read: index % 3 === 0,
        created_at: day(-index),
      },
    });
  }
  for (let index = 0; index < 10; index += 1) {
    await prisma.contentModerationJob.create({
      data: {
        userId: userAt(index),
        postId: posts[index].post_id,
        contentVersion: 1,
        title: blogTitles[index],
        content: `${blogTitles[index]} — nội dung cần kiểm duyệt tự động.`,
        imageUrls: [],
        status: index % 3 === 0 ? 'COMPLETED' : 'PENDING',
        attempt: 0,
        result: index % 3 === 0 ? { flagged: false, confidence: 0.12, categories: [] } : null,
        applied: index % 3 === 0,
        completedAt: index % 3 === 0 ? day(-index) : null,
      },
    });
  }

  // ---------- Health & journal ----------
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
  for (let index = 0; index < 10; index += 1) {
    const [height, weight, delta, gender, goal] = healthSeed[index];
    const userId = tenUsers[index].user_id;
    const bmi = Number((weight / (height / 100) ** 2).toFixed(1));
    await prisma.healthProfile.create({
      data: {
        user_id: userId,
        diet_type_id: dietTypes[index % dietTypes.length].diet_type_id,
        height,
        weight,
        dob: new Date(Date.UTC(1990 + (index % 10), (index * 3) % 12, 10)),
        gender,
        health_goal: goal,
      },
    });
    await prisma.healthHistory.create({
      data: { user_id: userId, recorded_date: day(-index * 7), weight, bmi },
    });
    await prisma.profilePreference.create({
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
    await prisma.userAllergy.create({
      data: { user_id: userId, ingredient_id: ingredients[index].ingredient_id },
    });
  }
  for (let index = 0; index < 10; index += 1) {
    const plan = await prisma.mealPlan.create({
      data: {
        user_id: tenUsers[index].user_id,
        title: `Thực đơn chay 7 ngày — tuần ${index + 1}`,
        start_date: dateOnly(day(-index * 7)),
        end_date: dateOnly(day(-index * 7 + 6)),
        target_calories: 1800 + index * 60,
      },
    });
    const detail = await prisma.mealPlanDetail.create({
      data: {
        plan_id: plan.plan_id,
        recipe_id: recipes[index % recipes.length].recipe_id,
        meal_type: ['BREAKFAST', 'LUNCH', 'DINNER'][index % 3],
        day_of_week: (index % 7) + 1,
        custom_food_name: recipeSeed[index % recipeSeed.length][0],
        calories: 400 + index * 10,
        protein: 18 + index,
        carbs: 45 + index,
        fat: 12 + (index % 6),
      },
    });
    void detail;
    const diary = await prisma.foodDiary.create({
      data: {
        plan_key: `seed:${dailyKey(day(-index))}:${['BREAKFAST', 'LUNCH', 'DINNER'][index % 3]}`,
        user_id: tenUsers[index].user_id,
        consumed_date: dateOnly(day(-index)),
        meal_type: ['BREAKFAST', 'LUNCH', 'DINNER'][index % 3],
        recipe_id: recipes[index % recipes.length].recipe_id,
        custom_food_name: recipeSeed[index % recipeSeed.length][0],
        calories: 380 + index * 12,
      },
    });
    await prisma.diaryNutrients.create({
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
  for (let index = 0; index < 10; index += 1) {
    const type = ['CHAT', 'MEAL_PLAN', 'FOOD_SCAN'][index % 3];
    await prisma.aiGeneration.create({
      data: {
        userId: userAt(index),
        type,
        status: type === 'FOOD_SCAN' && index % 5 === 0 ? 'FAILED' : 'COMPLETED',
        modelName: type === 'MEAL_PLAN' ? 'recipe-planner-v1' : 'gemini-3.5-flash',
        requestPayload: { message: `Yêu cầu mẫu số ${index + 1}` },
        promptMessages: [{ role: 'user', content: `Yêu cầu mẫu số ${index + 1}` }],
        responsePayload: type === 'MEAL_PLAN'
          ? { title: `Thực đơn mẫu ${index + 1}`, weeklyPlan: [] }
          : { reply: `Trả lời mẫu số ${index + 1}`, disclaimer: 'Tham khảo, không thay thế bác sĩ.' },
        completedAt: day(-index),
        createdAt: day(-index),
      },
    });
    await prisma.aiLog.create({
      data: {
        modelName: ['gemini-3.5-flash', 'recipe-planner-v1', 'fallback-nutrition-v1', 'moderation-guard-v1'][index % 4],
        action: ['CHAT', 'MEAL_PLAN', 'FOOD_SCAN', 'MODERATE_POST'][index % 4],
        status: ['SUCCESS', 'WARNING', 'ERROR', 'FAILED', 'SUCCESS'][index % 5],
        kind: 'AI',
        latencyMs: 120 + index * 90,
        accuracyScore: index % 3 === 0 ? null : Number((0.82 + index * 0.01).toFixed(2)),
        errorFeedback: index % 5 === 2 ? 'Gemini request timed out' : null,
        createdAt: day(-index),
      },
    });
  }
  for (let index = 0; index < 10; index += 1) {
    await prisma.guestQuota.create({
      data: {
        guestId: `guest:seed-${String(index + 1).padStart(2, '0')}`,
        quotaDate: dateOnly(today),
        usedCount: index % 4,
        reservationRevision: 0,
      },
    });
  }
  // 12 jobs so the 2 failures leave 10 summarised recipes behind.
  for (let index = 0; index < 12; index += 1) {
    const userId = userAt(index);
    const videoId = `seedVid${String(index + 1).padStart(4, '0')}`;
    const failed = index >= 10;
    const job = await prisma.videoRecipeSummaryJob.create({
      data: {
        userId,
        activeUserId: null,
        videoId,
        videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
        pipelineVersion: 'v1',
        status: failed ? 'FAILED' : 'COMPLETED',
        stage: 'SAVING_RESULT',
        attempt: failed ? 2 : 1,
        metadata: { title: `Video mẫu ${index + 1}` },
        transcript: { segments: [`Đoạn ${index + 1}: sơ chế nguyên liệu`, 'Bước 2: nấu chín'] },
        errorCode: failed ? 'TRANSCRIBE_FAILED' : null,
        errorMessage: failed ? 'Không lấy được phụ đề' : null,
        completedAt: day(-index),
      },
    });
    if (!failed) {
      await prisma.videoRecipeSummary.create({
        data: {
          jobId: job.id,
          userId,
          videoId,
          videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
          recipe: {
            title: `Công thức từ video ${index + 1}`,
            ingredients: ['đậu hũ', 'nấm hương', 'rau bina'],
            steps: ['Sơ chế nguyên liệu', 'Xào nấm với đậu hũ', 'Nêm nước tương và hoàn thành'],
          },
        },
      });
    }
    await prisma.ingredientLookupJob.create({
      data: {
        ownerKey: `seed-owner-${String(index + 1).padStart(2, '0')}`,
        activeKey: null,
        ingredientName: ingredientSeed[index % ingredientSeed.length][0],
        status: index % 5 === 0 ? 'FAILED' : 'COMPLETED',
        ingredientId: ingredients[index % ingredients.length].ingredient_id,
        reservation: { reserved: true },
        errorCode: index % 5 === 0 ? 'VISION_TIMEOUT' : null,
        errorMessage: index % 5 === 0 ? 'Nhà cung cấp vision không phản hồi' : null,
        completedAt: day(-index),
      },
    });
  }
  for (let index = 0; index < 10; index += 1) {
    await prisma.passwordResetToken.create({
      data: {
        userId: userAt(index),
        tokenHash: `${String(index + 1).padStart(2, '0')}${'a'.repeat(62)}`,
        tokenVersion: 0,
        expiresAt: day(1),
        consumedAt: null,
        createdAt: day(-index),
      },
    });
    await prisma.passwordResetOtp.create({
      data: {
        userId: tenUsers[index].user_id,
        otpHash: `${String(index + 1).padStart(2, '0')}${'b'.repeat(62)}`,
        tokenVersion: 0,
        attempts: index % 3,
        expiresAt: day(1),
        lastSentAt: day(-index),
        consumedAt: null,
      },
    });
  }

  console.log('Seed complete.');
}

function dailyKey(date) {
  return date.toISOString().slice(0, 10);
}

try {
  await main();
} catch (error) {
  console.error('Reseed failed:', error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
