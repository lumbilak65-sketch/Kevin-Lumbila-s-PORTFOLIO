// Connectors for public job APIs. Shared by the hosted app, the hourly GitHub job and the tests.
import type { Job, Pay, SourceHealth } from './types.ts';
import { familyOf } from './families.ts';
import { iso, isFresh, merge, payFromText, payRange, placeOf, requirements, residency, toText } from './posting.ts';
import { skillsIn } from './skills.ts';
import { HttpError, withRetry } from './schedule.ts';

export interface SourceConfig { maxAgeDays: number; greenhouse: string[]; lever: string[]; ashby: string[]; himalayas: string[]; jobicy: string[]; adzuna?: string[]; minHoursBetween: Record<string, number> }
export type Env = Record<string, string | undefined>;
export type Log = (level: 'info' | 'warn' | 'error', message: string, source?: string) => void;
interface Ctx { cfg: SourceConfig; env: Env; log: Log; now: number; fetch: typeof fetch; deadline: number }
type Got = { jobs: Job[]; note?: string };
interface Raw { id: string; title: unknown; company: unknown; places: string[]; remote?: boolean; posted: string | number | null; url?: string; html: unknown; pay?: Pay | null; source: string; form?: string }

async function get(c: Ctx, url: string, headers: Record<string, string> = {}): Promise<any> {
  const host = new URL(url).host;
  return withRetry(async () => {
    const left = c.deadline - Date.now();
    if (left < 500) throw new HttpError(408, 'Out of time before ' + host);
    const r = await c.fetch(url, { headers: { accept: 'application/json', 'user-agent': 'CareerHub/1 (+https://github.com/lumbilak65-sketch/Kevin-Lumbila-s-PORTFOLIO)', ...headers }, signal: AbortSignal.timeout(Math.min(20000, left)) });
    if (!r.ok) throw new HttpError(r.status, host);
    return r.json();
  }, { onRetry: (e, n) => c.log('warn', `${e.message}. Trying again (${n + 1} of 3)`, host) });
}
const wanted = (c: Ctx, title: string, posted: string | null) => isFresh(posted, c.now, c.cfg.maxAgeDays) && familyOf(title);

function shape(c: Ctx, r: Raw): Job | null {
  const title = toText(r.title, 200).replace(/\s+/g, ' '), posted = iso(r.posted), family = wanted(c, title, posted);
  if (!family || !posted || !/^https:\/\//.test(r.url || '')) return null;
  const where = placeOf(r.places, r.remote);
  if (!where.us) return null;
  const text = toText(r.html);
  return { id: r.id, title, company: toText(r.company, 120), family, places: where.places.slice(0, 8), remote: where.remote, posted, url: r.url!, source: r.source, form: r.form, pay: r.pay || payFromText(text) || undefined, ...requirements(title, text), residency: where.remote ? residency(where.places, text) : undefined, skills: skillsIn(`${title}\n${text}`), text };
}
const keep = (a: (Job | null)[]) => a.filter((j): j is Job => !!j);
const titleCase = (s: string) => s.replace(/[-.]\w+$/, m => /com$/.test(m) ? '' : m).replace(/(^|[-\s])\w/g, ch => ch.toUpperCase());

async function greenhouse(c: Ctx, board: string) {
  const { jobs } = await get(c, `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs`);
  const out: (Job | null)[] = [];
  // updated_at changes on every edit, so only the first published date counts as the posting date.
  for (const j of jobs.filter((j: any) => wanted(c, j.title, iso(j.first_published)) && placeOf([j.location?.name || '']).us)) {
    const d = await get(c, `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${j.id}?pay_transparency=true`);
    const p = d.pay_input_ranges?.find((r: any) => r.currency_type === 'USD');
    out.push(shape(c, { id: `gh-${board}-${j.id}`, title: j.title, company: d.company_name || titleCase(board), places: (j.location?.name || '').split(/\s*[;|]\s*/), posted: j.first_published, url: j.absolute_url, html: d.content, pay: p && payRange(p.min_cents / 100, p.max_cents / 100), source: 'Greenhouse', form: 'greenhouse' }));
  }
  return keep(out);
}
async function lever(c: Ctx, site: string) {
  const jobs = await get(c, `https://api.lever.co/v0/postings/${encodeURIComponent(site)}?mode=json`);
  return keep(jobs.map((j: any) => shape(c, { id: `lv-${j.id}`, title: j.text, company: titleCase(site), places: j.categories?.allLocations || [j.categories?.location || ''], remote: j.workplaceType === 'remote', posted: j.createdAt, url: j.hostedUrl, html: [j.description, ...(j.lists || []).map((l: any) => `<h3>${l.text}</h3><ul>${l.content}</ul>`), j.additional].join(''), pay: j.salaryRange?.currency === 'USD' ? payRange(j.salaryRange.min, j.salaryRange.max, j.salaryRange.interval) : null, source: 'Lever', form: 'lever' })));
}
async function ashby(c: Ctx, board: string) {
  const { jobs } = await get(c, `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}?includeCompensation=true`);
  return keep(jobs.filter((j: any) => j.isListed !== false).map((j: any) => {
    const p = (j.compensation?.summaryComponents || []).find((x: any) => /salary/i.test(x.compensationType) && x.currencyCode === 'USD');
    const country = j.address?.postalAddress?.addressCountry;
    const places = [j.location, ...(j.secondaryLocations || []).map((l: any) => l.location)].filter(Boolean).map((l: string) => country && l === j.location && !/remote|,|United|US/i.test(l) ? `${l}, ${country}` : l);
    return shape(c, { id: `as-${j.id}`, title: j.title, company: titleCase(board), places, remote: !!j.isRemote, posted: j.publishedAt, url: j.jobUrl, html: j.descriptionHtml, pay: p && payRange(p.minValue, p.maxValue, p.interval), source: 'Ashby', form: 'ashby' });
  }));
}
/** Reads every employer board, a few at a time. The group fails only when none of its boards answer. */
async function boards(c: Ctx, name: string, all: string[], read: (c: Ctx, b: string) => Promise<Job[]>): Promise<Got> {
  const jobs: Job[] = [], queue = [...all]; let failed = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let b; (b = queue.shift());) {
      try { const got = await read(c, b); jobs.push(...got); if (got.length) c.log('info', `${b}: ${got.length} kept`, name); }
      catch (e) { failed++; c.log('warn', `${b} skipped. ${(e as Error).message}`, name); }
    }
  }));
  if (all.length && failed === all.length) throw new Error('None of the employer boards answered');
  return { jobs, note: `${all.length - failed} of ${all.length} employer boards answered` };
}
async function himalayas(c: Ctx): Promise<Got> {
  const out: (Job | null)[] = [];
  for (const q of c.cfg.himalayas) {
    const r = await get(c, `https://himalayas.app/jobs/api/search?q=${encodeURIComponent(q)}&country=US&sort=recent`);
    for (const j of r.jobs || []) out.push(shape(c, { id: `hi-${(j.guid || j.applicationLink).split('/').slice(-3).join('-')}`, title: j.title, company: j.companyName, places: (j.locationRestrictions || []).map((l: any) => typeof l === 'string' ? l : l.name), remote: true, posted: j.pubDate, url: j.applicationLink || j.guid, html: j.description, pay: j.currency === 'USD' ? payRange(j.minSalary, j.maxSalary, j.salaryPeriod) : null, source: 'Himalayas' }));
  }
  return { jobs: keep(out) };
}
async function jobicy(c: Ctx): Promise<Got> {
  const out: (Job | null)[] = []; let answered = 0;
  for (const industry of c.cfg.jobicy) {
    try {
      const r = await get(c, `https://jobicy.com/api/v2/remote-jobs?count=50&geo=usa&industry=${industry}`); answered++;
      for (const j of r.jobs || []) out.push(shape(c, { id: `jo-${j.id}`, title: j.jobTitle, company: j.companyName, places: String(j.jobGeo || '').split(/,\s*/), remote: true, posted: j.pubDate, url: j.url, html: j.jobDescription, pay: j.salaryCurrency === 'USD' ? payRange(j.annualSalaryMin ?? j.salaryMin, j.annualSalaryMax ?? j.salaryMax, j.salaryPeriod) : null, source: 'Jobicy' }));
    } catch (e) { c.log('warn', `${industry} skipped. ${(e as Error).message}`, 'Jobicy'); }
  }
  if (!answered) throw new Error('None of the categories answered');
  return { jobs: keep(out) };
}
async function remotive(c: Ctx): Promise<Got> {
  const r = await get(c, 'https://remotive.com/api/remote-jobs');
  return { jobs: keep(r.jobs.map((j: any) => shape(c, { id: `re-${j.id}`, title: j.title, company: j.company_name, places: String(j.candidate_required_location || '').split(/,\s*/), remote: true, posted: j.publication_date, url: j.url, html: j.description, pay: payFromText(j.salary), source: 'Remotive' }))) };
}
async function remoteok(c: Ctx): Promise<Got> {
  const r = await get(c, 'https://remoteok.com/api');
  return { jobs: keep(r.filter((j: any) => j.position).map((j: any) => shape(c, { id: `ok-${j.id}`, title: j.position, company: j.company, places: [j.location || ''], remote: true, posted: j.date, url: j.url, html: j.description, pay: payRange(j.salary_min, j.salary_max), source: 'Remote OK' }))) };
}
async function usajobs(c: Ctx): Promise<Got> {
  const r = await get(c, 'https://data.usajobs.gov/api/search?JobCategoryCode=2210&LocationName=Washington%2C%20District%20of%20Columbia&Radius=50&DatePosted=7&ResultsPerPage=250&WhoMayApply=public', { 'authorization-key': c.env.USAJOBS_KEY!, 'user-agent': c.env.USAJOBS_EMAIL! });
  return { jobs: keep(r.SearchResult.SearchResultItems.map(({ MatchedObjectDescriptor: d }: any) => {
    const p = d.PositionRemuneration?.[0];
    return shape(c, { id: `us-${d.PositionID}`, title: d.PositionTitle, company: d.OrganizationName, places: d.PositionLocation.map((l: any) => l.LocationName.replace('District of Columbia', 'DC')), posted: d.PublicationStartDate, url: d.PositionURI?.replace(':443', ''), html: [d.UserArea?.Details?.JobSummary, d.QualificationSummary, d.UserArea?.Details?.Requirements].filter(Boolean).map(t => `<p>${t}</p>`).join(''), pay: p && payRange(p.MinimumRange, p.MaximumRange, /hour|PH/i.test(p.Description || p.RateIntervalCode || '') ? 'hour' : 'year'), source: 'USAJOBS' });
  })) };
}
async function adzuna(c: Ctx): Promise<Got> {
  const out: (Job | null)[] = [];
  for (const what of c.cfg.adzuna ?? []) {
    const r = await get(c, `https://api.adzuna.com/v1/api/jobs/us/search/1?app_id=${encodeURIComponent(c.env.ADZUNA_APP_ID!)}&app_key=${encodeURIComponent(c.env.ADZUNA_APP_KEY!)}&results_per_page=50&what=${encodeURIComponent(what)}&where=${encodeURIComponent('Silver Spring, MD')}&distance=80&max_days_old=7&content-type=application/json`);
    // Adzuna estimates pay when the employer leaves it out. Estimates are not shown as stated pay.
    for (const j of r.results || []) { const a: string[] = j.location?.area || []; out.push(shape(c, { id: `az-${j.id}`, title: j.title, company: j.company?.display_name || 'Employer not named', places: a.length > 2 ? [`${a[a.length - 1]}, ${a[1]}`] : [j.location?.display_name || ''], posted: j.created, url: j.redirect_url, html: j.description, pay: String(j.salary_is_predicted) === '1' ? null : payRange(j.salary_min, j.salary_max), source: 'Adzuna' })); }
  }
  return { jobs: keep(out) };
}

export const SOURCES: Record<string, { read: (c: Ctx) => Promise<Got>; keys?: string[]; about: string }> = {
  Greenhouse: { read: c => boards(c, 'Greenhouse', c.cfg.greenhouse, greenhouse), about: 'Employer career pages' },
  Lever: { read: c => boards(c, 'Lever', c.cfg.lever, lever), about: 'Employer career pages' },
  Ashby: { read: c => boards(c, 'Ashby', c.cfg.ashby, ashby), about: 'Employer career pages' },
  Himalayas: { read: himalayas, about: 'Remote job board' }, Jobicy: { read: jobicy, about: 'Remote job board' }, Remotive: { read: remotive, about: 'Remote job board' }, 'Remote OK': { read: remoteok, about: 'Remote job board' },
  USAJOBS: { read: usajobs, keys: ['USAJOBS_KEY', 'USAJOBS_EMAIL'], about: 'Federal jobs near Washington, DC' },
  Adzuna: { read: adzuna, keys: ['ADZUNA_APP_ID', 'ADZUNA_APP_KEY'], about: 'Local job board search' },
};

export interface Previous { jobs: Job[]; sources: SourceHealth[] }
/** Checks every source at once. A source that is down keeps its last known jobs until they age out. */
export async function discover(opts: { cfg: SourceConfig; env?: Env; previous?: Previous | null; log?: Log; now?: number; fetch?: typeof fetch; budgetMs?: number; only?: string[] }) {
  const now = opts.now ?? Date.now(), c: Ctx = { cfg: opts.cfg, env: opts.env ?? {}, log: opts.log ?? (() => {}), now, fetch: opts.fetch ?? fetch, deadline: Date.now() + (opts.budgetMs ?? 600e3) };
  const results = await Promise.all(Object.entries(SOURCES).filter(([n]) => !opts.only || opts.only.includes(n)).map(async ([name, s]) => {
    const before = opts.previous?.sources.find(x => x.name === name), kept = (opts.previous?.jobs || []).filter(j => j.source === name);
    if (s.keys && !s.keys.every(k => c.env[k])) return { health: { name, ok: false, checked: null, count: 0, needsKey: true, note: `Needs ${s.keys.join(' and ')}` } as SourceHealth, jobs: [] as Job[] };
    const wait = (c.cfg.minHoursBetween[name] || 0) * 36e5 - 6e5;
    if (before?.ok && before.checked && now - Date.parse(before.checked) < wait) { c.log('info', 'Checked recently, so the last result was reused', name); return { health: before, jobs: kept }; }
    try {
      const { jobs, note } = await s.read(c);
      c.log('info', `${jobs.length} matching postings`, name);
      return { health: { name, ok: true, checked: new Date(now).toISOString(), note, count: 0 } as SourceHealth, jobs };
    } catch (e) {
      c.log('error', `Failed. ${(e as Error).message}`, name);
      return { health: { name, ok: false, checked: before?.checked ?? null, note: (e as Error).message, count: 0 } as SourceHealth, jobs: kept };
    }
  }));
  const jobs = merge(results.flatMap(r => r.jobs).filter(j => isFresh(j.posted, now, c.cfg.maxAgeDays)));
  const tried = results.filter(r => !r.health.needsKey);
  return { jobs, sources: results.map(r => ({ ...r.health, count: jobs.filter(j => j.source === r.health.name).length })), ok: tried.some(r => r.health.ok), failed: tried.filter(r => !r.health.ok).map(r => r.health.name) };
}
