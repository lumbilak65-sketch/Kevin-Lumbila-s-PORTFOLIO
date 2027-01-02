// Everything Career Hub can do, written once. The hosted app runs it against Postgres, the Pages edition against the browser.
import type { Answers, Application, AutoApply, Doc, Job, JobPage, JobQuery, MatchedJob, Notice, Prefs, Profile, Resume, Review, Run, RunEvent, SavedSearch, Settings, SourceHealth, Stage, Store } from './types.ts';
import { DEFAULT_PREFS, matchJob } from './match.ts';
import { DEFAULT_AUTO, buildPacket, pickForAutoApply } from './autoapply.ts';
import { queryJobs } from './query.ts';
import { analyzeResume, answersFrom } from './resume.ts';
import { buildInterview, buildLetter } from './letter.ts';
import { skillsIn } from './skills.ts';
import { nextRun, retryAt } from './schedule.ts';
import { salaryRows, payStanding, type SalaryRow } from './salary.ts';
import { overview, STAGES, type Overview } from './stats.ts';

export const DEFAULT_PROFILE: Profile = { answers: {}, questions: [], about: '' };
export const DEFAULTS: Settings = { prefs: DEFAULT_PREFS, profile: DEFAULT_PROFILE, auto: DEFAULT_AUTO };
export const DEFAULT_SEARCHES: { name: string; cadence: SavedSearch['cadence']; query: JobQuery }[] = [
  { name: 'IT support and help desk', cadence: 'hourly', query: { families: ['support'] } },
  { name: 'Cloud and junior developer', cadence: 'daily', query: { families: ['cloud', 'dev'] } },
  { name: 'Remote debt and disaster recovery', cadence: 'daily', query: { families: ['recovery', 'disaster'], where: 'remote' } },
  { name: 'Within 30 miles, any role', cadence: 'weekly', query: { where: 'near', miles: 30 } },
];
/** A problem the person can fix. The message is shown to them as written. */
export class UserError extends Error { status: number; constructor(message: string, status = 400) { super(message); this.status = status; } }

export interface Api {
  overview(): Promise<Overview & { setup: { resume: boolean; answers: boolean }; recent: MatchedJob[] }>;
  jobs(q: JobQuery): Promise<JobPage>; job(id: string): Promise<{ job: MatchedJob; application: Application | null; standing: ReturnType<typeof payStanding> }>;
  review(jobId: string): Promise<Review>;
  applications(): Promise<Application[]>; saveJob(jobId: string): Promise<Application>; updateApplication(id: string, p: { stage?: Stage; position?: number; notes?: string; nextStep?: string; due?: string | null }): Promise<Application>; removeApplication(id: string): Promise<void>;
  prepare(jobId: string): Promise<Application>; approve(id: string, p: { letter?: string }): Promise<Application>; markSent(id: string, p: { ok: boolean; note?: string }): Promise<Application>;
  resumes(): Promise<Resume[]>; addResume(name: string, text: string): Promise<Resume>; primaryResume(id: string): Promise<void>; removeResume(id: string): Promise<void>;
  documents(): Promise<Doc[]>; write(kind: Doc['kind'], jobId: string): Promise<Doc>; editDocument(id: string, body: string): Promise<Doc>; removeDocument(id: string): Promise<void>;
  settings(): Promise<Settings>; saveSettings(s: { prefs?: Prefs; profile?: Profile; auto?: AutoApply }): Promise<Settings>;
  searches(): Promise<SavedSearch[]>; saveSearch(s: { id?: string; name: string; cadence: SavedSearch['cadence']; query: JobQuery; enabled: boolean }): Promise<SavedSearch>; removeSearch(id: string): Promise<void>; runSearch(id: string): Promise<Run>; runs(): Promise<Run[]>;
  sources(): Promise<SourceHealth[]>; salary(): Promise<{ rows: SalaryRow[]; jobs: number; stated: number }>; autoApply(): Promise<{ prepared: number }>;
  notices(): Promise<Notice[]>; readNotices(): Promise<void>;
}

const stamp = () => new Date().toISOString(), uid = () => crypto.randomUUID();

export function createService(store: Store): Api & { runDue(now?: Date): Promise<Run[]>; execute(search: SavedSearch, trigger: Run['trigger'], retryOf?: Run): Promise<Run> } {
  const primary = async () => { const r = await store.list('resumes'); return r.find(x => x.primary) ?? r[0] ?? null; };
  const matched = async (): Promise<MatchedJob[]> => {
    const [jobs, { prefs }, resume, apps] = await Promise.all([store.jobs(), store.settings(), primary(), store.list('applications')]);
    const text = resume?.text ?? '', mine = skillsIn(text), stage = new Map(apps.map(a => [a.jobId, a.stage]));
    return jobs.map(j => ({ ...j, match: matchJob(j, prefs, text, mine), stage: stage.get(j.id) }));
  };
  const findJob = async (id: string): Promise<Job> => {
    const j = await store.job(id) ?? (await store.list('applications')).find(a => a.jobId === id)?.job;
    if (!j) throw new UserError('That posting is no longer available.', 404);
    return j;
  };
  const need = async <K extends 'applications' | 'documents' | 'searches' | 'resumes'>(kind: K, id: string) => { const r = await store.get(kind, id); if (!r) throw new UserError('That item no longer exists.', 404); return r; };
  const needResume = async () => { const r = await primary(); if (!r) throw new UserError('Add a résumé first, so there is something to work from.'); return r; };
  const notify = (n: Omit<Notice, 'id' | 'read' | 'at'>) => store.put('notices', { ...n, id: uid(), read: false, at: stamp() });
  const advance = (a: Application, stage: Stage): Application => a.stage === stage ? a : { ...a, stage, history: [...a.history, { stage, at: stamp() }], appliedAt: a.appliedAt ?? (['applied', 'interview', 'offer'].includes(stage) ? stamp() : null), updatedAt: stamp() };
  /** Uses Claude when it is set up, and the built-in engine when it isn't or when it fails. */
  const withAi = async <T>(ai: (() => Promise<T>) | null, builtIn: () => T): Promise<{ value: T; engine: 'claude' | 'built-in' }> => {
    if (ai) try { return { value: await ai(), engine: 'claude' }; } catch (e) { console.warn('Claude was not available, so the built-in engine was used.', (e as Error).message); }
    return { value: builtIn(), engine: 'built-in' };
  };
  const ensureApp = async (job: Job): Promise<Application> => {
    const had = (await store.list('applications')).find(a => a.jobId === job.id);
    if (had) return had;
    const [{ prefs }, r] = await Promise.all([store.settings(), primary()]);
    const a: Application = { id: uid(), jobId: job.id, job, stage: 'saved', position: -Date.now(), notes: '', nextStep: '', due: null, createdAt: stamp(), updatedAt: stamp(), appliedAt: null, score: matchJob(job, prefs, r?.text).score, history: [{ stage: 'saved', at: stamp() }] };
    await store.put('applications', a);
    return a;
  };
  const makePacket = async (job: Job, useRules: boolean): Promise<Application> => {
    const [resume, { profile, auto }] = await Promise.all([needResume(), store.settings()]);
    const app = await ensureApp(job), packet = buildPacket(job, resume.text, profile, useRules ? auto : { ...auto, submit: 'ask' });
    if (store.ai) {
      const [t, l] = await Promise.all([withAi(() => store.ai!.tailor(job, resume.text, packet.resume), () => packet.resume), withAi(() => store.ai!.letter(job, resume.text, profile), () => packet.letter)]);
      packet.resume = t.value; packet.letter = l.value;
    }
    const next = { ...(['saved'].includes(app.stage) ? advance(app, 'ready') : app), packet, updatedAt: stamp() };
    await store.put('applications', next);
    return next;
  };
  const autoApply = async () => {
    const { auto } = await store.settings();
    if (!auto.enabled || !(await primary())) return 0;
    const picks = pickForAutoApply(await matched(), await store.list('applications'), auto);
    for (const j of picks) { const { match: _m, stage: _s, ...job } = j; await makePacket(job, true); }
    if (picks.length) await notify({ kind: 'application', title: `${picks.length} ${picks.length === 1 ? 'application' : 'applications'} prepared`, body: picks.map(p => `${p.title} at ${p.company}`).join('\n'), href: '/apply' });
    return picks.length;
  };

  async function execute(search: SavedSearch, trigger: Run['trigger'], retryOf?: Run): Promise<Run> {
    const run: Run = retryOf ? { ...retryOf, status: 'running', attempt: retryOf.attempt + 1, nextRetryAt: null, finishedAt: null } : { id: uid(), searchId: search.id, name: search.name, trigger, status: 'running', attempt: 1, startedAt: stamp(), finishedAt: null, found: 0, fresh: 0, events: [], demo: search.demo };
    const log = (e: Omit<RunEvent, 'at'>) => { if (run.events.length < 300) run.events.push({ at: stamp(), ...e }); };
    if (retryOf) log({ level: 'info', message: `Attempt ${run.attempt}` });
    await store.put('runs', run);
    try {
      const { failed } = await store.discover(log);
      const page = queryJobs(await matched(), { ...search.query, view: 'matches', page: 1 });
      const all: MatchedJob[] = [...page.jobs]; for (let p = 2; p <= page.pages; p++) all.push(...queryJobs(await matched(), { ...search.query, view: 'matches', page: p }).jobs);
      const seen = new Set(search.seen), fresh = all.filter(j => !seen.has(j.id));
      run.found = all.length; run.fresh = fresh.length; run.status = failed.length ? 'partial' : 'ok';
      log({ level: 'info', message: `${all.length} postings match, ${fresh.length} new since the last run` });
      search = { ...search, seen: [...new Set([...all.map(j => j.id), ...search.seen])].slice(0, 1000), lastFound: all.length };
      if (fresh.length) {
        const top = [...fresh].sort((a, b) => b.match.score - a.match.score).slice(0, 5), body = top.map(j => `${j.title} at ${j.company}, ${j.match.score}% match`).join('\n');
        await notify({ kind: 'match', title: `${fresh.length} new ${fresh.length === 1 ? 'match' : 'matches'} for ${search.name}`, body, href: '/jobs?sort=newest', demo: search.demo });
        const { prefs } = await store.settings(), strong = top.filter(j => j.match.score >= prefs.alertScore);
        if (prefs.emailAlerts && strong.length && store.email) try { await store.email(`${strong.length} strong ${strong.length === 1 ? 'match' : 'matches'} for ${search.name}`, strong.map(j => `${j.title} at ${j.company} (${j.match.score}%)\n${j.url}`).join('\n\n')); } catch (e) { log({ level: 'warn', message: `The email alert was not sent. ${(e as Error).message}` }); }
        const n = await autoApply(); if (n) log({ level: 'info', message: `Auto-apply prepared ${n} ${n === 1 ? 'application' : 'applications'}` });
      }
    } catch (e) {
      const again = trigger === 'schedule' ? retryAt(run.attempt) : null;
      log({ level: 'error', message: (e as Error).message });
      run.status = again ? 'retrying' : 'failed'; run.nextRetryAt = again?.toISOString() ?? null;
      log(again ? { level: 'warn', message: `Will try again at ${again.toISOString().slice(11, 16)} UTC` } : { level: 'error', message: 'No attempts left' });
      if (!again) await notify({ kind: 'run', title: `${search.name} could not finish`, body: 'None of the job sources could be read. The next scheduled run will try again.', href: '/automation' });
    }
    run.finishedAt = stamp();
    await store.put('runs', run);
    const now = await store.get('searches', search.id);
    if (now) await store.put('searches', { ...now, seen: search.seen, lastFound: search.lastFound, lastRunAt: stamp(), nextRunAt: trigger === 'schedule' && !retryOf ? nextRun(now.cadence, new Date(now.nextRunAt)).toISOString() : now.nextRunAt });
    return run;
  }

  const api: Api = {
    async overview() {
      const [jobs, apps, r, s] = await Promise.all([matched(), store.list('applications'), primary(), store.settings()]), o = overview(jobs, apps);
      return { ...o, dueSoon: o.dueSoon.map(slim), setup: { resume: !!r, answers: !!(s.profile.answers.email && s.profile.answers.authorized) }, recent: queryJobs(jobs.filter(j => !j.stage), {}).jobs.slice(0, 5).map(noText) };
    },
    async jobs(q) { const p = queryJobs(await matched(), q); return { ...p, jobs: p.jobs.map(noText) }; },
    async job(id) {
      const [job, { prefs }, r, apps, all] = await Promise.all([findJob(id), store.settings(), primary(), store.list('applications'), store.jobs()]), application = apps.find(a => a.jobId === id) ?? null;
      return { job: { ...job, match: matchJob(job, prefs, r?.text), stage: application?.stage }, application, standing: payStanding(job, all) };
    },
    async review(id) { if (!store.ai) throw new UserError('Claude is not set up. Add an API key to the server to use it.'); const r = await needResume(); return store.ai.review(await findJob(id), r.text); },
    async applications() { return (await store.list('applications')).sort((a, b) => a.position - b.position).map(slim); },
    async saveJob(id) { return ensureApp(await findJob(id)); },
    async updateApplication(id, p) {
      let a = await need('applications', id);
      if (p.stage && !STAGES.some(s => s.id === p.stage)) throw new UserError('Unknown stage.');
      if (p.stage) a = advance(a, p.stage);
      a = { ...a, position: p.position ?? a.position, notes: p.notes ?? a.notes, nextStep: p.nextStep ?? a.nextStep, due: p.due === undefined ? a.due : p.due, updatedAt: stamp() };
      await store.put('applications', a); return a;
    },
    removeApplication: id => store.del('applications', id),
    async prepare(jobId) { return makePacket(await findJob(jobId), false); },
    async approve(id, p) {
      const a = await need('applications', id);
      if (!a.packet) throw new UserError('Prepare this application first.');
      if (a.packet.status === 'submitted') throw new UserError('This application was already sent.');
      const { profile } = await store.settings(), fresh = { ...a.packet, answers: profile.answers, questions: profile.questions, letter: p.letter ?? a.packet.letter };
      const lacks = (['first', 'last', 'email', 'phone', 'authorized', 'sponsor'] as (keyof Answers)[]).filter(k => !profile.answers[k]?.trim());
      if (lacks.length) throw new UserError('Fill in your application answers in Settings first. Employers ask for your name, email, phone, work authorization and sponsorship.');
      if (/\[[^\]\n]{3,}\]/.test(fresh.letter)) throw new UserError('The letter still has a placeholder in [brackets]. Replace it, then approve.');
      const next = { ...a, packet: { ...fresh, status: 'approved' as const, approvedAt: stamp(), note: undefined }, updatedAt: stamp() };
      await store.put('applications', next); return next;
    },
    async markSent(id, p) {
      const a = await need('applications', id);
      const base = p.ok ? advance(a, 'applied') : a;
      const next: Application = { ...base, packet: base.packet && { ...base.packet, status: p.ok ? 'submitted' : 'needs-you', submittedAt: p.ok ? stamp() : undefined, note: p.note }, updatedAt: stamp() };
      await store.put('applications', next);
      await notify(p.ok ? { kind: 'application', title: `Applied to ${a.job.company}`, body: a.job.title, href: '/pipeline' } : { kind: 'application', title: `${a.job.company} needs you`, body: p.note || 'The form has a question only you can answer.', href: '/apply' });
      return next;
    },
    resumes: () => store.list('resumes').then(r => r.sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
    async addResume(name, text) {
      const had = await store.list('resumes');
      if (had.length >= 10) throw new UserError('You have 10 résumés. Delete one to add another.');
      const r: Resume = { id: uid(), name: name.slice(0, 120), text: text.slice(0, 40000), primary: true, createdAt: stamp(), report: analyzeResume(text) };
      // The newest résumé is the one in use. Older ones stay, and can be switched back.
      for (const o of had) if (o.primary) await store.put('resumes', { ...o, primary: false });
      await store.put('resumes', r);
      const { profile } = await store.settings(), found = answersFrom(text);
      // Fills blanks only. Anything already typed stays as it is.
      await store.saveSettings({ profile: { ...profile, answers: { ...Object.fromEntries(Object.entries(found).filter(([, v]) => v)), ...Object.fromEntries(Object.entries(profile.answers).filter(([, v]) => v)) } } });
      return r;
    },
    async primaryResume(id) { await need('resumes', id); for (const r of await store.list('resumes')) if (r.primary !== (r.id === id)) await store.put('resumes', { ...r, primary: r.id === id }); },
    async removeResume(id) { const r = await need('resumes', id); await store.del('resumes', id); const left = (await store.list('resumes')).filter(x => x.id !== id); if (r.primary && left[0]) await store.put('resumes', { ...left[0], primary: true }); },
    documents: () => store.list('documents').then(d => d.sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
    async write(kind, jobId) {
      const [job, resume, { profile }] = await Promise.all([findJob(jobId), needResume(), store.settings()]);
      const base = { id: uid(), kind, jobId, title: `${job.title} at ${job.company}`, createdAt: stamp() };
      let doc: Doc;
      if (kind === 'letter') { const r = await withAi(store.ai ? () => store.ai!.letter(job, resume.text, profile) : null, () => buildLetter(job, resume.text, [profile.answers.first, profile.answers.last].filter(Boolean).join(' ') || resume.text.split('\n')[0])); doc = { ...base, body: r.value, engine: r.engine }; }
      else { const r = await withAi(store.ai ? () => store.ai!.interview(job, resume.text) : null, () => buildInterview(job, resume.text)); doc = { ...base, body: '', prep: r.value, engine: r.engine }; }
      await store.put('documents', doc); return doc;
    },
    async editDocument(id, body) { const d = { ...await need('documents', id), body: body.slice(0, 20000) }; await store.put('documents', d); return d; },
    removeDocument: id => store.del('documents', id),
    settings: () => store.settings(),
    async saveSettings(s) { await store.saveSettings(s); return store.settings(); },
    searches: () => store.list('searches').then(s => s.sort((a, b) => a.name.localeCompare(b.name)).map(x => ({ ...x, seen: [] }))),
    async saveSearch(s) {
      const had = s.id ? await need('searches', s.id) : null;
      if (!had && (await store.list('searches')).length >= 20) throw new UserError('You have 20 searches. Delete one to add another.');
      const at = had && had.cadence === s.cadence && had.enabled === s.enabled ? had.nextRunAt : stamp();
      const rec: SavedSearch = { id: had?.id ?? uid(), name: s.name.trim().slice(0, 80) || 'Untitled search', cadence: s.cadence, query: { ...s.query, page: undefined, view: undefined }, enabled: s.enabled, nextRunAt: at, lastRunAt: had?.lastRunAt ?? null, lastFound: had?.lastFound ?? null, seen: had?.seen ?? [] };
      await store.put('searches', rec); return { ...rec, seen: [] };
    },
    removeSearch: id => store.del('searches', id),
    async runSearch(id) { return execute(await need('searches', id), 'manual'); },
    runs: () => store.list('runs').then(r => r.sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 60)),
    sources: () => store.sources(),
    async salary() { const [jobs, { prefs }] = await Promise.all([store.jobs(), store.settings()]); return { rows: salaryRows(jobs, prefs.minYearly), jobs: jobs.length, stated: jobs.filter(j => j.pay).length }; },
    async autoApply() { const { auto } = await store.settings(); if (!auto.enabled) throw new UserError('Turn on auto-apply first.'); await needResume(); return { prepared: await autoApply() }; },
    notices: () => store.list('notices').then(n => n.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 80)),
    async readNotices() { for (const n of await store.list('notices')) if (!n.read) await store.put('notices', { ...n, read: true }); },
  };
  return { ...api, execute, async runDue(now = new Date()) {
    const out: Run[] = [], searches = await store.list('searches'), iso = now.toISOString();
    for (const r of await store.list('runs')) if (r.status === 'retrying' && r.nextRetryAt && r.nextRetryAt <= iso) { const s = searches.find(x => x.id === r.searchId); if (s) out.push(await execute(s, 'schedule', r)); }
    for (const s of searches) if (s.enabled && s.nextRunAt <= iso) out.push(await execute(s, 'schedule'));
    return out;
  } };
}
const noText = (j: MatchedJob): MatchedJob => ({ ...j, text: '', skills: undefined });
const slim = (a: Application): Application => ({ ...a, job: { ...a.job, text: '', skills: undefined } });
