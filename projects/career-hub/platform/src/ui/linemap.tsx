'use client';
import Link from 'next/link';
import { FAMILIES } from '@/core/families';
import type { Overview } from '@/core/stats';

const STOPS = ['Matches', 'Saved', 'Ready', 'Applied', 'Interview', 'Offer'];
/** The signature view: one line per job family, one stop per stage, counts where you have stops. */
export function LineMap({ line, link = true }: { line: Overview['line']; link?: boolean }) {
  const cols = 'grid grid-cols-6';
  return <figure className="sheet overflow-hidden px-3 pb-5 pt-4 sm:px-6 sm:pb-7" aria-label="Your search as a line map. Each line is a type of job, each stop is a stage.">
    <div className="lg:grid lg:grid-cols-[11rem_1fr]"><div className="hidden lg:block" /><div className={`${cols} text-center text-[.8rem] leading-tight text-dim sm:text-[.95rem]`} aria-hidden>{STOPS.map(s => <div key={s}>{s}</div>)}</div></div>
    <div className="mt-2 grid gap-3 lg:gap-1">{line.map(({ family, stops }, row) => {
      const f = FAMILIES[family], far = Math.max(0, ...stops.map((n, i) => n ? i : 0));
      return <div key={family} className="lg:grid lg:grid-cols-[11rem_1fr] lg:items-center">
        <div className="sign mb-1 pl-1 text-[1.06rem] font-bold lg:mb-0">{f.name}</div>
        <div className={`relative ${cols} h-12 items-center`}>
          <div aria-hidden className="absolute left-[8.33%] right-[8.33%] h-[3px] rounded bg-rule" />
          <div aria-hidden className="ride absolute left-[8.33%] h-[7px] rounded" style={{ background: f.color, width: `${far * 16.667}%`, animationDelay: `${row * 70}ms` }} />
          {stops.map((n, i) => {
            const ring = <span className={`sign relative grid place-items-center rounded-full font-extrabold tabular-nums ${n ? 'h-9 min-w-9 border-[4px] bg-ground px-1.5 text-[1.05rem] transition-colors' : 'size-3 border-[3px] border-rule bg-panel'} ${n && link ? 'group-hover:bg-raise' : ''}`} style={n ? { borderColor: f.color } : undefined}>{n || ''}<span className="sr-only">{n ? '' : '0'} {f.name}, {STOPS[i]}</span></span>;
            return n && link ? <Link key={i} href={i ? '/pipeline' : `/jobs?family=${family}`} className="group relative grid h-full place-items-center">{ring}</Link> : <span key={i} className="relative grid h-full place-items-center">{ring}</span>;
          })}
        </div></div>;
    })}</div></figure>;
}
