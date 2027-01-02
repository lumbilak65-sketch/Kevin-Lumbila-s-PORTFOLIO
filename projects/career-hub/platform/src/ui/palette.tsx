'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/client/api';
import { Line } from './bits';
import type { Family } from '@/core/types';

type Row = { key: string; label: string; detail?: string; href: string; family?: Family };
/** Keyboard-first finder for pages, postings and applications. */
export function Palette({ open, onClose, stops }: { open: boolean; onClose: () => void; stops: { href: string; name: string }[] }) {
  const ref = useRef<HTMLDialogElement>(null), router = useRouter(), [q, setQ] = useState(''), [i, setI] = useState(0), [rows, setRows] = useState<Row[]>([]);
  useEffect(() => { const d = ref.current!; if (open && !d.open) { setQ(''); d.showModal(); } if (!open && d.open) d.close(); }, [open]);
  useEffect(() => {
    if (!open) return;
    const t = q.trim().toLowerCase(), pages: Row[] = stops.filter(s => s.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(t)).map(s => ({ key: s.href, label: s.name, detail: 'Page', href: s.href }));
    setRows(pages); setI(0); if (t.length < 2) return;
    let on = true; const w = setTimeout(async () => { try { const [jobs, apps] = await Promise.all([api.jobs({ q: q.trim(), view: 'matches' }), api.applications()]); if (on) setRows([...pages, ...apps.filter(a => `${a.job.title} ${a.job.company}`.toLowerCase().includes(t)).slice(0, 4).map(a => ({ key: a.id, label: a.job.title, detail: `${a.job.company}, in your pipeline`, href: `/pipeline?open=${a.id}`, family: a.job.family })), ...jobs.jobs.slice(0, 7).map(j => ({ key: j.id, label: j.title, detail: j.company, href: `/jobs?open=${encodeURIComponent(j.id)}`, family: j.family }))]); } catch { /* pages still work */ } }, 180);
    return () => { on = false; clearTimeout(w); };
  }, [q, open, stops]);
  const go = (r?: Row) => { if (r) { onClose(); router.push(r.href); } };
  return <dialog ref={ref} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }} aria-label="Find anything" className="sheet mt-[12vh] w-[min(38rem,calc(100vw-1.5rem))] overflow-hidden p-0 shadow-2xl">{open && <>
    <input autoFocus role="combobox" aria-expanded aria-controls="found" aria-activedescendant={rows[i] ? `f-${i}` : undefined} aria-label="Find a page, job or employer" placeholder="Find a page, job or employer" value={q} onChange={e => setQ(e.target.value)} className="w-full border-b border-rule bg-transparent px-5 py-4 text-[1.15rem] outline-none placeholder:text-dim"
      onKeyDown={e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setI(x => (x + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % Math.max(1, rows.length)); } if (e.key === 'Enter') { e.preventDefault(); go(rows[i]); } }} />
    <ul id="found" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">{rows.map((r, n) => <li key={r.key} id={`f-${n}`} role="option" aria-selected={n === i} onMouseMove={() => setI(n)} onClick={() => go(r)} className={`flex cursor-pointer items-center gap-3 rounded-[3px] px-3 py-2.5 ${n === i ? 'bg-raise' : ''}`}>{r.family && <Line family={r.family} />}<span className="min-w-0 flex-1 truncate font-semibold">{r.label}</span><span className="truncate text-dim">{r.detail}</span></li>)}{!rows.length && <li className="px-3 py-4 text-dim">Nothing matches “{q}”.</li>}</ul></>}</dialog>;
}
