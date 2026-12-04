import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Group6 database...');

  // 1. Seed DietTypes
  const dietTypes = [
    { name: 'Vegan (Thuần chay)', description: 'Không sử dụng thịt, cá, trứng, sữa và mật ong' },
    { name: 'Lacto-Vegetarian (Chay có sữa)', description: 'Ăn thực vật và các chế phẩm từ sữa' },
    { name: 'Ovo-Vegetarian (Chay có trứng)', description: 'Ăn thực vật và trứng' },
    { name: 'Lacto-Ovo Vegetarian', description: 'Ăn thực vật, trứng và sữa' },
  ];

  for (const diet of dietTypes) {
    await prisma.dietType.upsert({
      where: { name: diet.name },
      update: { description: diet.description },
      create: diet,
    });
  }

  // 2. Seed Categories
  const categories = [
    'Món chính (Main Course)',
    'Món khai vị (Appetizer)',
    'Món canh & Súp (Soup)',
    'Salad & Gỏi chay',
    'Món tráng miệng (Dessert)',
    'Đồ uống lành mạnh (Healthy Drinks)',
  ];

  for (const name of categories) {
    await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // 3. Seed default Admin account (role = 1)
  const adminEmail = 'admin@group6.local';
  const passwordHash = await bcrypt.hash('Admin@123', 10);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      password_hash: passwordHash,
      full_name: 'Group6 Admin',
      role: 1,
      status: 'ACTIVE',
    },
  });

  // 4. Seed sample Posts (1 BLOG + 1 VIDEO) idempotently when posts table is empty
  const existingPostCount = await prisma.post.count();
  if (existingPostCount === 0) {
    const mainCourseCategory = await prisma.category.findUnique({
      where: { name: 'Món chính (Main Course)' },
    });
    const soupCategory = await prisma.category.findUnique({
      where: { name: 'Món canh & Súp (Soup)' },
    });

    await prisma.post.create({
      data: {
        author_id: adminUser.user_id,
        post_type: 'BLOG',
        status: 'PUBLISHED',
        blog: {
          create: {
            title: '5 Món Chay Thanh Đạm Dễ Làm Trong 15 Phút',
            content:
              'Đậu hũ sốt cà chua, canh rong biển đậu hũ non, salad bơ hạt chia và rau củ hấp chấm xì dầu gừng giúp bữa cơm chay đủ chất mà nhanh gọn.',
          },
        },
        ...(mainCourseCategory && {
          post_categories: {
            create: [{ category_id: mainCourseCategory.category_id }],
          },
        }),
      },
    });

    await prisma.post.create({
      data: {
        author_id: adminUser.user_id,
        post_type: 'VIDEO',
        status: 'PUBLISHED',
        video: {
          create: {
            title: 'Cách Nấu Phở Chay Nước Dùng Ngọt Tự Nhiên Từ Rau Củ',
            video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            thumbnail_url: 'https://placehold.co/640x360?text=Pho+Chay',
            duration: 480,
            transcript:
              'Hầm củ cải trắng, cà rốt, hành tây nướng cùng hoa hồi, quế chi trong 45 phút để lấy nước dùng phở chay thanh ngọt.',
          },
        },
        ...(mainCourseCategory &&
          soupCategory && {
            post_categories: {
              create: [
                { category_id: mainCourseCategory.category_id },
                { category_id: soupCategory.category_id },
              ],
            },
          }),
      },
    });
  }

  // 5. Seed sample Recipes + Vegan Restaurants & Menu Links idempotently
  const existingRestaurantCount = await prisma.restaurant.count();
  if (existingRestaurantCount === 0) {
    const veganDiet = await prisma.dietType.findUnique({
      where: { name: 'Vegan (Thuần chay)' },
    });
    const lactoDiet = await prisma.dietType.findUnique({
      where: { name: 'Lacto-Vegetarian (Chay có sữa)' },
    });
    const mainCourseCategory = await prisma.category.findUnique({
      where: { name: 'Món chính (Main Course)' },
    });
    const soupCategory = await prisma.category.findUnique({
      where: { name: 'Món canh & Súp (Soup)' },
    });

    let seededRecipes = await prisma.recipe.findMany({ take: 4 });
    if (seededRecipes.length === 0) {
      const recipeDefs = [
        {
          recipe_name: 'Phở Chay Nước Dùng Rau Củ',
          description: 'Phở chay thanh ngọt từ củ cải trắng, cà rốt, nấm hương và đậu hũ chiên giòn.',
          prep_time: 35,
          total_calories: 380,
          category_id: soupCategory?.category_id ?? null,
          diet_type_id: veganDiet?.diet_type_id ?? null,
          instructions: 'Hầm nước dùng rau củ 45 phút với quế hồi, chan lên bánh phở và nấm đùi gà.',
        },
        {
          recipe_name: 'Cà Ri Khoai Lang Đậu Hũ',
          description: 'Cà ri chay béo thơm nước cốt dừa dùng kèm bánh mì hoặc cơm gạo lứt.',
          prep_time: 30,
          total_calories: 450,
          category_id: mainCourseCategory?.category_id ?? null,
          diet_type_id: veganDiet?.diet_type_id ?? null,
          instructions: 'Phi thơm sả bột cà ri, nấu khoai lang, đậu hũ và nước cốt dừa đến khi sánh mịn.',
        },
        {
          recipe_name: 'Cơm Chay Thập Cẩm Dưỡng Sinh',
          description: 'Cơm gạo lứt ăn kèm nấm kho tộ, chả chay hấp và rau củ luộc chấm kho quẹt chay.',
          prep_time: 25,
          total_calories: 490,
          category_id: mainCourseCategory?.category_id ?? null,
          diet_type_id: veganDiet?.diet_type_id ?? null,
          instructions: 'Nấu cơm gạo lứt dẻo, dọn kèm nấm rơm kho tiêu và rau luộc theo mùa.',
        },
        {
          recipe_name: 'Đậu Hũ Non Sốt Nấm Đông Cô',
          description: 'Đậu hũ non mềm mịn sốt nấm đông cô đậm đà ít dầu mỡ.',
          prep_time: 20,
          total_calories: 310,
          category_id: mainCourseCategory?.category_id ?? null,
          diet_type_id: lactoDiet?.diet_type_id ?? null,
          instructions: 'Hấp đậu hũ non 5 phút rồi rưới sốt nấm đông cô dầu hào chay lên trên.',
        },
      ];

      seededRecipes = [];
      for (const rec of recipeDefs) {
        seededRecipes.push(await prisma.recipe.create({ data: rec }));
      }
    }

    const phoRecipe = seededRecipes[0];
    const curryRecipe = seededRecipes[1] ?? seededRecipes[0];
    const riceRecipe = seededRecipes[2] ?? seededRecipes[0];
    const tofuRecipe = seededRecipes[3] ?? seededRecipes[0];

    const restaurantDefs = [
      {
        name: 'Bếp Chay An Nhiên',
        address: '124 Nguyễn Đình Chiểu, Quận 3, TP.HCM',
        phone: '0901234501',
        image_url:
          'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=700&q=80',
        rating: 4.8,
        latitude: 10.7798,
        longitude: 106.6912,
        diet_type_id: veganDiet?.diet_type_id ?? null,
        isIngredientShop: false,
        status: 'APPROVED',
        details: {
          city: 'TP.HCM',
          hours: '07:00 - 21:30',
          price_range: '45.000đ - 120.000đ',
          separate_kitchen: true,
        },
        menu: [
          { recipe_id: phoRecipe.recipe_id, price: 55000 },
          { recipe_id: curryRecipe.recipe_id, price: 65000 },
        ],
      },
      {
        name: 'Nhà Hàng Chay Sen Xanh',
        address: '58 Phan Đình Phùng, Ba Đình, Hà Nội',
        phone: '0901234502',
        image_url:
          'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=700&q=80',
        rating: 4.7,
        latitude: 21.0411,
        longitude: 105.8407,
        diet_type_id: veganDiet?.diet_type_id ?? null,
        isIngredientShop: false,
        status: 'APPROVED',
        details: {
          city: 'Hà Nội',
          hours: '08:00 - 22:00',
          price_range: '60.000đ - 180.000đ',
          separate_kitchen: true,
        },
        menu: [
          { recipe_id: phoRecipe.recipe_id, price: 60000 },
          { recipe_id: tofuRecipe.recipe_id, price: 75000 },
        ],
      },
      {
        name: 'Tiệm Cơm Chay Bồ Đề',
        address: '210 Lê Lợi, Hải Châu, Đà Nẵng',
        phone: '0901234503',
        image_url:
          'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=700&q=80',
        rating: 4.6,
        latitude: 16.0715,
        longitude: 108.2208,
        diet_type_id: lactoDiet?.diet_type_id ?? null,
        isIngredientShop: false,
        status: 'APPROVED',
        details: {
          city: 'Đà Nẵng',
          hours: '06:30 - 20:30',
          price_range: '25.000đ - 60.000đ',
          separate_kitchen: true,
        },
        menu: [
          { recipe_id: riceRecipe.recipe_id, price: 35000 },
          { recipe_id: tofuRecipe.recipe_id, price: 40000 },
        ],
      },
      {
        name: 'Vườn Thực Vật Organic Mart',
        address: '89 Thảo Điền, TP. Thủ Đức, TP.HCM',
        phone: '0901234504',
        image_url:
          'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=700&q=80',
        rating: 4.9,
        latitude: 10.8038,
        longitude: 106.7336,
        diet_type_id: veganDiet?.diet_type_id ?? null,
        isIngredientShop: true,
        status: 'APPROVED',
        details: {
          city: 'TP.HCM',
          hours: '07:30 - 21:00',
          price_range: '30.000đ - 250.000đ',
          separate_kitchen: true,
        },
        menu: [
          { recipe_id: curryRecipe.recipe_id, price: 50000 },
          { recipe_id: riceRecipe.recipe_id, price: 48000 },
        ],
      },
    ];

    for (const r of restaurantDefs) {
      await prisma.restaurant.create({
        data: {
          name: r.name,
          address: r.address,
          phone: r.phone,
          image_url: r.image_url,
          rating: r.rating,
          latitude: r.latitude,
          longitude: r.longitude,
          diet_type_id: r.diet_type_id,
          isIngredientShop: r.isIngredientShop,
          status: r.status,
          details: {
            create: r.details,
          },
          restaurant_recipes: {
            create: r.menu.map((m) => ({
              recipe_id: m.recipe_id,
              price: {
                create: {
                  price: m.price,
                },
              },
            })),
          },
        },
      });
    }
  }

  console.log('Seed completed successfully!');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
