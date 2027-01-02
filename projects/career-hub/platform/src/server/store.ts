import { Prisma } from '../generated/prisma/client.ts';
import type { Ai, Application, Doc, Job, Notice, Records, Resume, Run, SavedSearch, Settings, SourceHealth, Store } from '../core/types.ts';
import { discover, SOURCES } from '../core/sources.ts';
import { DEFAULTS } from '../core/service.ts';
import { db } from './db.ts';
import { SOURCE_CONFIG } from './config.ts';
import { createAi } from './ai.ts';
import { canEmail, sendEmail } from './mail.ts';

const json = (v: unknown) => v == null ? Prisma.DbNull : v as Prisma.InputJsonValue;
const iso = (d: Date | null) => d?.toISOString() ?? null, date = (s: string | null | undefined) => s ? new Date(s) : null;

type Row = any;
/** How each kind of record maps to its table. Every query below also filters by user. */
const MAP: { [K in keyof Records]: { table: string; read: (r: Row) => Records[K]; write: (v: Records[K]) => Row; take?: { orderBy: Row; take: number } } } = {
  applications: { table: 'application', read: r => ({ ...r, demo: r.job.demo, packet: r.packet ?? undefined, appliedAt: iso(r.appliedAt), createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt) }) as Application, write: v => ({ jobId: v.jobId, job: json(v.job), stage: v.stage, position: v.position, notes: v.notes, nextStep: v.nextStep, due: v.due, score: v.score, history: json(v.history), packet: json(v.packet), appliedAt: date(v.appliedAt), createdAt: date(v.createdAt), updatedAt: date(v.updatedAt) }) },
  resumes: { table: 'resume', read: r => ({ ...r, createdAt: iso(r.createdAt) }) as Resume, write: v => ({ name: v.name, text: v.text, primary: v.primary, report: json(v.report), createdAt: date(v.createdAt) }) },
  documents: { table: 'document', read: r => ({ ...r, prep: r.prep ?? undefined, createdAt: iso(r.createdAt) }) as Doc, write: v => ({ kind: v.kind, jobId: v.jobId, title: v.title, body: v.body, prep: json(v.prep), engine: v.engine, createdAt: date(v.createdAt) }) },
  searches: { table: 'savedSearch', read: ({ lockedUntil: _, ...r }) => ({ ...r, nextRunAt: iso(r.nextRunAt), lastRunAt: iso(r.lastRunAt) }) as SavedSearch, write: v => ({ name: v.name, cadence: v.cadence, query: json(v.query), enabled: v.enabled, nextRunAt: date(v.nextRunAt), lastRunAt: date(v.lastRunAt), lastFound: v.lastFound, seen: v.seen }) },
  runs: { table: 'searchRun', take: { orderBy: { startedAt: 'desc' }, take: 60 }, read: r => ({ ...r, startedAt: iso(r.startedAt), finishedAt: iso(r.finishedAt), nextRetryAt: iso(r.nextRetryAt) }) as Run, write: v => ({ searchId: v.searchId, name: v.name, trigger: v.trigger, status: v.status, attempt: v.attempt, startedAt: date(v.startedAt), finishedAt: date(v.finishedAt), found: v.found, fresh: v.fresh, events: json(v.events), nextRetryAt: date(v.nextRetryAt) }) },
  notices: { table: 'notice', take: { orderBy: { at: 'desc' }, take: 80 }, read: r => ({ ...r, at: iso(r.at), href: r.href ?? undefined }) as Notice, write: v => ({ kind: v.kind, title: v.title, body: v.body, href: v.href ?? null, read: v.read, at: date(v.at) }) },
};

const toJob = (r: Row): Job => ({ ...(r.data as object), id: r.id, title: r.title, company: r.company, family: r.family, places: r.places, remote: r.remote, posted: r.posted.toISOString(), url: r.url, source: r.source, text: r.text }) as Job;
const LIVE_HOURS = 48, CACHE_MS = 60_000;
let cache: { at: number; jobs: Job[] } | null = null;
export const clearJobCache = () => { cache = null; };

/** Postings seen in the last two days. Shared by everyone, so they are kept in memory for a minute. */
export async function liveJobs(): Promise<Job[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.jobs;
  const rows = await db.job.findMany({ where: { lastSeen: { gte: new Date(Date.now() - LIVE_HOURS * 36e5) } }, orderBy: { posted: 'desc' }, take: 4000 });
  cache = { at: Date.now(), jobs: rows.map(toJob) };
  return cache.jobs;
}

export async function sourceHealth(): Promise<SourceHealth[]> {
  const rows = new Map((await db.sourceState.findMany()).map(r => [r.name, r]));
  return Object.entries(SOURCES).map(([name, s]) => {
    const r = rows.get(name), needsKey = !!s.keys && !s.keys.every(k => process.env[k]);
    return { name, ok: !!r?.ok, checked: iso(r?.checked ?? null), count: r?.count ?? 0, note: needsKey ? `Needs ${s.keys!.join(' and ')}` : r?.note ?? undefined, needsKey: needsKey || undefined };
  });
}

/** One crawl at a time for the whole app. Others wait for it or use what it already saved. */
export async function crawl(log: Parameters<Store['discover']>[0], opts: { force?: boolean; fetch?: typeof fetch } = {}): Promise<{ failed: string[] }> {
  const claim = () => db.$queryRaw<{ name: string }[]>`INSERT INTO "lease" (name, until) VALUES ('crawl', (now() at time zone 'utc') + interval '5 minutes') ON CONFLICT (name) DO UPDATE SET until = EXCLUDED.until WHERE "lease".until < (now() at time zone 'utc') RETURNING name`;
  if (!(await claim()).length) { log({ level: 'info', message: 'Another check is running, so its saved results were used' }); return { failed: [] }; }
  try {
    const before = await sourceHealth(), known = await liveJobs();
    const r = await discover({ cfg: opts.force ? { ...SOURCE_CONFIG, minHoursBetween: {} } : SOURCE_CONFIG, env: process.env, previous: { jobs: known, sources: before }, budgetMs: Number(process.env.CRAWL_BUDGET_MS || 45_000), fetch: opts.fetch, log: (level, message, source) => log({ level, message, source }) });
    const fresh = new Set(r.sources.filter(s => s.ok).map(s => s.name));
    const rows = r.jobs.filter(j => fresh.has(j.source)).map(({ id, title, company, family, places, remote, posted, url, source, text, ...data }) => ({ id, title, company, family, places, remote, posted, url, source, text, data }));
    for (let i = 0; i < rows.length; i += 200) await db.$executeRaw`
      INSERT INTO "job" (id, title, company, family, places, remote, posted, url, source, text, data, "lastSeen")
      SELECT id, title, company, family, ARRAY(SELECT jsonb_array_elements_text(places)), remote, posted::timestamptz at time zone 'utc', url, source, text, data, now() at time zone 'utc'
      FROM jsonb_to_recordset(${JSON.stringify(rows.slice(i, i + 200))}::jsonb) AS t(id text, title text, company text, family text, places jsonb, remote boolean, posted text, url text, source text, text text, data jsonb)
      ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, company = EXCLUDED.company, family = EXCLUDED.family, places = EXCLUDED.places, remote = EXCLUDED.remote, url = EXCLUDED.url, text = EXCLUDED.text, data = EXCLUDED.data, "lastSeen" = EXCLUDED."lastSeen"`;
    for (const s of r.sources) if (!s.needsKey) { const v = { ok: s.ok, checked: date(s.checked), count: s.count, note: s.note ?? null }; await db.sourceState.upsert({ where: { name: s.name }, create: { name: s.name, ...v }, update: v }); }
    await db.job.deleteMany({ where: { lastSeen: { lt: new Date(Date.now() - 60 * 864e5) } } });
    clearJobCache();
    if (!r.ok) throw new Error('None of the job sources could be read');
    return { failed: r.failed };
  } finally { await db.$executeRaw`UPDATE "lease" SET until = (now() at time zone 'utc') - interval '1 second' WHERE name = 'crawl'`; }
}

export function userStore(user: { id: string; email: string }, opts: { ai?: Ai | null; fetch?: typeof fetch } = {}): Store {
  const userId = user.id, table = (k: keyof Records): any => (db as any)[MAP[k].table];
  const settings = async (): Promise<Settings> => {
    const r = await db.userSettings.findUnique({ where: { userId } }) as Row;
    return { prefs: { ...DEFAULTS.prefs, ...r?.prefs }, profile: { ...DEFAULTS.profile, ...r?.profile }, auto: { ...DEFAULTS.auto, ...r?.auto } };
  };
  return {
    edition: 'hosted', ai: (opts.ai === undefined ? createAi(userId) : opts.ai) ?? undefined, settings, jobs: liveJobs, sources: sourceHealth,
    async job(id) { const r = await db.job.findUnique({ where: { id } }); return r && toJob(r); },
    discover: log => crawl(log, { fetch: opts.fetch }),
    async saveSettings(s) { const n = { ...await settings(), ...Object.fromEntries(Object.entries(s).filter(([, v]) => v)) } as Settings, v = { prefs: json(n.prefs) as any, profile: json(n.profile) as any, auto: json(n.auto) as any }; await db.userSettings.upsert({ where: { userId }, create: { userId, ...v }, update: v }); },
    async list(k) { return (await table(k).findMany({ where: { userId }, omit: { userId: true }, ...MAP[k].take })).map(MAP[k].read); },
    async get(k, id) { const r = await table(k).findFirst({ where: { id, userId }, omit: { userId: true } }); return r ? MAP[k].read(r) as any : null; },
    async put(k, rec) { const data = MAP[k].write(rec as never); if (!(await table(k).updateMany({ where: { id: rec.id, userId }, data })).count) await table(k).create({ data: { id: rec.id, userId, ...data } }); },
    async del(k, id) { await table(k).deleteMany({ where: { id, userId } }); },
    email: canEmail() ? (subject, body) => sendEmail(user.email, subject, body) : undefined,
  };
}
