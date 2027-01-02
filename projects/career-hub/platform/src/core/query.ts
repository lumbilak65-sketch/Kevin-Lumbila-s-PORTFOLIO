import type { JobPage, JobQuery, MatchedJob } from './types.ts';

export const PAGE_SIZE = 25;
/** Words must all appear. "Quoted phrases" match exactly, and -word leaves results out. */
export function textFilter(q: string): (s: string) => boolean {
  const terms = [...q.toLowerCase().matchAll(/(-?)(?:"([^"]+)"|(\S+))/g)].map(m => ({ not: !!m[1], t: (m[2] ?? m[3]).trim() })).filter(x => x.t && x.t !== '-');
  return s => { const l = s.toLowerCase(); return terms.every(x => l.includes(x.t) !== x.not); };
}

export function queryJobs(all: MatchedJob[], q: JobQuery, now = Date.now()): JobPage {
  const match = q.q?.trim() ? textFilter(q.q) : null;
  const base = all.filter(j =>
    (!match || match(`${j.title} ${j.company} ${j.places.join(' ')} ${j.text}`))
    && (!q.families?.length || q.families.includes(j.family))
    && (!q.where || q.where === 'any' || (q.where === 'remote' ? j.remote : j.match.miles != null))
    && (!q.miles || q.where !== 'near' || (j.match.miles != null && j.match.miles <= q.miles))
    && (!q.minYearly || (j.pay ? j.pay.yearly >= q.minYearly : !q.payStated))
    && (!q.payStated || !!j.pay)
    && (!q.days || now - Date.parse(j.posted) <= q.days * 864e5)
    && (!q.source || j.source === q.source));
  const counts = { matches: 0, held: 0, excluded: 0 };
  for (const j of base) counts[j.match.verdict === 'show' ? 'matches' : j.match.verdict]++;
  const view = q.view ?? 'matches';
  const jobs = base.filter(j => (j.match.verdict === 'show' ? 'matches' : j.match.verdict) === view && (!q.minScore || j.match.score >= q.minScore));
  const by = { newest: (a: MatchedJob, b: MatchedJob) => b.posted.localeCompare(a.posted), pay: (a: MatchedJob, b: MatchedJob) => (b.pay?.yearly ?? 0) - (a.pay?.yearly ?? 0), distance: (a: MatchedJob, b: MatchedJob) => (a.match.miles ?? 9999) - (b.match.miles ?? 9999), match: (a: MatchedJob, b: MatchedJob) => b.match.score - a.match.score || b.posted.localeCompare(a.posted) };
  jobs.sort(by[q.sort ?? 'match']);
  const pages = Math.max(1, Math.ceil(jobs.length / PAGE_SIZE)), page = Math.min(Math.max(1, q.page ?? 1), pages);
  return { jobs: jobs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: jobs.length, counts, sources: [...new Set(all.map(j => j.source))].sort(), page, pages };
}
