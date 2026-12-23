// Builds jobs.json from public job APIs. Runs hourly in GitHub Actions (see .github/workflows/career-feed.yml).
// Usage: node discover.mjs <output file> [previous jobs.json]
import { readFile, writeFile } from 'node:fs/promises';
import { toText, payRange, payFromText, placeOf, areaOf, requirements, iso, isFresh, merge } from './lib.mjs';

const cfg = JSON.parse(await readFile(new URL('./sources.json', import.meta.url)));
const [, , outFile = 'jobs.json', prevFile] = process.argv;
const now = Date.now();
const prev = prevFile ? await readFile(prevFile, 'utf8').then(JSON.parse).catch(() => null) : null;
const banned = new RegExp(cfg.excludeTitles, 'i');

async function get(url, headers = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'CareerStudio/2 (+https://github.com/lumbilak65-sketch/Kevin-Lumbila-s-PORTFOLIO)', ...headers }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { final: r.status < 500 });
      return await r.json();
    } catch (e) {
      if (e.final || attempt) throw e;
      await new Promise(f => setTimeout(f, 1500));
    }
  }
}

const wanted = (title, posted) => isFresh(posted, now, cfg.maxAgeDays) && !banned.test(title) && areaOf(title, cfg.titles);

/** Turn one source's fields into the shape the site reads, or null when it does not belong on the board. */
function shape({ id, title, company, places, remote, posted, url, html, pay, source, form }) {
  title = toText(title, 200).replace(/\s+/g, ' '); posted = iso(posted);
  const area = wanted(title, posted);
  if (!area || !/^https:\/\//.test(url || '')) return null;
  const where = placeOf(places, remote);
  if (!where.us) return null;
  const text = toText(html);
  return { id, title, company: toText(company, 120), area, places: where.places.slice(0, 8), remote: where.remote, dmv: where.dmv, posted, url, source, form, pay: pay || payFromText(text) || undefined, ...requirements(title, text), text };
}

const titleCase = s => s.replace(/[-.]\w+$/, m => /com$/.test(m) ? '' : m).replace(/(^|[-\s])\w/g, c => c.toUpperCase());

async function greenhouse(board) {
  const { jobs } = await get(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs`);
  const out = [];
  // updated_at changes on every edit, so only the first published date counts as the posting date.
  for (const j of jobs.filter(j => wanted(j.title, iso(j.first_published)) && placeOf([j.location?.name || '']).us)) {
    const d = await get(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${j.id}?pay_transparency=true`);
    const p = d.pay_input_ranges?.find(r => r.currency_type === 'USD');
    out.push(shape({ id: `gh-${board}-${j.id}`, title: j.title, company: d.company_name || titleCase(board), places: (j.location?.name || '').split(/\s*[;|]\s*/), posted: j.first_published, url: j.absolute_url, html: d.content, pay: p && payRange(p.min_cents / 100, p.max_cents / 100), source: 'Greenhouse', form: 'greenhouse' }));
  }
  return out;
}

async function lever(site) {
  const jobs = await get(`https://api.lever.co/v0/postings/${site}?mode=json`);
  return jobs.map(j => shape({ id: `lv-${j.id}`, title: j.text, company: titleCase(site), places: j.categories?.allLocations || [j.categories?.location || ''], remote: j.workplaceType === 'remote', posted: j.createdAt, url: j.hostedUrl, html: [j.description, ...(j.lists || []).map(l => `<h3>${l.text}</h3><ul>${l.content}</ul>`), j.additional].join(''), pay: j.salaryRange?.currency === 'USD' ? payRange(j.salaryRange.min, j.salaryRange.max, j.salaryRange.interval) : null, source: 'Lever', form: 'lever' }));
}

async function ashby(board) {
  const { jobs } = await get(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}?includeCompensation=true`);
  return jobs.filter(j => j.isListed !== false).map(j => {
    const c = (j.compensation?.summaryComponents || []).find(c => /salary/i.test(c.compensationType) && c.currencyCode === 'USD');
    return shape({ id: `as-${j.id}`, title: j.title, company: titleCase(board), places: [j.location, ...(j.secondaryLocations || []).map(l => l.location)].filter(Boolean).map(l => j.address?.postalAddress?.addressCountry && l === j.location && !/remote/i.test(l) ? `${l}, ${j.address.postalAddress.addressCountry}`.replace(/, (United States|USA)$/, m => /,|United|US/.test(l) ? '' : m) : l), remote: !!j.isRemote, posted: j.publishedAt, url: j.jobUrl, html: j.descriptionHtml, pay: c && payRange(c.minValue, c.maxValue, c.interval), source: 'Ashby', form: 'ashby' });
  });
}

async function muse() {
  const out = [], q = cfg.muse;
  const base = 'https://www.themuse.com/api/public/jobs?descending=true&' + q.categories.map(c => 'category=' + encodeURIComponent(c)).join('&') + '&' + q.locations.map(l => 'location=' + encodeURIComponent(l)).join('&');
  for (let page = 1; page <= q.pages; page++) {
    const r = await get(`${base}&page=${page}`);
    for (const j of r.results || []) out.push(shape({ id: `mu-${j.id}`, title: j.name, company: j.company?.name, places: (j.locations || []).map(l => l.name), posted: j.publication_date, url: j.refs?.landing_page, html: j.contents, source: 'The Muse' }));
    if (page >= (r.page_count || 0)) break;
  }
  return out;
}

async function himalayas() {
  const out = [];
  for (const q of cfg.himalayas) {
    const r = await get(`https://himalayas.app/jobs/api/search?q=${encodeURIComponent(q)}&country=US&sort=recent`);
    for (const j of r.jobs || []) out.push(shape({ id: `hi-${(j.guid || j.applicationLink).split('/').slice(-3).join('-')}`, title: j.title, company: j.companyName, places: (j.locationRestrictions || []).map(l => typeof l === 'string' ? l : l.name), remote: true, posted: j.pubDate, url: j.applicationLink || j.guid, html: j.description, pay: j.currency === 'USD' ? payRange(j.minSalary, j.maxSalary, j.salaryPeriod) : null, source: 'Himalayas' }));
  }
  return out;
}

async function jobicy() {
  const out = [];
  for (const industry of cfg.jobicy) {
    const r = await get(`https://jobicy.com/api/v2/remote-jobs?count=50&geo=usa&industry=${industry}`).catch(e => ({ error: e }));
    if (r.error) { console.log(`  Jobicy ${industry}: ${r.error.message}`); continue; }
    for (const j of r.jobs || []) out.push(shape({ id: `jo-${j.id}`, title: j.jobTitle, company: j.companyName, places: String(j.jobGeo || '').split(/,\s*/), remote: true, posted: j.pubDate, url: j.url, html: j.jobDescription, pay: j.salaryCurrency === 'USD' ? payRange(j.annualSalaryMin ?? j.salaryMin, j.annualSalaryMax ?? j.salaryMax, j.salaryPeriod) : null, source: 'Jobicy' }));
  }
  if (!out.length) throw new Error('no results');
  return out;
}

async function remotive() {
  const r = await get('https://remotive.com/api/remote-jobs');
  return r.jobs.map(j => shape({ id: `re-${j.id}`, title: j.title, company: j.company_name, places: String(j.candidate_required_location || '').split(/,\s*/), remote: true, posted: j.publication_date, url: j.url, html: j.description, pay: payFromText(j.salary), source: 'Remotive' }));
}

async function remoteok() {
  const r = await get('https://remoteok.com/api');
  return r.filter(j => j.position).map(j => shape({ id: `ok-${j.id}`, title: j.position, company: j.company, places: [j.location || ''], remote: true, posted: j.date, url: j.url, html: j.description, pay: payRange(j.salary_min, j.salary_max), source: 'Remote OK' }));
}

/** Optional: USAJOBS needs a free key, saved as two repository secrets. Skipped when they are absent. */
async function usajobs() {
  const { USAJOBS_KEY: key, USAJOBS_EMAIL: email } = process.env;
  const r = await get('https://data.usajobs.gov/api/search?JobCategoryCode=2210&LocationName=Washington%2C%20District%20of%20Columbia&Radius=50&DatePosted=7&ResultsPerPage=250&WhoMayApply=public', { 'authorization-key': key, 'user-agent': email });
  return r.SearchResult.SearchResultItems.map(({ MatchedObjectDescriptor: d }) => {
    const p = d.PositionRemuneration?.[0];
    return shape({ id: `us-${d.PositionID}`, title: d.PositionTitle, company: d.OrganizationName, places: d.PositionLocation.map(l => l.LocationName.replace('District of Columbia', 'DC')), posted: d.PublicationStartDate, url: d.PositionURI?.replace(':443', ''), html: [d.UserArea?.Details?.JobSummary, d.QualificationSummary].filter(Boolean).map(t => `<p>${t}</p>`).join(''), pay: p && payRange(p.MinimumRange, p.MaximumRange, /hour/i.test(p.Description) ? 'hour' : 'year'), source: 'USAJOBS' });
  });
}

/** Read every employer board, a few at a time. The group fails only when none of its boards answer. */
async function boards(name, list, read) {
  const out = [], failed = [], queue = [...list];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let b; (b = queue.shift());) {
      try { const got = (await read(b)).filter(Boolean); out.push(...got); console.log(`  ${name} ${b}: ${got.length}`); }
      catch (e) { failed.push(b); console.log(`  ${name} ${b}: failed, ${e.message}`); }
    }
  }));
  if (failed.length === list.length) throw new Error('no boards answered');
  return Object.assign(out, { note: `${list.length - failed.length} of ${list.length} employer boards`, failed });
}

const SOURCES = {
  Greenhouse: () => boards('Greenhouse', cfg.greenhouse, greenhouse),
  Lever: () => boards('Lever', cfg.lever, lever),
  Ashby: () => boards('Ashby', cfg.ashby, ashby),
  'The Muse': muse, Himalayas: himalayas, Jobicy: jobicy, Remotive: remotive, 'Remote OK': remoteok,
  ...(process.env.USAJOBS_KEY && process.env.USAJOBS_EMAIL ? { USAJOBS: usajobs } : {}),
};

const results = await Promise.all(Object.entries(SOURCES).map(async ([name, read]) => {
  const before = prev?.sources?.find(s => s.name === name);
  const kept = (prev?.jobs || []).filter(j => j.source === name);
  const wait = (cfg.minHoursBetween[name] || 0) * 36e5 - 6e5;
  if (before?.checked && before.ok && now - Date.parse(before.checked) < wait) return { status: before, jobs: kept };
  try {
    const got = (await read()), jobs = got.filter(Boolean);
    return { status: { name, ok: true, checked: new Date(now).toISOString(), note: got.note, failed: got.failed?.length ? got.failed : undefined }, jobs };
  } catch (e) {
    // A source that is down keeps its last known jobs until they age out.
    console.log(`${name}: failed, ${e.message}`);
    return { status: { name, ok: false, checked: before?.checked, note: 'Did not answer the last check' }, jobs: kept };
  }
}));

const jobs = merge(results.flatMap(r => r.jobs).filter(j => isFresh(j.posted, now, cfg.maxAgeDays)));
if (!results.some(r => r.status.ok)) { console.error('Every source failed; keeping the last feed.'); process.exit(1); }
const sources = results.map(r => ({ ...r.status, count: jobs.filter(j => j.source === r.status.name).length }));
await writeFile(outFile, JSON.stringify({ version: 1, built: new Date(now).toISOString(), maxAgeDays: cfg.maxAgeDays, sources, jobs }));
console.log(`\n${jobs.length} jobs`); for (const s of sources) console.log(`${s.name}: ${s.count}${s.note ? ` (${s.note})` : ''}`);
