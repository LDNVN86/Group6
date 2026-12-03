import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const url =
  process.env.DATABASE_URL + (process.env.DATABASE_URL.includes('?') ? '&' : '?') + 'sslmode=disable';
const p = new PrismaClient({ datasources: { db: { url } } });
try {
  const t = await p.$queryRawUnsafe(
    "select table_name from information_schema.tables where table_schema='public' order by 1",
  );
  console.log('TABLES(' + t.length + '):', t.map((x) => x.table_name).join(','));
  for (const name of ['user', 'post', 'blog', 'video', 'category', 'dietType']) {
    try {
      console.log(name, '=', await p[name].count());
    } catch (e) {
      console.log(name, 'ERR', String(e.message).replace(/\s+/g, ' ').slice(0, 120));
    }
  }
} catch (e) {
  console.log('ERR', String(e.message).replace(/\s+/g, ' ').slice(0, 500));
} finally {
  await p.$disconnect();
}
