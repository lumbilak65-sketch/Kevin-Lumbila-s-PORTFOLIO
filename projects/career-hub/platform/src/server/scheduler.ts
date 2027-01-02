import { db } from './db.ts';
import { userStore } from './store.ts';
import { createService } from '../core/service.ts';
import type { Store } from '../core/types.ts';

/** Runs every search that is due. Safe to call from several places at once: each search is claimed by one caller. */
export async function tick(opts: { limit?: number; budgetMs?: number; fetch?: typeof fetch; store?: (u: { id: string; email: string }) => Store } = {}) {
  const stop = Date.now() + (opts.budgetMs ?? 50_000), makeStore = opts.store ?? (u => userStore(u, { fetch: opts.fetch })), result = { ran: 0, retried: 0, failed: 0 };
  // A run cut off by a restart would stay "running" forever, so it is closed and tried again.
  await db.$executeRaw`UPDATE "search_run" SET status = 'retrying', "nextRetryAt" = now() at time zone 'utc' WHERE status = 'running' AND trigger = 'schedule' AND attempt < 3 AND "startedAt" < (now() at time zone 'utc') - interval '30 minutes'`;
  await db.$executeRaw`UPDATE "search_run" SET status = 'failed', "finishedAt" = now() at time zone 'utc' WHERE status = 'running' AND "startedAt" < (now() at time zone 'utc') - interval '30 minutes'`;

  const retries = await db.$queryRaw<{ id: string; userId: string; email: string }[]>`
    UPDATE "search_run" r SET "nextRetryAt" = NULL FROM "user" u WHERE u.id = r."userId" AND u.banned IS NOT TRUE AND r.id IN (SELECT id FROM "search_run" WHERE status = 'retrying' AND "nextRetryAt" <= now() at time zone 'utc' ORDER BY "nextRetryAt" LIMIT 10 FOR UPDATE SKIP LOCKED) RETURNING r.id, r."userId", u.email`;
  for (const r of retries) {
    const store = makeStore({ id: r.userId, email: r.email }), run = await store.get('runs', r.id), search = run?.searchId ? await store.get('searches', run.searchId) : null;
    if (!run) continue;
    if (!search) { await store.put('runs', { ...run, status: 'failed', nextRetryAt: null }); continue; }
    const done = await createService(store).execute(search, 'schedule', run); result.retried++; if (done.status === 'failed') result.failed++;
  }
  for (let n = 0; n < (opts.limit ?? 50) && Date.now() < stop; n++) {
    const [s] = await db.$queryRaw<{ id: string; userId: string; email: string }[]>`
      UPDATE "saved_search" s SET "lockedUntil" = (now() at time zone 'utc') + interval '10 minutes' FROM "user" u WHERE u.id = s."userId" AND s.id = (
        SELECT x.id FROM "saved_search" x JOIN "user" o ON o.id = x."userId" WHERE x.enabled AND o.banned IS NOT TRUE AND x."nextRunAt" <= now() at time zone 'utc' AND (x."lockedUntil" IS NULL OR x."lockedUntil" < now() at time zone 'utc') ORDER BY x."nextRunAt" LIMIT 1 FOR UPDATE OF x SKIP LOCKED) RETURNING s.id, s."userId", u.email`;
    if (!s) break;
    try { const store = makeStore({ id: s.userId, email: s.email }), search = await store.get('searches', s.id); if (search) { const r = await createService(store).execute(search, 'schedule'); result.ran++; if (r.status === 'failed') result.failed++; } }
    finally { await db.savedSearch.updateMany({ where: { id: s.id }, data: { lockedUntil: null } }); }
  }
  return result;
}
