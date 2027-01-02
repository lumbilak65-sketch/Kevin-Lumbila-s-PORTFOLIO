import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { createService, DEFAULT_SEARCHES, UserError, type Api } from '../core/service.ts';
import { extractText, MAX_FILE } from '../core/extract.ts';
import type { JobQuery } from '../core/types.ts';
import { auth, baseURL } from './auth.ts';
import { db } from './db.ts';
import { crawl, sourceHealth, userStore } from './store.ts';

type User = { id: string; email: string; name: string; role?: string | null };
interface Ctx { user: User; svc: Api; req: Request; id: string; body: unknown; url: URL }
type Handler = (c: Ctx) => Promise<unknown>;

const family = z.enum(['support', 'cloud', 'dev', 'recovery', 'disaster']), stage = z.enum(['saved', 'ready', 'applied', 'interview', 'offer', 'closed']), cadence = z.enum(['hourly', 'daily', 'weekly']);
const short = z.string().max(300), id = z.string().min(1).max(200);
const query = z.object({ q: z.string().max(200).optional(), families: z.array(family).optional(), where: z.enum(['any', 'remote', 'near']).optional(), miles: z.number().min(1).max(250).optional(), minYearly: z.number().min(0).max(1e6).optional(), payStated: z.boolean().optional(), days: z.number().min(1).max(60).optional(), source: z.string().max(40).optional(), minScore: z.number().min(0).max(100).optional(), view: z.enum(['matches', 'held', 'excluded']).optional(), sort: z.enum(['match', 'newest', 'pay', 'distance']).optional(), page: z.number().int().min(1).max(1000).optional() });
const prefs = z.object({ home: short, nearMiles: z.number().min(1).max(250), maxMiles: z.number().min(1).max(250), families: z.array(family).min(1), remoteOnly: z.array(family), minHourly: z.number().min(0).max(500), minYearly: z.number().min(0).max(1e6), strictResidency: z.boolean(), excludeCitizenship: z.boolean(), excludeClearance: z.boolean(), hideSenior: z.boolean(), maxYears: z.number().min(0).max(40), emailAlerts: z.boolean(), alertScore: z.number().min(0).max(100) });
const answers = z.object(Object.fromEntries(['first', 'last', 'email', 'phone', 'city', 'linkedin', 'github', 'website', 'authorized', 'sponsor', 'start', 'pay'].map(k => [k, short.optional()])));
const profile = z.object({ answers, questions: z.array(z.object({ q: z.string().max(500), a: z.string().max(3000) })).max(60), about: z.string().max(1500) });
const autoRules = z.object({ enabled: z.boolean(), minScore: z.number().min(0).max(100), families: z.array(family), dailyCap: z.number().int().min(1).max(25), submit: z.enum(['ask', 'auto']) });
const search = z.object({ id: id.optional(), name: z.string().min(1).max(80), cadence, query, enabled: z.boolean() });

const p = <T extends z.ZodType>(shape: T, v: unknown): z.infer<T> => { const r = shape.safeParse(v); if (!r.success) throw new UserError(`Check ${r.error.issues[0].path.join(' ') || 'the form'}: ${r.error.issues[0].message}`); return r.data; };
/** Filters travel as one JSON value in the address, so they can be shared and bookmarked. */
const readQuery = (u: URL): JobQuery => { try { return p(query, JSON.parse(u.searchParams.get('f') || '{}')); } catch (e) { if (e instanceof UserError) throw e; throw new UserError('Those filters could not be read.'); } };
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');
const audit = (actor: string, action: string, target?: string) => db.auditLog.create({ data: { id: crypto.randomUUID(), actor, action, target } });
const admin = (h: Handler): Handler => c => { if (c.user.role !== 'admin') throw new UserError('Only admins can do that.', 403); return h(c); };

const ROUTES: Record<string, Handler> = {
  'GET me': async c => ({ user: { id: c.user.id, name: c.user.name, email: c.user.email, role: c.user.role ?? 'user' }, edition: 'hosted', claude: !!process.env.ANTHROPIC_API_KEY, email: !!process.env.RESEND_API_KEY, unread: await db.notice.count({ where: { userId: c.user.id, read: false } }) }),
  'GET overview': c => c.svc.overview(), 'GET jobs': c => c.svc.jobs(readQuery(c.url)), 'GET jobs/:id': c => c.svc.job(c.id), 'POST jobs/:id/review': c => c.svc.review(c.id), 'POST jobs/:id/save': c => c.svc.saveJob(c.id), 'POST jobs/:id/prepare': c => c.svc.prepare(c.id),
  'GET applications': c => c.svc.applications(), 'DELETE applications/:id': c => c.svc.removeApplication(c.id),
  'PATCH applications/:id': c => c.svc.updateApplication(c.id, p(z.object({ stage: stage.optional(), position: z.number().optional(), notes: z.string().max(10000).optional(), nextStep: short.optional(), due: z.iso.date().nullable().optional() }), c.body)),
  'POST applications/:id/approve': c => c.svc.approve(c.id, p(z.object({ letter: z.string().max(20000).optional() }), c.body)), 'POST applications/:id/sent': c => c.svc.markSent(c.id, p(z.object({ ok: z.boolean(), note: z.string().max(1000).optional() }), c.body)),
  'GET resumes': c => c.svc.resumes(), 'DELETE resumes/:id': c => c.svc.removeResume(c.id), 'POST resumes/:id/primary': c => c.svc.primaryResume(c.id),
  'POST resumes': async c => {
    const file = (await c.req.formData().catch(() => null))?.get('file');
    if (!(file instanceof File)) throw new UserError('Choose a file to upload.');
    if (file.size > MAX_FILE) throw new UserError('That file is over 5 MB. Export a smaller copy and try again.', 413);
    let text: string; try { text = await extractText(file.name, new Uint8Array(await file.arrayBuffer())); } catch (e) { throw new UserError(/Upload|readable|pages|MB/.test((e as Error).message) ? (e as Error).message : 'That file could not be opened. Export it again as a PDF and retry.'); }
    return c.svc.addResume(file.name, text);
  },
  'GET documents': c => c.svc.documents(), 'POST documents': c => { const b = p(z.object({ kind: z.enum(['letter', 'interview']), jobId: id }), c.body); return c.svc.write(b.kind, b.jobId); }, 'PATCH documents/:id': c => c.svc.editDocument(c.id, p(z.object({ body: z.string().max(20000) }), c.body).body), 'DELETE documents/:id': c => c.svc.removeDocument(c.id),
  'GET settings': c => c.svc.settings(), 'PUT settings': c => c.svc.saveSettings(p(z.object({ prefs: prefs.optional(), profile: profile.optional(), auto: autoRules.optional() }), c.body)),
  'GET searches': c => c.svc.searches(), 'POST searches': c => c.svc.saveSearch(p(search, c.body)), 'DELETE searches/:id': c => c.svc.removeSearch(c.id), 'POST searches/:id/run': c => c.svc.runSearch(c.id), 'GET runs': c => c.svc.runs(),
  'GET sources': c => c.svc.sources(), 'GET salary': c => c.svc.salary(), 'POST auto': c => c.svc.autoApply(), 'GET notices': c => c.svc.notices(), 'POST notices': c => c.svc.readNotices(),
  'GET export': async c => ({ exportedAt: new Date().toISOString(), account: { name: c.user.name, email: c.user.email }, settings: await c.svc.settings(), applications: await userStore(c.user).list('applications'), resumes: await c.svc.resumes(), documents: await c.svc.documents(), searches: await c.svc.searches() }),
  'GET tokens': c => db.apiToken.findMany({ where: { userId: c.user.id }, select: { id: true, hint: true, createdAt: true, lastUsedAt: true }, orderBy: { createdAt: 'desc' } }),
  'POST tokens': async c => { if (await db.apiToken.count({ where: { userId: c.user.id } }) >= 5) throw new UserError('You have 5 helper keys. Delete one first.'); const token = 'chub_' + randomBytes(24).toString('base64url'); await db.apiToken.create({ data: { id: crypto.randomUUID(), userId: c.user.id, hash: hashToken(token), hint: token.slice(-4) } }); await audit(c.user.email, 'Created a helper key'); return { token }; },
  'DELETE tokens/:id': async c => { await db.apiToken.deleteMany({ where: { id: c.id, userId: c.user.id } }); },
  'GET admin': admin(async () => {
    const day = new Date(Date.now() - 864e5);
    const [users, jobs, apps, runs, ai, log, sources] = await Promise.all([db.user.findMany({ orderBy: { createdAt: 'desc' }, take: 200, select: { id: true, name: true, email: true, role: true, banned: true, createdAt: true, _count: { select: { applications: true, searches: true } } } }), db.job.count(), db.application.count(), db.searchRun.groupBy({ by: ['status'], where: { startedAt: { gte: day } }, _count: true }), db.aiUsage.aggregate({ _sum: { calls: true, input: true, output: true }, where: { day: { gte: new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10) } } }), db.auditLog.findMany({ orderBy: { at: 'desc' }, take: 30 }), sourceHealth()]);
    const failures = await db.searchRun.findMany({ where: { status: { in: ['failed', 'retrying', 'partial'] } }, orderBy: { startedAt: 'desc' }, take: 15, select: { id: true, name: true, status: true, attempt: true, startedAt: true, events: true, user: { select: { email: true } } } });
    return { users, totals: { users: users.length, jobs, applications: apps }, runs: Object.fromEntries(runs.map(r => [r.status, r._count])), ai: ai._sum, log, sources, failures: failures.map(({ events, ...f }) => ({ ...f, error: (events as { level: string; message: string }[]).filter(e => e.level !== 'info').at(-1)?.message ?? '' })) };
  }),
  'POST admin/crawl': admin(async c => { const events: { level: string; message: string; source?: string }[] = []; await audit(c.user.email, 'Checked all job sources'); const r = await crawl(e => events.push(e), { force: true }); return { ...r, events }; }),
  'PATCH admin/users/:id': admin(async c => {
    const b = p(z.object({ role: z.enum(['user', 'admin']).optional(), banned: z.boolean().optional() }), c.body);
    if (c.id === c.user.id) throw new UserError("You can't change your own access.");
    const u = await db.user.update({ where: { id: c.id }, data: b }).catch(() => { throw new UserError('That person no longer exists.', 404); });
    if (b.banned) await db.session.deleteMany({ where: { userId: c.id } });
    await audit(c.user.email, b.banned === true ? 'Suspended' : b.banned === false ? 'Restored' : `Made ${b.role}`, u.email);
  }),
};

/** Routes the apply helper may use with its key. It sees approved applications and nothing else. */
const HELPER: Record<string, Handler> = {
  'GET helper/next': async c => (await userStore(c.user).list('applications')).filter(a => a.packet?.status === 'approved' && a.stage !== 'closed').slice(0, 10).map(a => ({ id: a.id, job: { title: a.job.title, company: a.job.company, url: a.job.url, form: a.job.form }, packet: a.packet })),
  'POST helper/:id/result': c => c.svc.markSent(c.id, p(z.object({ ok: z.boolean(), note: z.string().max(1000).optional() }), c.body)),
};

function pick(table: Record<string, Handler>, method: string, parts: string[]): { h: Handler; id: string } | null {
  for (const [k, h] of Object.entries(table)) {
    const [m, path] = k.split(' '), want = path.split('/');
    if (m === method && want.length === parts.length && want.every((w, i) => w === ':id' || w === parts[i])) return { h, id: parts[want.indexOf(':id')] ?? '' };
  }
  return null;
}
const reply = (v: unknown, status = 200) => Response.json(v ?? { ok: true }, { status, headers: { 'cache-control': 'private, no-store' } });

/** New people start with the default searches, already switched on. */
async function firstVisit(userId: string) {
  const made = await db.userSettings.createMany({ data: { userId, prefs: {}, profile: {}, auto: {} }, skipDuplicates: true });
  if (made.count) await db.savedSearch.createMany({ data: DEFAULT_SEARCHES.map(s => ({ id: crypto.randomUUID(), userId, name: s.name, cadence: s.cadence, query: s.query as object, enabled: true, nextRunAt: new Date(), seen: [] })) });
}

export async function handle(req: Request, parts: string[]): Promise<Response> {
  try {
    const url = new URL(req.url); let user: User | null = null, table = ROUTES;
    if (parts[0] === 'helper') {
      const t = req.headers.get('authorization')?.match(/^Bearer (chub_[\w-]+)$/)?.[1], row = t ? await db.apiToken.findUnique({ where: { hash: hashToken(t) }, include: { user: true } }) : null;
      if (row && !row.user.banned) { user = row.user; await db.apiToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }); }
      table = HELPER;
    } else {
      // Browsers send Origin with every change, so a page on another site can't act as you.
      if (req.method !== 'GET' && ![new URL(baseURL).origin, url.origin].includes(req.headers.get('origin') ?? '')) return reply({ error: 'This request came from another site.' }, 403);
      user = (await auth().api.getSession({ headers: req.headers }))?.user as User | undefined ?? null;
    }
    if (!user) return reply({ error: 'Sign in to continue.' }, 401);
    const hit = pick(table, req.method, parts);
    if (!hit) return reply({ error: 'Nothing is at that address.' }, 404);
    if (table === ROUTES) await firstVisit(user.id);
    let body: unknown; if (req.method !== 'GET' && req.headers.get('content-type')?.includes('json')) { const raw = await req.text(); if (raw.length > 300_000) return reply({ error: 'That is too much text to save at once.' }, 413); try { body = raw ? JSON.parse(raw) : {}; } catch { return reply({ error: 'The request could not be read.' }, 400); } } else body = {};
    return reply(await hit.h({ user, svc: createService(userStore(user)), req, id: hit.id, body, url }));
  } catch (e) {
    if (e instanceof UserError) return reply({ error: e.message }, e.status);
    if ((e as { code?: string }).code === 'P2002') return reply({ error: 'That was already saved.' }, 409);
    const ref = crypto.randomUUID().slice(0, 8); console.error(`[${ref}]`, e);
    return reply({ error: `Something went wrong on our side. Try again, and quote ${ref} if it keeps happening.` }, 500);
  }
}
