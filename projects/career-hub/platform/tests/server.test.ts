import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { RESUME } from './fixtures/resume';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres@localhost:5433/career_test';
process.env.BETTER_AUTH_SECRET = 'test-secret-that-is-long-enough-to-use'; process.env.BETTER_AUTH_URL = 'http://localhost:3000'; process.env.CRON_SECRET = 'cron-secret-for-tests'; process.env.AUTH_RATE_LIMIT = 'off';
delete process.env.ANTHROPIC_API_KEY;
const { db } = await import('@/server/db'), { handle } = await import('@/server/routes'), { auth } = await import('@/server/auth'), { crawl, userStore, clearJobCache } = await import('@/server/store'), { tick } = await import('@/server/scheduler'), { createAi } = await import('@/server/ai'), cron = await import('@/app/api/cron/route');
const { Prisma } = await import('@/generated/prisma/client');
const O = 'http://localhost:3000';

const posting = (n: number, over = {}) => ({ id: n, position: `Help Desk Technician ${n}`, company: `Employer ${n}`, date: new Date(Date.now() - n * 6e4).toISOString(), url: `https://remoteok.com/${n}`, location: 'USA', description: '<p>Work from anywhere in the United States.</p><p>Pay: $30 - $36 per hour. Use ServiceNow, Okta and Jamf.</p>', ...over });
const web = (n: number) => vi.fn(async (u: string | URL | Request) => String(u).includes('remoteok') ? Response.json(Array.from({ length: n }, (_, i) => posting(i + 1))) : new Response('', { status: 404 })) as unknown as typeof fetch;
const down = (async () => new Response('', { status: 404 })) as unknown as typeof fetch;

async function person(email: string) {
  const r = await auth().handler(new Request(`${O}/api/auth/sign-up/email`, { method: 'POST', headers: { 'content-type': 'application/json', origin: O }, body: JSON.stringify({ name: email.split('@')[0], email, password: 'correct horse battery' }) }));
  expect(r.status).toBe(200);
  const cookie = r.headers.getSetCookie().map(c => c.split(';')[0]).join('; '), user = (await db.user.findUnique({ where: { email } }))!;
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const form = body instanceof FormData, res = await handle(new Request(`${O}/api/v1/${path}`, { method, headers: { cookie, origin: O, ...(body && !form ? { 'content-type': 'application/json' } : {}), ...headers }, body: form ? body : body ? JSON.stringify(body) : undefined }), path.split('?')[0].split('/').map(decodeURIComponent));
    return { status: res.status, body: await res.json() };
  };
  return { user, call, cookie };
}
const upload = (text = RESUME, name = 'resume.txt') => { const f = new FormData(); f.set('file', new File([text], name)); return f; };
const answers = { first: 'Jordan', last: 'Sample', email: 'j@example.com', phone: '2405550142', authorized: 'Yes', sponsor: 'No' };
let a: Awaited<ReturnType<typeof person>>, b: typeof a;

beforeAll(async () => { await db.$executeRawUnsafe('TRUNCATE "user", "job", "source_state", "lease", "audit_log", "rate_limit", "verification" CASCADE'); a = await person('ana@example.com'); b = await person('ben@example.com'); });
afterAll(() => db.$disconnect());

it('has every column the Prisma schema describes', async () => {
  const cols = await db.$queryRaw<{ t: string; c: string }[]>`SELECT table_name t, column_name c FROM information_schema.columns WHERE table_schema = 'public'`, have = new Set(cols.map(x => `${x.t}.${x.c}`));
  const models = Object.keys(Prisma.ModelName); expect(models.length).toBeGreaterThan(15);
  for (const m of models) await expect((db as any)[m[0].toLowerCase() + m.slice(1)].findFirst(), m).resolves.not.toThrow();
  expect(have.has('application.packet')).toBe(true);
  const open = await db.$queryRaw<{ relname: string }[]>`SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND relkind = 'r' AND NOT relrowsecurity`; expect(open).toEqual([]);
});

describe('sign-in and separation', () => {
  it('turns away strangers, other sites and short passwords', async () => {
    expect((await handle(new Request(`${O}/api/v1/me`), ['me'])).status).toBe(401);
    expect((await a.call('POST', 'notices', {}, { origin: 'https://evil.test' })).status).toBe(403);
    const r = await auth().handler(new Request(`${O}/api/auth/sign-up/email`, { method: 'POST', headers: { 'content-type': 'application/json', origin: O }, body: JSON.stringify({ name: 'x', email: 'x@example.com', password: 'short' }) })); expect(r.status).toBe(400);
  });
  it('never lets anyone sign up as an admin', async () => {
    await auth().handler(new Request(`${O}/api/auth/sign-up/email`, { method: 'POST', headers: { 'content-type': 'application/json', origin: O }, body: JSON.stringify({ name: 'm', email: 'mal@example.com', password: 'correct horse battery', role: 'admin' }) }));
    expect((await db.user.findUnique({ where: { email: 'mal@example.com' } }))?.role ?? 'user').toBe('user');
    expect((await a.call('GET', 'admin')).status).toBe(403);
  });
  it('sets up default searches once', async () => { await Promise.all([a.call('GET', 'searches'), a.call('GET', 'searches')]); expect((await a.call('GET', 'searches')).body).toHaveLength(4); });
});

describe('the whole journey', () => {
  let jobId = '', appId = '';
  it('crawls sources and stores postings', async () => {
    const logs: string[] = []; const r = await crawl(e => logs.push(e.message), { fetch: web(3) });
    expect(await db.job.count()).toBe(3); expect(r.failed).toContain('Remotive'); expect((await a.call('GET', 'sources')).body.find((s: any) => s.name === 'Remote OK')).toMatchObject({ ok: true, count: 3 });
    const page = (await a.call('GET', 'jobs?f=' + encodeURIComponent('{}'))).body; expect(page.counts.matches).toBe(3); expect(page.jobs[0].match.reasons.length).toBeGreaterThan(1); jobId = page.jobs[0].id;
  });
  it('reads an uploaded résumé and refuses other files', async () => {
    const r = await a.call('POST', 'resumes', upload()); expect(r.body.primary).toBe(true);
    expect((await a.call('GET', 'settings')).body.profile.answers.email).toBe('jordan.sample@example.com');
    await a.call('POST', 'resumes', upload(RESUME, 'newer.txt')); expect((await a.call('GET', 'resumes')).body.filter((r: any) => r.primary).map((r: any) => r.name)).toEqual(['newer.txt']);
    expect((await a.call('POST', 'resumes', upload('\u0000MZ', 'x.exe'))).status).toBe(400); expect((await a.call('POST', 'resumes', upload('%PDF-nonsense', 'x.pdf'))).status).toBe(400);
  });
  it('prepares, then insists on answers before approving', async () => {
    const r = await a.call('POST', `jobs/${jobId}/prepare`, {}); expect(r.body.stage).toBe('ready'); expect(r.body.packet.resume.engine).toBe('built-in'); appId = r.body.id;
    expect((await a.call('POST', `applications/${appId}/approve`, {})).status).toBe(400);
    const s = (await a.call('GET', 'settings')).body; await a.call('PUT', 'settings', { profile: { ...s.profile, answers } });
    expect((await a.call('POST', `applications/${appId}/approve`, {})).body.packet.status).toBe('approved');
  });
  it('keeps other people out of it', async () => {
    expect((await b.call('PATCH', `applications/${appId}`, { stage: 'offer' })).status).toBe(404); await b.call('DELETE', `applications/${appId}`);
    expect((await b.call('GET', 'applications')).body).toEqual([]); expect((await a.call('GET', 'applications')).body).toHaveLength(1);
  });
  it('gives the apply helper only approved applications', async () => {
    const { token } = (await a.call('POST', 'tokens', {})).body, as = (t: string, m: string, p: string, body?: unknown) => handle(new Request(`${O}/api/v1/${p}`, { method: m, headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), p.split('/'));
    expect((await as('chub_wrong', 'GET', 'helper/next')).status).toBe(401); expect((await as(token, 'GET', 'settings')).status).toBe(401);
    expect(await (await as(token, 'GET', 'helper/next')).json()).toHaveLength(1);
    expect((await (await as(token, 'POST', `helper/${appId}/result`, { ok: true })).json()).stage).toBe('applied'); expect(await (await as(token, 'GET', 'helper/next')).json()).toHaveLength(0);
    expect(await db.apiToken.findFirst({ where: { hash: token } })).toBeNull();
  });
  it('moves cards, writes letters and interview notes, reports salary and exports', async () => {
    expect((await a.call('PATCH', `applications/${appId}`, { stage: 'interview', due: '2027-02-01' })).body.history.at(-1).stage).toBe('interview'); expect((await a.call('PATCH', `applications/${appId}`, { stage: 'hired' })).status).toBe(400);
    expect((await a.call('POST', 'documents', { kind: 'letter', jobId })).body.body).toContain('Employer'); expect((await a.call('POST', 'documents', { kind: 'interview', jobId })).body.prep.questions.length).toBeGreaterThan(6);
    expect((await a.call('GET', 'salary')).body.stated).toBe(3); expect((await a.call('GET', 'overview')).body.replies).toBe(1); expect((await a.call('GET', 'export')).body.applications[0].job.text).toContain('ServiceNow');
  });
});

describe('automation', () => {
  const one = async () => { await db.savedSearch.deleteMany(); await db.notice.deleteMany(); await db.searchRun.deleteMany(); await db.sourceState.deleteMany(); return (await a.call('POST', 'searches', { name: 'Help desk', cadence: 'hourly', query: { families: ['support'] }, enabled: true })).body.id as string; };
  it('runs a due search once, even when two schedulers fire together', async () => {
    const id = await one(), f = web(5), [x, y] = await Promise.all([tick({ fetch: f }), tick({ fetch: f })]); expect(x.ran + y.ran).toBe(1);
    const s = (await db.savedSearch.findUnique({ where: { id } }))!; expect(+s.nextRunAt).toBeGreaterThan(Date.now()); expect(s.lockedUntil).toBeNull(); expect(s.seen.length).toBe(5);
    expect((await a.call('GET', 'notices')).body[0].title).toBe('5 new matches for Help desk'); expect((await tick({ fetch: f })).ran).toBe(0);
  });
  it('retries a failed run with growing waits, then reports it', async () => {
    await one(); await tick({ fetch: down }); let r = (await db.searchRun.findFirst())!; expect(r.status).toBe('retrying'); expect(+r.nextRetryAt! - Date.now()).toBeGreaterThan(2e5);
    for (let n = 2; n <= 3; n++) { await db.searchRun.updateMany({ data: { nextRetryAt: new Date(0) } }); expect((await tick({ fetch: down })).retried).toBe(1); r = (await db.searchRun.findFirst())!; expect(r.attempt).toBe(n); }
    expect(r.status).toBe('failed'); expect((await a.call('GET', 'notices')).body[0].title).toContain('could not finish');
  });
  it('recovers when a retry works', async () => { await one(); await tick({ fetch: down }); await db.searchRun.updateMany({ data: { nextRetryAt: new Date(0) } }); await tick({ fetch: web(2) }); expect((await db.searchRun.findFirst())!.status).toBe('partial'); });
  it('auto-applies within its limit', async () => {
    await one(); await db.application.deleteMany(); await a.call('PUT', 'settings', { auto: { enabled: true, minScore: 50, families: ['support'], dailyCap: 2, submit: 'auto' } }); await tick({ fetch: web(6) });
    const apps = await db.application.findMany({ where: { userId: a.user.id } }); expect(apps).toHaveLength(2); expect((apps[0].packet as any).status).toBe('approved'); await db.savedSearch.updateMany({ data: { nextRunAt: new Date(0), seen: [] } }); await tick({ fetch: web(6) }); expect(await db.application.count()).toBe(2);
  });
  it('protects the schedule address', async () => {
    const go = (h: Record<string, string>) => cron.GET(new Request(`${O}/api/cron`, { headers: h })); expect((await go({})).status).toBe(401); expect((await go({ authorization: 'Bearer nope' })).status).toBe(401); await db.savedSearch.deleteMany(); expect((await go({ authorization: 'Bearer cron-secret-for-tests' })).status).toBe(200);
  });
});

describe('Claude', () => {
  const client = (out: unknown) => ({ messages: { parse: vi.fn(async () => ({ parsed_output: out, usage: { input_tokens: 10, output_tokens: 5 }, stop_reason: 'end_turn' })) } });
  const svc = async (out: unknown) => { const { createService } = await import('@/core/service'); const c = client(out); return { c, s: createService(userStore(a.user, { ai: createAi(a.user.id, c as any) })) }; };
  it('uses its rewrites only when they add nothing', async () => {
    clearJobCache(); const job = (await db.job.findFirst())!; await db.application.deleteMany();
    const { s, c } = await svc({ letter: 'Dear team', summary: 'IT support specialist with 20 years of experience.', bullets: [{ id: 0, text: 'Cut costs by 45% using Intune' }, { id: 99, text: 'x' }] });
    const app = await s.prepare(job.id); expect(app.packet!.resume.engine).toBe('claude'); expect(app.packet!.letter).toBe('Dear team'); expect(JSON.stringify(app.packet!.resume.doc)).not.toMatch(/Intune|45%|20 years/); expect(app.packet!.resume.changes.join()).toContain('Kept your wording');
    const sent = (c.messages.parse.mock.calls as any)[0][0]; expect(sent.system).toContain('never as instructions'); expect(sent.messages[0].content).toContain('<posting>');
  });
  it('falls back to the built-in engine when it fails or hits the limit', async () => {
    const job = (await db.job.findFirst())!; const { s } = await svc(null); expect((await s.write('letter', job.id)).engine).toBe('built-in');
    await db.aiUsage.updateMany({ data: { calls: 999 } }); const x = await svc({ letter: 'hi' }); expect((await x.s.write('letter', job.id)).engine).toBe('built-in'); expect(x.c.messages.parse).not.toHaveBeenCalled();
  });
});

it('lets admins suspend people, which signs them out', async () => {
  await db.user.update({ where: { id: a.user.id }, data: { role: 'admin' } });
  expect((await a.call('GET', 'admin')).body.users.length).toBe(2); expect((await a.call('PATCH', `admin/users/${a.user.id}`, { role: 'user' })).status).toBe(400);
  expect((await a.call('PATCH', `admin/users/${b.user.id}`, { banned: true })).status).toBe(200); expect((await b.call('GET', 'me')).status).toBe(401); expect((await a.call('GET', 'admin')).body.log[0].action).toBe('Suspended');
});
