import type { Family, Job } from './types.ts';
import { FAMILY_ORDER } from './families.ts';

export interface SalaryRow { family: Family; n: number; of: number; low: number; mid: number; high: number; p25: number; p75: number; meets: number; enough: boolean }
export const quantile = (sorted: number[], p: number) => { const i = (sorted.length - 1) * p, a = Math.floor(i); return sorted[a] + (sorted[Math.min(a + 1, sorted.length - 1)] - sorted[a]) * (i - a); };
const mid = (j: Job) => { const k = j.pay!.period === 'hour' ? 2080 : 1; return (j.pay!.min + j.pay!.max) / 2 * k; };

/** Yearly pay by job family, from postings that state it. Hourly pay counts as 2,080 hours a year. */
export function salaryRows(jobs: Job[], minYearly: number): SalaryRow[] {
  return FAMILY_ORDER.map(family => {
    const all = jobs.filter(j => j.family === family), v = all.filter(j => j.pay).map(mid).sort((a, b) => a - b), n = v.length;
    if (!n) return { family, n, of: all.length, low: 0, mid: 0, high: 0, p25: 0, p75: 0, meets: 0, enough: false };
    return { family, n, of: all.length, low: v[0], high: v[n - 1], mid: quantile(v, .5), p25: quantile(v, .25), p75: quantile(v, .75), meets: v.filter(x => x >= minYearly).length / n, enough: n >= 5 };
  });
}
/** Where one posting's pay sits among others in its family. Needs at least five to compare. */
export function payStanding(job: Job, jobs: Job[]): { percentile: number; n: number; median: number } | null {
  if (!job.pay) return null;
  const v = jobs.filter(j => j.family === job.family && j.pay && j.id !== job.id).map(mid).sort((a, b) => a - b);
  return v.length < 5 ? null : { percentile: Math.round(v.filter(x => x < mid(job)).length / v.length * 100), n: v.length, median: quantile(v, .5) };
}
