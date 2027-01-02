'use client';
import { api, useData } from '@/client/api';
import { FAMILIES } from '@/core/families';
import { money } from '@/core/match';
import { Load, PageHead } from '@/ui/bits';
import { SalaryChart } from '@/ui/charts';
export default function Page() {
  const d = useData(async () => { const [s, t] = await Promise.all([api.salary(), api.settings()]); return { ...s, floor: t.prefs.minYearly, hourly: t.prefs.minHourly }; });
  return <><PageHead title="Salary" lead="From current US postings that state their pay, whether or not they fit your rules." /><Load of={d}>{s => { const best = [...s.rows].filter(r => r.enough).sort((a, b) => b.meets - a.meets || b.mid - a.mid)[0], thin = s.rows.filter(r => r.n > 0 && !r.enough); return <div className="grid gap-8"><section className="sheet p-5 sm:p-7"><SalaryChart rows={s.rows} floor={s.floor} /></section>
    <section className="max-w-[68ch] space-y-3">{best && <p className="text-[1.15rem]">{Math.round(best.meets * 100)}% of {FAMILIES[best.family].name.replace(/^[A-HJ-Z]/, c => c.toLowerCase())} postings with stated pay are at or above {money(s.floor)}. Their midpoint is {money(Math.round(best.mid / 500) * 500)}.</p>}<p className="text-dim">{s.stated} of {s.jobs} postings state pay. Hourly pay is counted as 2,080 hours a year, so {money(s.hourly)} an hour is {money(s.hourly * 2080)}.{thin.length > 0 && ` ${thin.map(t => FAMILIES[t.family].name).join(' and ')} ${thin.length > 1 ? 'have' : 'has'} fewer than five postings with pay, so treat ${thin.length > 1 ? 'those ranges' : 'that range'} as examples, not a trend.`}</p></section></div>; }}</Load></>;
}
