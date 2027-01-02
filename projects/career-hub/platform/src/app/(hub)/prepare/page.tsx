'use client';
import { useEffect, useState } from 'react';
import { DownloadSimple } from '@phosphor-icons/react';
import { ago, api, changed, download, fileName, useData } from '@/client/api';
import { letterPdf } from '@/core/pdf';
import { unfinished } from '@/core/letter';
import type { Doc, InterviewPrep } from '@/core/types';
import { Delete, Empty, Field, Load, Note, PageHead, useAction } from '@/ui/bits';

function Practice({ p }: { p: InterviewPrep }) {
  const [i, set] = useState(0), [notes, setNotes] = useState(false), q = p.questions[i], go = (n: number) => { set(n); setNotes(false); };
  return <div><div className="relative mb-7 flex items-center justify-between" role="group" aria-label="Questions"><span aria-hidden className="absolute inset-x-2 h-[4px] rounded bg-rule" /><span aria-hidden className="absolute left-2 h-[4px] rounded bg-enamel transition-[width] duration-300" style={{ width: `calc((100% - 1rem) * ${i / Math.max(1, p.questions.length - 1)})` }} />{p.questions.map((_, n) => <button key={n} aria-label={`Question ${n + 1}`} aria-current={n === i ? 'step' : undefined} onClick={() => go(n)} className={`relative rounded-full border-[4px] bg-ground transition-all ${n === i ? 'size-6 border-enamel' : n < i ? 'size-4 border-enamel' : 'size-4 border-edge'}`} />)}</div>
    <div className="min-h-64"><p className="text-dim">Question {i + 1} of {p.questions.length}</p><h2 className="mt-1 max-w-[30ch] text-[1.8rem]">{q.q}</h2><p className="mt-3 max-w-[60ch] text-dim">{q.why}</p>
      <div className="mt-5">{notes ? q.notes.length ? <><h3>From your résumé</h3><ul className="mt-1.5 list-disc pl-5">{q.notes.map(n => <li key={n}>{n}</li>)}</ul><p className="mt-2 text-dim">Say what was happening, what you did, and how it turned out.</p></> : <p>Your résumé has nothing on this. Think of a real example and keep it short.</p> : <button className="btn" onClick={() => setNotes(true)}>Show my notes</button>}</div></div>
    <div className="mt-6 flex gap-2"><button className="btn" disabled={!i} onClick={() => go(i - 1)}>Previous</button><button className="btn btn-main" disabled={i === p.questions.length - 1} onClick={() => go(i + 1)}>Next question</button></div>
    <div className="mt-8 border-t border-rule pt-5"><h3>Ask them</h3><ul className="mt-2 list-disc pl-5">{p.ask.map(a => <li key={a}>{a}</li>)}</ul></div></div>;
}
function Letter({ d }: { d: Doc }) {
  const [t, set] = useState(d.body), act = useAction(), gap = unfinished(t);
  return <div className="grid gap-4">{gap && <Note>Replace {gap} with your own words before you send this.</Note>}<textarea aria-label="Cover letter" className="field" rows={20} value={t} onChange={e => set(e.target.value)} /><div className="flex flex-wrap gap-2"><button className="btn btn-main" disabled={t === d.body || !!act.busy} onClick={async () => { if (await act.run('s', () => api.editDocument(d.id, t), 'Letter saved')) changed(); }}>Save letter</button><button className="btn" onClick={() => navigator.clipboard.writeText(t).then(() => act.run('c', async () => {}, 'Copied'))}>Copy</button><button className="btn" onClick={async () => download(`${fileName(d.title)} cover letter.pdf`, await letterPdf(t) as BlobPart, 'application/pdf')}><DownloadSimple size={18} />PDF</button></div></div>;
}
export default function Page() {
  const d = useData(async () => { const [docs, apps, r] = await Promise.all([api.documents(), api.applications(), api.resumes()]); return { docs, apps: apps.filter(a => a.stage !== 'closed'), resume: r.length > 0 }; }), act = useAction(), [job, setJob] = useState(''), [open, setOpen] = useState<string | null>(null);
  useEffect(() => setJob(new URLSearchParams(location.search).get('job') ?? ''), []);
  const make = async (kind: Doc['kind'], id: string) => { const r = await act.run(kind, () => api.write(kind, id)); if (r) { changed(); setOpen(r.id); } };
  return <><PageHead title="Prepare" lead="Practice questions and letters for a specific job." /><Load of={d}>{({ docs, apps, resume }) => {
    const cur = docs.find(x => x.id === open) ?? docs[0], sel = apps.some(a => a.jobId === job) ? job : apps[0]?.jobId ?? '';
    if (!apps.length) return <Empty title="Save a job first" action={<a href="./jobs" className="btn btn-main">Find jobs</a>}>Practice questions come from a real posting and your own résumé, so there has to be a job to prepare for.</Empty>;
    return <div className="grid gap-9 xl:grid-cols-[19rem_minmax(0,1fr)]"><aside className="grid content-start gap-7"><div className="grid gap-3"><Field label="Job"><select className="field" value={sel} onChange={e => setJob(e.target.value)}>{apps.map(a => <option key={a.id} value={a.jobId}>{a.job.title}, {a.job.company}</option>)}</select></Field><button className="btn btn-main" disabled={!!act.busy || !resume} onClick={() => void make('interview', sel)}>{act.busy === 'interview' ? 'Writing questions…' : 'Practice for the interview'}</button><button className="btn" disabled={!!act.busy || !resume} onClick={() => void make('letter', sel)}>{act.busy === 'letter' ? 'Writing…' : 'Write a cover letter'}</button>{!resume && <p className="text-dim">Add a résumé first. Everything here is built from it.</p>}</div>
      {docs.length > 0 && <div><h3 className="mb-2">Made so far</h3><ul className="divide-y divide-rule border-y border-rule">{docs.map(x => <li key={x.id}><button onClick={() => setOpen(x.id)} aria-current={cur?.id === x.id || undefined} className={`w-full px-2 py-2.5 text-left ${cur?.id === x.id ? 'bg-raise' : 'hover:bg-panel'}`}><span className="block font-semibold">{x.kind === 'letter' ? 'Cover letter' : 'Interview practice'}</span><span className="block text-dim">{x.title}</span></button></li>)}</ul></div>}</aside>
      <section className="min-w-0">{cur ? <div className="sheet p-5 sm:p-8" key={cur.id}><div className="mb-6 flex flex-wrap items-start justify-between gap-3"><p className="text-dim">{cur.title}. Made {ago(cur.createdAt)} {cur.engine === 'claude' ? 'by Claude' : 'by the built-in engine'}.</p><Delete confirm="Delete it" onDelete={async () => { await act.run('d', () => api.removeDocument(cur.id), 'Deleted'); setOpen(null); changed(); }} /></div>{cur.kind === 'letter' ? <Letter d={cur} /> : <Practice p={cur.prep!} />}</div> : <p className="pt-1 text-dim">Choose a job, then start practicing.</p>}</section></div>; }}</Load></>;
}
