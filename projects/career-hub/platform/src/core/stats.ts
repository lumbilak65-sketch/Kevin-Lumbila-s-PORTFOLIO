import type { Application, Family, MatchedJob, Stage } from './types.ts';
import { FAMILY_ORDER } from './families.ts';

export const STAGES: { id: Stage; name: string; hint: string }[] = [
  { id: 'saved', name: 'Saved', hint: 'Worth a closer look' }, { id: 'ready', name: 'Ready', hint: 'Résumé and letter prepared' }, { id: 'applied', name: 'Applied', hint: 'Sent to the employer' },
  { id: 'interview', name: 'Interview', hint: 'Talking with them' }, { id: 'offer', name: 'Offer', hint: 'They said yes' }, { id: 'closed', name: 'Closed', hint: 'Rejected, withdrawn or expired' },
];
const LINE: Stage[] = ['saved', 'ready', 'applied', 'interview', 'offer'];

export interface Overview {
  line: { family: Family; stops: number[] }[];
  days: { day: string; found: number; applied: number }[];
  sent: number; replies: number; replyRate: number | null; toMatch: number; bestScore: number | null; dueSoon: Application[];
}
/** How far an application got, even if it is closed now. */
export const furthest = (a: Application) => Math.max(0, ...a.history.map(h => LINE.indexOf(h.stage)), LINE.indexOf(a.stage));

export function overview(jobs: MatchedJob[], apps: Application[], now = new Date()): Overview {
  const good = jobs.filter(j => j.match.verdict === 'show');
  const line = FAMILY_ORDER.map(family => {
    const mine = apps.filter(a => a.job.family === family).map(furthest);
    return { family, stops: [good.filter(j => j.family === family).length, ...LINE.map((_, i) => mine.filter(x => x >= i).length)] };
  });
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - 13 + i); return { day: key(d), found: 0, applied: 0 }; });
  const at = new Map(days.map(d => [d.day, d]));
  for (const j of good) { const d = at.get(key(new Date(j.posted))); if (d) d.found++; }
  for (const a of apps) if (a.appliedAt) { const d = at.get(key(new Date(a.appliedAt))); if (d) d.applied++; }
  const sent = apps.filter(a => furthest(a) >= 2).length, replies = apps.filter(a => furthest(a) >= 3).length;
  return { line, days, sent, replies, replyRate: sent ? replies / sent : null, toMatch: good.length, bestScore: good.length ? Math.max(...good.map(j => j.match.score)) : null,
    dueSoon: apps.filter(a => a.due && a.stage !== 'closed').sort((a, b) => a.due!.localeCompare(b.due!)).slice(0, 5) };
}
