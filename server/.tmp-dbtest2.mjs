import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
const base = process.env.DATABASE_URL;
for (const suffix of ['?sslmode=require', '?sslmode=verify-full']) {
  const url = base.includes('?') ? base : base + suffix;
  const p = new PrismaClient({ datasources: { db: { url } } });
  try {
    const r = await p.$queryRawUnsafe('SELECT 1 as ok');
    console.log('OK with', suffix, JSON.stringify(r));
    await p.$disconnect();
    break;
  } catch (e) {
    console.log('FAIL', suffix, String(e.message).replace(/\s+/g,' ').slice(0,300));
  } finally { try { await p.$disconnect(); } catch {} }
}
