'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DndContext, DragOverlay, PointerSensor, TouchSensor, closestCorners, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { ago, api, changed, useData } from '@/client/api';
import { FAMILIES } from '@/core/families';
import { payText } from '@/core/match';
import { STAGES } from '@/core/stats';
import type { Application, Stage } from '@/core/types';
import { Delete, Empty, FamilyName, Field, Load, Out, PageHead, Sheet, toast, useAction } from '@/ui/bits';

const due = (d: string) => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
function Card({ a, open, move, lifted }: { a: Application; open?: () => void; move?: (s: Stage) => void; lifted?: boolean }) {
  const late = a.due && a.stage !== 'closed' && a.due < new Date().toLocaleDateString('en-CA');
  return <div className={`relative overflow-hidden rounded-[3px] border bg-panel ${lifted ? 'rotate-1 border-enamel shadow-2xl' : 'border-rule'}`}><span aria-hidden className="absolute inset-y-0 left-0 w-[6px]" style={{ background: FAMILIES[a.job.family].color }} />
    <div className="py-3 pl-4.5 pr-3"><button onClick={open} className="block w-full text-left hover:underline"><span className="block font-semibold leading-snug">{a.job.title}</span></button><p className="text-dim">{a.job.company}</p>
      {(a.nextStep || a.due) && <p className={`mt-1.5 text-[.95rem] ${late ? 'text-bad' : ''}`}>{a.nextStep || 'Next step'}{a.due ? `, ${late ? 'was due ' : ''}${due(a.due)}` : ''}</p>}{a.packet?.status === 'needs-you' && <p className="mt-1.5 text-[.95rem] text-warn">Needs you in Apply</p>}
      <div className="mt-2 flex items-center justify-between gap-2 text-[.92rem] text-dim"><label><span className="sr-only">Move {a.job.title} to</span><select value={a.stage} onPointerDown={e => e.stopPropagation()} onChange={e => move?.(e.target.value as Stage)} className="-ml-1 rounded-[3px] bg-panel py-1 text-dim hover:text-ink">{STAGES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>{a.demo ? <span>Sample</span> : <span>{ago(a.updatedAt)}</span>}</div></div></div>;
}
function Drag({ a, children }: { a: Application; children: React.ReactNode }) { const d = useDraggable({ id: a.id }); return <li ref={d.setNodeRef} {...d.listeners} className={`touch-manipulation ${d.isDragging ? 'opacity-30' : ''}`}>{children}</li>; }
function Column({ stage, children, n }: { stage: (typeof STAGES)[number]; n: number; children: React.ReactNode }) {
  const d = useDroppable({ id: stage.id });
  return <section ref={d.setNodeRef} aria-label={`${stage.name}, ${n}`} className={`w-[17rem] shrink-0 snap-start xl:w-auto xl:min-w-0 ${d.isOver ? 'bg-raise/50' : ''} rounded-[3px]`}>
    <header className="relative mb-4 pt-7"><span aria-hidden className={`absolute left-0 top-[9px] h-[4px] bg-rule ${stage.id === 'closed' ? 'w-[11px]' : '-right-4'}`} /><span aria-hidden className={`absolute left-0 top-0 size-[22px] rounded-full border-[5px] bg-ground ${d.isOver ? 'border-enamel' : n ? 'border-dim' : 'border-rule'}`} /><h2 className="mt-1 flex items-baseline justify-between pr-1 text-[1.2rem]">{stage.name}<span className="tabular-nums text-dim">{n}</span></h2><p className="text-[.92rem] leading-snug text-dim">{stage.hint}</p></header><ul className="grid min-h-28 content-start gap-2.5">{children}</ul></section>;
}
function Edit({ a, close }: { a: Application; close: () => void }) {
  const [f, set] = useState({ nextStep: a.nextStep, due: a.due ?? '', notes: a.notes }), act = useAction();
  return <div className="grid gap-5"><div><FamilyName family={a.job.family} /><p className="mt-2 text-[1.08rem]">{a.job.company}</p><p className="text-dim">{a.job.places.join(', ')}. {payText(a.job.pay)}</p></div>
    <div className="grid gap-4 sm:grid-cols-[1fr_11rem]"><Field label="Next step"><input className="field" value={f.nextStep} onChange={e => set({ ...f, nextStep: e.target.value })} placeholder="Follow up by email" /></Field><Field label="Date"><input type="date" className="field" value={f.due} onChange={e => set({ ...f, due: e.target.value })} /></Field></div>
    <Field label="Notes"><textarea className="field" rows={5} value={f.notes} onChange={e => set({ ...f, notes: e.target.value })} placeholder="Who you spoke with, what they asked" /></Field>
    <div className="flex flex-wrap gap-2"><button className="btn btn-main" disabled={!!act.busy} onClick={async () => { if (await act.run('s', () => api.updateApplication(a.id, { nextStep: f.nextStep, notes: f.notes, due: f.due || null }), 'Changes saved')) { changed(); close(); } }}>Save changes</button><Link className="btn" href={`/prepare?job=${encodeURIComponent(a.jobId)}`}>Prepare for interview</Link>{a.packet && <Link className="btn" href={`/apply?open=${a.id}`}>Résumé and letter</Link>}<Out href={a.job.url}>Posting</Out></div>
    <div><h3 className="mb-2">History</h3><ol className="relative grid gap-2.5 border-l-[4px] border-rule pl-5">{a.history.map((h, i) => <li key={i} className="relative"><span aria-hidden className="absolute -left-[30px] top-1 size-4 rounded-full border-[4px] border-dim bg-panel" />{STAGES.find(s => s.id === h.stage)?.name}<span className="text-dim">, {new Date(h.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</span></li>)}</ol></div>
    <div className="border-t border-rule pt-4"><Delete label="Remove from pipeline" confirm="Remove it" onDelete={async () => { await act.run('d', () => api.removeApplication(a.id), 'Removed'); changed(); close(); }} /></div></div>;
}
export default function Page() {
  const d = useData(() => api.applications()), [open, setOpen] = useState<string | null>(null), [drag, setDrag] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }));
  useEffect(() => { const f = () => setOpen(new URLSearchParams(location.search).get('open')); f(); }, []);
  const show = (id: string | null) => { setOpen(id); history.replaceState(null, '', location.pathname + (id ? `?open=${id}` : '')); };
  const move = async (id: string, stage: Stage) => {
    const all = d.data!, a = all.find(x => x.id === id); if (!a || a.stage === stage) return;
    d.set(all.map(x => x.id === id ? { ...x, stage } : x));
    try { await api.updateApplication(id, { stage, position: -Date.now() }); toast(`Moved to ${STAGES.find(s => s.id === stage)!.name}`); } catch (e) { toast((e as Error).message, true); } changed();
  };
  const cur = d.data?.find(a => a.id === open), lifted = d.data?.find(a => a.id === drag);
  return <><PageHead title="Pipeline" lead="Drag a card to the next stop, or use the menu on it." /><Load of={d}>{apps => apps.length ? <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={e => setDrag(String(e.active.id))} onDragCancel={() => setDrag(null)} onDragEnd={e => { setDrag(null); if (e.over) void move(String(e.active.id), e.over.id as Stage); }}>
    <div className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-6 lg:-mx-10 lg:px-10 xl:mx-0 xl:grid xl:grid-cols-6 xl:overflow-visible xl:px-0">{STAGES.map(s => { const list = apps.filter(a => a.stage === s.id); return <Column key={s.id} stage={s} n={list.length}>{list.map(a => <Drag key={a.id} a={a}><Card a={a} open={() => show(a.id)} move={x => void move(a.id, x)} /></Drag>)}</Column>; })}</div><DragOverlay>{lifted && <Card a={lifted} lifted />}</DragOverlay></DndContext>
    : <Empty title="No applications yet" action={<Link href="/jobs" className="btn btn-main">Find jobs</Link>}>Save a job and it starts here. You’ll move it along as you apply, interview and hear back.</Empty>}</Load>
    <Sheet open={!!cur} onClose={() => show(null)} title={cur?.job.title ?? ''}>{cur && <Edit key={cur.id} a={cur} close={() => show(null)} />}</Sheet></>;
}
