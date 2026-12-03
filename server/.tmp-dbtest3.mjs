import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
const url = process.env.DATABASE_URL + (process.env.DATABASE_URL.includes('?') ? '&' : '?') + 'sslmode=disable';
const p = new PrismaClient({ datasources: { db: { url } } });
try { console.log('OK-disable', JSON.stringify(await p.$queryRawUnsafe('SELECT 1 as ok'))); }
catch (e) { console.log('FAIL-disable', String(e.message).replace(/\s+/g,' ').slice(0,300)); }
finally { await p.$disconnect(); }
