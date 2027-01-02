'use client';
import Link from 'next/link';
import { api, useData } from '@/client/api';
import { payText } from '@/core/match';
import { Line, Load, PageHead, Score } from '@/ui/bits';
import { LineMap } from '@/ui/linemap';
import { DaysChart } from '@/ui/charts';

export default function Page() {
  const d = useData(() => api.overview());
  return <><PageHead title="Where your search stands" /><Load of={d}>{o => <div className="grid gap-9">
    {(!o.setup.resume || !o.setup.answers) && <section className="sheet flex flex-wrap items-center justify-between gap-4 px-5 py-4"><p className="max-w-[60ch]">{!o.setup.resume ? <><strong>Add your résumé first.</strong> Matching, tailoring and interview practice all work from it.</> : <><strong>Fill in your application answers.</strong> Employers ask the same few questions every time.</>}</p><Link href={o.setup.resume ? '/settings' : '/resume'} className="btn btn-main">{o.setup.resume ? 'Fill in answers' : 'Add résumé'}</Link></section>}
    <section><LineMap line={o.line} /><p className="mt-3 text-dim">{o.sent === 0 ? `${o.toMatch} ${o.toMatch === 1 ? 'posting fits' : 'postings fit'} your rules right now. No applications sent yet.` : `${o.sent} ${o.sent === 1 ? 'application' : 'applications'} sent. ${o.replies} led to an interview${o.sent >= 5 && o.replyRate != null ? `, or ${Math.round(o.replyRate * 100)}%` : ''}.`}</p></section>
    <div className="grid gap-9 xl:grid-cols-[1.15fr_1fr]">
      <section className="min-w-0"><div className="mb-3 flex items-baseline justify-between"><h2>Best matches you haven’t saved</h2><Link href="/jobs" className="underline">All jobs</Link></div>
        {o.recent.length ? <ul className="divide-y divide-rule border-y border-rule">{o.recent.map(j => <li key={j.id}><Link href={`/jobs?open=${encodeURIComponent(j.id)}`} className="flex items-center gap-4 py-3 hover:bg-panel"><Line family={j.family} className="!h-9 !w-[6px]" /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{j.title}</span><span className="block truncate text-dim">{j.company}. {payText(j.pay)}</span></span><Score n={j.match.score} /></Link></li>)}</ul> : <p className="text-dim">Nothing fits all your rules right now. Jobs shows what was held back and why.</p>}</section>
      <section className="min-w-0"><h2 className="mb-3">Coming up</h2>{o.dueSoon.length ? <ul className="divide-y divide-rule border-y border-rule">{o.dueSoon.map(a => { const late = a.due! < new Date().toLocaleDateString('en-CA'); return <li key={a.id}><Link href={`/pipeline?open=${a.id}`} className="flex items-baseline justify-between gap-4 py-3 hover:bg-panel"><span className="min-w-0"><span className="block font-semibold">{a.nextStep || 'Follow up'}</span><span className="block truncate text-dim">{a.job.title} at {a.job.company}</span></span><span className={`shrink-0 ${late ? 'font-semibold text-bad' : ''}`}>{late ? 'Overdue, ' : ''}{new Date(a.due + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span></Link></li>; })}</ul> : <p className="text-dim">No dates set. Open a card in Pipeline to add a next step.</p>}</section>
    </div>
    <section><DaysChart days={o.days} /></section>
  </div>}</Load></>;
}
