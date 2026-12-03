import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const p = new PrismaClient();
try {
  const r = await p.$queryRawUnsafe('SELECT 1 as ok');
  console.log('DB OK', JSON.stringify(r));
  const t = await p.$queryRawUnsafe(
    "select table_name from information_schema.tables where table_schema='public' order by 1",
  );
  console.log('TABLES:', t.map((x) => x.table_name).join(','));
  const u = await p.user.count();
  console.log('USERS:', u);
} catch (e) {
  console.log('DB FAIL:', String(e.message).replace(/\s+/g, ' ').slice(0, 800));
} finally {
  await p.$disconnect();
}
