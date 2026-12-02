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

  await prisma.user.upsert({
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
