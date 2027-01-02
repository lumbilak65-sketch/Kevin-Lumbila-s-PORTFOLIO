'use client';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FAMILIES } from '@/core/families';
import { money } from '@/core/match';
import type { SalaryRow } from '@/core/salary';
import type { Overview } from '@/core/stats';

const tick = { fill: '#a5b9ba', fontSize: 14, fontFamily: 'inherit' };
const label = (d: string, long = false) => new Date(d + 'T12:00').toLocaleDateString('en-US', long ? { weekday: 'long', month: 'long', day: 'numeric' } : { month: 'short', day: 'numeric' });
/** A chart and its table show the same numbers; the button swaps them. */
export function Figure({ title, note, table, children }: { title: string; note?: string; table: { head: string[]; rows: (string | number)[][] }; children: React.ReactNode }) {
  const [t, set] = useState(false);
  return <figure className="min-w-0"><figcaption className="mb-4 flex items-start justify-between gap-4"><div><h2>{title}</h2>{note && <p className="mt-1 text-dim">{note}</p>}</div><button className="btn btn-quiet shrink-0" onClick={() => set(!t)}>{t ? 'Show chart' : 'Show table'}</button></figcaption>
    {t ? <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="border-b border-edge">{table.head.map((h, i) => <th key={h} className={`py-2 pr-4 font-semibold ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead><tbody>{table.rows.map((r, i) => <tr key={i} className="border-b border-rule">{r.map((c, n) => <td key={n} className={`py-2 pr-4 ${n ? 'text-right tabular-nums' : ''}`}>{c}</td>)}</tr>)}</tbody></table></div> : children}</figure>;
}
export function DaysChart({ days }: { days: Overview['days'] }) {
  return <Figure title="Matches by posting date" note="The last 14 days" table={{ head: ['Day', 'New matches', 'Applications sent'], rows: days.map(d => [label(d.day), d.found, d.applied]) }}>
    <div className="h-56"><ResponsiveContainer width="100%" height="100%"><BarChart data={days} margin={{ top: 6, right: 0, left: -22, bottom: 0 }}>
      <CartesianGrid vertical={false} stroke="#2b464e" /><XAxis dataKey="day" tickFormatter={d => label(d)} tick={tick} tickLine={false} axisLine={{ stroke: '#587880' }} minTickGap={34} /><YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
      <Tooltip cursor={{ fill: '#1a323a' }} content={({ active, payload }) => active && payload?.[0] ? <div className="rounded-md border border-edge bg-ground px-3 py-2"><strong>{label(payload[0].payload.day, true)}</strong><div>{payload[0].payload.found} new {payload[0].payload.found === 1 ? 'match' : 'matches'}</div><div>{payload[0].payload.applied} sent</div></div> : null} />
      <Bar dataKey="found" fill="#2E93D1" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} /></BarChart></ResponsiveContainer></div></Figure>;
}
/** Full range as a thin line, the middle half as a thick one, the median as a dot. */
export function SalaryChart({ rows, floor }: { rows: SalaryRow[]; floor: number }) {
  const shown = rows.filter(r => r.n), top = Math.ceil(Math.max(floor * 1.3, ...shown.map(r => r.high)) / 25000) * 25000, lo = Math.floor(Math.min(floor, ...shown.map(r => r.low)) * .9 / 25000) * 25000, x = (v: number) => (v - lo) / (top - lo) * 100;
  const step = top - lo > 200000 ? 50000 : 25000, ticks = Array.from({ length: Math.floor((top - lo) / step) + 1 }, (_, i) => lo + i * step), [on, set] = useState<string | null>(null), k = (v: number) => `$${Math.round(v / 1000)}K`;
  return <Figure title="What each kind of job pays" note="Yearly. The thick bar is the middle half of postings, and the dot is the midpoint." table={{ head: ['Job type', 'Postings with pay', 'Lowest', 'Midpoint', 'Highest', 'At or above your minimum'], rows: rows.map(r => r.n ? [FAMILIES[r.family].name, `${r.n} of ${r.of}`, money(Math.round(r.low)), money(Math.round(r.mid)), money(Math.round(r.high)), `${Math.round(r.meets * 100)}%`] : [FAMILIES[r.family].name, `0 of ${r.of}`, '', '', '', '']) }}>
    <div className="sm:grid sm:grid-cols-[10rem_1fr]"><div /><div className="relative h-6" aria-hidden><span className="absolute whitespace-nowrap font-semibold" style={{ left: `${x(floor)}%`, transform: `translateX(-${Math.min(50, x(floor))}%)` }}>Your minimum, {k(floor)}</span></div></div>
    <div className="grid gap-3 sm:gap-0">{rows.map(r => { const f = FAMILIES[r.family]; return <div key={r.family} className="sm:grid sm:grid-cols-[10rem_1fr] sm:items-center"><div className="sign font-bold">{f.name}</div>
      <div className="relative h-12 outline-none" tabIndex={r.n ? 0 : -1} role="img" aria-label={r.n ? `${f.name}: ${money(Math.round(r.low))} to ${money(Math.round(r.high))}, midpoint ${money(Math.round(r.mid))}, from ${r.n} postings` : `${f.name}: no postings with pay`} onMouseEnter={() => set(r.family)} onMouseLeave={() => set(null)} onFocus={() => set(r.family)} onBlur={() => set(null)}>
        {ticks.map(t => <span key={t} aria-hidden className="absolute inset-y-0 w-px bg-rule" style={{ left: `${x(t)}%` }} />)}<span aria-hidden className="absolute inset-y-0 border-l-[1.5px] border-dashed border-dim" style={{ left: `${x(floor)}%` }} />
        {r.n ? <><span className="absolute top-1/2 h-[2px] -translate-y-1/2" style={{ left: `${x(r.low)}%`, width: `${x(r.high) - x(r.low)}%`, background: f.color }} />{r.enough && <span className="absolute top-1/2 h-[14px] -translate-y-1/2 rounded-[4px]" style={{ left: `${x(r.p25)}%`, width: `${Math.max(.6, x(r.p75) - x(r.p25))}%`, background: f.color }} />}<span className="absolute top-1/2 size-[15px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[2px] border-panel bg-ink" style={{ left: `${x(r.mid)}%` }} /></> : <span className="absolute left-2 top-1/2 -translate-y-1/2 bg-panel pr-2 text-dim">No postings with pay right now</span>}
        {on === r.family && r.n > 0 && <div className="absolute bottom-full left-1/2 z-10 w-max max-w-[18rem] -translate-x-1/2 rounded-md border border-edge bg-ground px-3 py-2"><strong>{f.name}</strong><div>{money(Math.round(r.low))} to {money(Math.round(r.high))}</div><div>Midpoint {money(Math.round(r.mid))}</div><div className="text-dim">{r.n} of {r.of} postings state pay</div></div>}
      </div></div>; })}</div>
    <div className="sm:grid sm:grid-cols-[10rem_1fr]" aria-hidden><div /><div className="relative mt-1 h-6 text-[.9rem] text-dim">{ticks.filter((_, i) => i % 2 === 0).map(t => <span key={t} className="absolute -translate-x-1/2" style={{ left: `${x(t)}%` }}>{k(t)}</span>)}</div></div></Figure>;
}
