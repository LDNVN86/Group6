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
