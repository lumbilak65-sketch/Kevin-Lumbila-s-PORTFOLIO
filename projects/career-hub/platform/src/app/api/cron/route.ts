import { createHash, timingSafeEqual } from 'node:crypto';
import { tick } from '@/server/scheduler';
export const maxDuration = 60;
const same = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
/** Called every hour by GitHub Actions or any scheduler that can send the secret. */
async function run(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return Response.json({ error: 'Set CRON_SECRET to at least 16 characters.' }, { status: 503 });
  if (!same(req.headers.get('authorization') ?? '', `Bearer ${secret}`)) return Response.json({ error: 'Wrong secret.' }, { status: 401 });
  return Response.json(await tick());
}
export { run as GET, run as POST };
