import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

const g = globalThis as unknown as { prisma?: PrismaClient };
function connect() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set. See docs/DEPLOY.md.');
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max: Number(process.env.DATABASE_POOL || 5) }) });
}
/** Connects on first use, so builds don't need a database. */
export const db = new Proxy({} as PrismaClient, { get(_, k) { const c = (g.prisma ??= connect()), v = Reflect.get(c, k); return typeof v === 'function' ? v.bind(c) : v; } });
