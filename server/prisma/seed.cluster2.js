import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Idempotent standalone seed for Cluster 2 (posts, interactions, restaurants)
 * Safe to run on top of an existing database without wiping teammate data.
 */
async function ensureDietTypes() {
  const defs = [
    { name: 'Vegan (Thuần chay)', description: 'Không sử dụng thịt, cá, trứng, sữa và mật ong' },
    { name: 'Lacto-Vegetarian (Chay có sữa)', description: 'Ăn thực vật và các chế phẩm từ sữa' },
    { name: 'Ovo-Vegetarian (Chay có trứng)', description: 'Ăn thực vật và trứng' },
    { name: 'Lacto-Ovo Vegetarian', description: 'Ăn thực vật, trứng và sữa' },
  ];

  const map = new Map();
  for (const diet of defs) {
    const row = await prisma.dietType.upsert({
      where: { name: diet.name },
      update: {},
      create: diet,
    });
    map.set(diet.name, row);
  }
  return map;
}

async function ensureCategories() {
  const names = [
    'Món chính (Main Course)',
    'Món khai vị (Appetizer)',
    'Món canh & Súp (Soup)',
    'Salad & Gỏi chay',
    'Món tráng miệng (Dessert)',
    'Đồ uống lành mạnh (Healthy Drinks)',
  ];

  const map = new Map();
  for (const name of names) {
    const row = await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    map.set(name, row);
  }
  return map;
}

async function ensureDemoAuthors() {
  const defaultHash = await bcrypt.hash('Member@123', 10);
  const defs = [
    {
      email: 'chef.minh@group6.local',
      full_name: 'Đầu Bếp Minh An',
      role: 2,
      status: 'ACTIVE',
    },
    {
      email: 'linh.vegan@group6.local',
      full_name: 'Linh Thuần Chay',
      role: 2,
      status: 'ACTIVE',
    },
  ];

  const users = [];
  for (const user of defs) {
    const row = await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: {
        ...user,
        password_hash: defaultHash,
      },
    });
    users.push(row);
  }
  return users;
}

async function ensureRecipes(categories, dietTypes) {
  const vegan = dietTypes.get('Vegan (Thuần chay)');
  const lacto = dietTypes.get('Lacto-Vegetarian (Chay có sữa)');
  const mainCourse = categories.get('Món chính (Main Course)');
  const soup = categories.get('Món canh & Súp (Soup)');
  const salad = categories.get('Salad & Gỏi chay');

  const recipeDefs = [
    {
      recipe_name: 'Bún Riêu Chay Đậu Hũ Non',
      description: 'Nước dùng cà chua nấu cùng đậu hũ non, nấm rơm và chả chay thanh ngọt.',
      prep_time: 30,
      total_calories: 410,
      image_url: '/demo-images/bun-rieu.jpg',
      category_id: soup?.category_id ?? null,
      diet_type_id: vegan?.diet_type_id ?? null,
      instructions: 'Xào thơm cà chua với dầu điều, ninh nước dùng rau củ rồi thả riêu đậu hũ non.',
    },
    {
      recipe_name: 'Nấm Đùi Gà Kho Tiêu Xanh',
      description: 'Nấm đùi gà săn giòn kho tiêu xanh thơm nồng, ăn kèm cơm gạo lứt.',
      prep_time: 20,
      total_calories: 260,
      image_url: '/demo-images/mushroom-pepper.jpg',
      category_id: mainCourse?.category_id ?? null,
      diet_type_id: vegan?.diet_type_id ?? null,
      instructions: 'Áp chảo nấm đùi gà vàng cạnh rồi rim cùng nước tương, tiêu xanh đập dập.',
    },
    {
      recipe_name: 'Salad Bơ Hạt Chia Sốt Chanh Leo',
      description: 'Rau mầm hữu cơ trộn bơ sáp, hạt chia và sốt chanh leo thanh mát.',
      prep_time: 12,
      total_calories: 290,
      image_url: '/demo-images/avocado-salad.jpg',
      category_id: salad?.category_id ?? null,
      diet_type_id: vegan?.diet_type_id ?? null,
      instructions: 'Khuấy đều cốt chanh leo với dầu ô liu, mật hoa dừa rồi rưới lên salad bơ.',
    },
    {
      recipe_name: 'Canh Rong Biển Đậu Hũ Non',
      description: 'Món canh thanh giải nhiệt giàu khoáng chất, nấu nhanh trong 15 phút.',
      prep_time: 15,
      total_calories: 180,
      image_url: '/demo-images/seaweed-soup.jpg',
      category_id: soup?.category_id ?? null,
      diet_type_id: lacto?.diet_type_id ?? null,
      instructions: 'Ngâm nở rong biển Wakame, nấu sôi nhẹ với gừng lát và đậu hũ non.',
    },
  ];

  const recipes = new Map();
  for (const def of recipeDefs) {
    let existing = await prisma.recipe.findFirst({
      where: { recipe_name: def.recipe_name },
    });
    if (!existing) {
      existing = await prisma.recipe.create({ data: def });
    }
    recipes.set(def.recipe_name, existing);
  }
  return recipes;
}

async function seedCluster2Posts(authors, categories) {
  const [chef, linh] = authors;
  const mainCourse = categories.get('Món chính (Main Course)');
  const soup = categories.get('Món canh & Súp (Soup)');
  const salad = categories.get('Salad & Gỏi chay');

  const videoDefs = [
    {
      title: '[Cluster2] Bí Quyết Nấu Bún Riêu Chay Đậm Vị Không Cần Bột Ngọt',
      video_url: 'https://www.youtube.com/watch?v=bun-rieu-chay-demo',
      thumbnail_url: '/demo-images/bun-rieu.jpg',
      duration: 360,
      transcript: 'Sử dụng dứa chín, củ đậu và cà chua xào nhuyễn để tạo vị ngọt thanh tự nhiên.',
      categoryIds: [soup?.category_id].filter(Boolean),
    },
    {
      title: '[Cluster2] Nấm Đùi Gà Kho Tiêu Xanh Trong 15 Phút Cho Dân Văn Phòng',
      video_url: 'https://www.youtube.com/watch?v=nam-kho-tieu-demo',
      thumbnail_url: '/demo-images/mushroom-pepper.jpg',
      duration: 210,
      transcript: 'Khứa caro nhẹ lên thân nấm để gia vị kho thấm đều và giữ độ giòn sần sật.',
      categoryIds: [mainCourse?.category_id].filter(Boolean),
    },
  ];

  const createdVideos = [];
  for (const item of videoDefs) {
    let existing = await prisma.post.findFirst({
      where: {
        deleted_at: null,
        video: { is: { title: item.title } },
      },
      include: { video: true },
    });

    if (!existing) {
      existing = await prisma.post.create({
        data: {
          author_id: chef.user_id,
          post_type: 'VIDEO',
          status: 'PUBLISHED',
          video: {
            create: {
              title: item.title,
              video_url: item.video_url,
              thumbnail_url: item.thumbnail_url,
              duration: item.duration,
              transcript: item.transcript,
            },
          },
          ...(item.categoryIds.length > 0 && {
            post_categories: {
              create: item.categoryIds.map((category_id) => ({ category_id })),
            },
          }),
        },
        include: { video: true },
      });
    }
    createdVideos.push(existing);
  }

  const blogDefs = [
    {
      title: '[Cluster2] Thực Đơn Cơm Chay 7 Ngày Cân Bằng Đạm Thực Vật',
      content:
        'Kết hợp đậu nành, đậu gà, hạt diêm mạch cùng nấm và rau lá xanh giúp bữa cơm chay hàng ngày đạt đủ 65–75g protein tự nhiên mà vẫn nhẹ bụng.',
      attached_video_id: createdVideos[0]?.post_id ?? null,
      categoryIds: [mainCourse?.category_id, salad?.category_id].filter(Boolean),
      attachments: [
        {
          file_url: '/demo-images/avocado-salad.jpg',
          file_type: 'IMAGE',
          file_name: 'thuc-don-chay.jpg',
        },
      ],
    },
    {
      title: '[Cluster2] Mẹo Chọn Nguyên Liệu Sạch Tại Các Cửa Hàng Hữu Cơ',
      content:
        'Ưu tiên rau củ theo mùa, nấm tươi có mùi thơm nhẹ và đậu hũ thủ công ép trong ngày để giữ trọn hương vị khi chế biến món chay.',
      attached_video_id: createdVideos[1]?.post_id ?? null,
      categoryIds: [salad?.category_id].filter(Boolean),
      attachments: [
        {
          file_url: '/demo-images/seaweed-soup.jpg',
          file_type: 'IMAGE',
          file_name: 'nguyen-lieu-huu-co.jpg',
        },
      ],
    },
  ];

  for (const blog of blogDefs) {
    let post = await prisma.post.findFirst({
      where: {
        deleted_at: null,
        blog: { is: { title: blog.title } },
      },
    });

    if (!post) {
      post = await prisma.post.create({
        data: {
          author_id: linh.user_id,
          post_type: 'BLOG',
          status: 'PUBLISHED',
          blog: {
            create: {
              title: blog.title,
              content: blog.content,
              attached_video_id: blog.attached_video_id,
            },
          },
          ...(blog.categoryIds.length > 0 && {
            post_categories: {
              create: blog.categoryIds.map((category_id) => ({ category_id })),
            },
          }),
          attachments: {
            create: blog.attachments,
          },
          comments: {
            create: {
              user_id: chef.user_id,
              content: 'Bài chia sẻ rất chi tiết và dễ áp dụng cho người mới ăn chay!',
              status: 'ACTIVE',
            },
          },
          post_votes: {
            create: {
              user_id: chef.user_id,
              vote_type: 'UPVOTE',
            },
          },
        },
      });
    }
  }
}

async function seedCluster2Restaurants(authors, dietTypes, recipes) {
  const [chef, linh] = authors;
  const vegan = dietTypes.get('Vegan (Thuần chay)');
  const lacto = dietTypes.get('Lacto-Vegetarian (Chay có sữa)');

  const bunRieu = recipes.get('Bún Riêu Chay Đậu Hũ Non');
  const mushroom = recipes.get('Nấm Đùi Gà Kho Tiêu Xanh');
  const salad = recipes.get('Salad Bơ Hạt Chia Sốt Chanh Leo');
  const seaweed = recipes.get('Canh Rong Biển Đậu Hũ Non');

  const restaurantDefs = [
    {
      place_id: 'c2-seed-hcm-sen-hong',
      name: 'Quán Chay Sen Hồng Sài Gòn',
      address: '42 Võ Văn Tần, Quận 3, TP.HCM',
      phone: '0908881101',
      image_url: '/demo-images/restaurant-vegan.jpg',
      rating: 4.9,
      latitude: 10.7775,
      longitude: 106.6902,
      diet_type_id: vegan?.diet_type_id ?? null,
      isIngredientShop: false,
      details: {
        city: 'TP.HCM',
        hours: '07:00 - 21:30',
        price_range: '40.000đ - 95.000đ',
        separate_kitchen: true,
      },
      menu: [
        { recipe: bunRieu, price: 48000 },
        { recipe: mushroom, price: 62000 },
        { recipe: salad, price: 55000 },
      ],
    },
    {
      place_id: 'c2-seed-hn-tinh-tam',
      name: 'Bếp Chay Tịnh Tâm Hoàn Kiếm',
      address: '19 Hàng Bông, Hoàn Kiếm, Hà Nội',
      phone: '0908881102',
      image_url: '/demo-images/restaurant-vegan.jpg',
      rating: 4.7,
      latitude: 21.0298,
      longitude: 105.8492,
      diet_type_id: lacto?.diet_type_id ?? null,
      isIngredientShop: false,
      details: {
        city: 'Hà Nội',
        hours: '08:00 - 22:00',
        price_range: '45.000đ - 120.000đ',
        separate_kitchen: true,
      },
      menu: [
        { recipe: mushroom, price: 68000 },
        { recipe: seaweed, price: 42000 },
      ],
    },
    {
      place_id: 'c2-seed-dn-moc-mart',
      name: 'Cửa Hàng Thực Phẩm Chay Mộc An',
      address: '105 Nguyễn Văn Linh, Hải Châu, Đà Nẵng',
      phone: '0908881103',
      image_url: '/demo-images/avocado-salad.jpg',
      rating: 4.8,
      latitude: 16.0604,
      longitude: 108.2156,
      diet_type_id: vegan?.diet_type_id ?? null,
      isIngredientShop: true,
      details: {
        city: 'Đà Nẵng',
        hours: '06:30 - 20:30',
        price_range: '30.000đ - 180.000đ',
        separate_kitchen: true,
      },
      menu: [
        { recipe: salad, price: 49000 },
        { recipe: seaweed, price: 36000 },
      ],
    },
  ];

  for (const item of restaurantDefs) {
    let restaurant = await prisma.restaurant.findUnique({
      where: { place_id: item.place_id },
    });

    if (!restaurant) {
      restaurant = await prisma.restaurant.create({
        data: {
          place_id: item.place_id,
          name: item.name,
          address: item.address,
          phone: item.phone,
          image_url: item.image_url,
          rating: item.rating,
          latitude: item.latitude,
          longitude: item.longitude,
          diet_type_id: item.diet_type_id,
          isIngredientShop: item.isIngredientShop,
          status: 'APPROVED',
          details: {
            create: item.details,
          },
          reviews: {
            create: [
              {
                user_id: chef.user_id,
                stars: 5,
                content: 'Đồ ăn chay nấu vừa miệng, nguyên liệu tươi và lên món nhanh.',
              },
              {
                user_id: linh.user_id,
                stars: 5,
                content: 'Không gian sạch sẽ, bếp chay riêng hoàn toàn rất yên tâm.',
              },
            ],
          },
        },
      });
    }

    for (const dish of item.menu) {
      if (!dish.recipe) continue;
      await prisma.restaurantRecipe.upsert({
        where: {
          restaurant_id_recipe_id: {
            restaurant_id: restaurant.restaurant_id,
            recipe_id: dish.recipe.recipe_id,
          },
        },
        update: {},
        create: {
          restaurant_id: restaurant.restaurant_id,
          recipe_id: dish.recipe.recipe_id,
          price: {
            create: {
              price: dish.price,
            },
          },
        },
      });
    }
  }
}

async function main() {
  console.log('Running idempotent Cluster 2 seed...');
  const dietTypes = await ensureDietTypes();
  const categories = await ensureCategories();
  const authors = await ensureDemoAuthors();
  const recipes = await ensureRecipes(categories, dietTypes);

  await seedCluster2Posts(authors, categories);
  await seedCluster2Restaurants(authors, dietTypes, recipes);

  console.log('Cluster 2 seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Cluster 2 seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
