'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowSquareOut, CheckCircle, Warning, WarningCircle, X } from '@phosphor-icons/react';
import { FAMILIES } from '@/core/families';
import type { Family, Reason } from '@/core/types';

export const Line = ({ family, className = '' }: { family: Family; className?: string }) => <span aria-hidden className={`inline-block h-[6px] w-5 shrink-0 rounded-full ${className}`} style={{ background: FAMILIES[family].color }} />;
export const FamilyName = ({ family }: { family: Family }) => <span className="inline-flex items-center gap-2"><Line family={family} />{FAMILIES[family].name}</span>;

export function PageHead({ title, children, lead }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  useEffect(() => { document.title = `${title} | Career Hub`; }, [title]);
  return <header className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4"><div className="max-w-[62ch]"><h1>{title}</h1>{lead && <p className="mt-2 text-dim">{lead}</p>}</div>{children && <div className="flex flex-wrap gap-2">{children}</div>}</header>;
}
const TONE = { good: [CheckCircle, 'text-good', 'In your favor'], warn: [Warning, 'text-warn', 'Worth checking'], bad: [WarningCircle, 'text-bad', 'Rules it out'] } as const;
export function Reasons({ items }: { items: Reason[] }) {
  const order = { bad: 0, good: 1, warn: 2 };
  return <ul className="grid gap-2">{[...items].sort((a, b) => order[a.tone] - order[b.tone]).map(r => { const [Icon, c, l] = TONE[r.tone]; return <li key={r.text} className="flex gap-2.5"><Icon weight="fill" size={19} className={`mt-[3px] shrink-0 ${c}`} aria-label={l} /><span>{r.text}</span></li>; })}</ul>;
}
export const Note = ({ tone = 'warn', children }: { tone?: 'good' | 'warn' | 'bad'; children: ReactNode }) => { const [Icon, c] = TONE[tone]; return <div role={tone === 'bad' ? 'alert' : undefined} className="sheet flex items-start gap-2.5 px-4 py-3"><Icon weight="fill" size={20} className={`mt-[2px] shrink-0 ${c}`} aria-hidden /><div className="min-w-0 flex-1">{children}</div></div>; };
export const Empty = ({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) => <div className="sheet px-6 py-9"><h2>{title}</h2><p className="mt-2 max-w-[56ch] text-dim">{children}</p>{action && <div className="mt-5 flex flex-wrap gap-2">{action}</div>}</div>;
export const Loading = ({ rows = 4 }: { rows?: number }) => <div role="status" aria-label="Loading" className="grid gap-3">{Array.from({ length: rows }, (_, i) => <div key={i} className="wait h-14 rounded-md bg-panel" style={{ animationDelay: `${i * .12}s` }} />)}</div>;
export function Problem({ error, retry }: { error: string; retry: () => void }) { return <Note tone="bad"><p>{error}</p><button className="btn mt-3" onClick={retry}>Try again</button></Note>; }
/** Shows data once it exists; before that, loading or the reason it failed. */
export function Load<T>({ of, children, rows }: { of: { data: T | null; error: string | null; reload: () => void }; rows?: number; children: (d: T) => ReactNode }) {
  if (of.data == null) return of.error ? <Problem error={of.error} retry={of.reload} /> : <Loading rows={rows} />;
  return <>{of.error && <div className="mb-4"><Problem error={`This may be out of date. ${of.error}`} retry={of.reload} /></div>}{children(of.data)}</>;
}
export const Score = ({ n, big }: { n: number; big?: boolean }) => <span className={`sign font-extrabold leading-none ${big ? 'text-[2.6rem]' : 'text-[1.55rem]'} ${n >= 75 ? 'text-ink' : 'text-dim'}`}>{n}<span className={`font-semibold ${big ? 'text-xl' : 'text-sm'}`}>%</span><span className="sr-only"> match</span></span>;
export const Out = ({ href, children, className = 'btn' }: { href: string; children: ReactNode; className?: string }) => <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}<ArrowSquareOut size={17} aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a>;

let say: ((t: { text: string; bad?: boolean }) => void) | null = null;
export const toast = (text: string, bad = false) => say?.({ text, bad });
export function Toasts() {
  const [t, set] = useState<{ text: string; bad?: boolean } | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { say = x => { set(x); clearTimeout(timer.current); timer.current = setTimeout(() => set(null), x.bad ? 9000 : 4500); }; return () => { say = null; }; }, []);
  return <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-24 z-50 flex justify-center lg:bottom-6">{t && <div className="pointer-events-auto flex max-w-lg items-start gap-3 rounded-md bg-enamel px-4 py-3 font-semibold text-onenamel shadow-xl">{t.bad && <WarningCircle weight="fill" size={21} className="mt-px shrink-0 text-[#a8321c]" aria-label="Problem" />}<span>{t.text}</span><button aria-label="Dismiss" onClick={() => set(null)} className="-mr-1 p-0.5"><X size={18} weight="bold" /></button></div>}</div>;
}
/** Runs an action once at a time and reports failures in words. */
export function useAction() {
  const [busy, set] = useState<string | null>(null);
  return { busy, run: async <T,>(key: string, work: () => Promise<T>, done?: string | ((v: T) => string)): Promise<T | undefined> => { if (busy) return; set(key); try { const v = await work(); if (done) toast(typeof done === 'string' ? done : done(v)); return v; } catch (e) { toast((e as Error).message, true); } finally { set(null); } } };
}
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={ref} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }} aria-label={title} className="sheet m-0 ml-auto h-dvh max-h-none w-full max-w-xl overflow-y-auto rounded-none border-y-0 border-r-0 p-0">{open && <div className="p-5 sm:p-7"><div className="mb-5 flex items-start justify-between gap-4"><h2 className="text-[1.6rem]">{title}</h2><button className="btn btn-quiet -mr-2 -mt-1" aria-label="Close" onClick={onClose}><X size={22} /></button></div>{children}</div>}</dialog>;
}
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) { return <label className="block"><span className="mb-1 block font-semibold">{label}</span>{children}{hint && <span className="mt-1 block text-[.92rem] text-dim">{hint}</span>}</label>; }
export const Check = ({ checked, onChange, children, hint }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; hint?: string }) => <label className="flex items-start gap-3 py-1"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-[3px] size-5 shrink-0 accent-[var(--color-enamel)]" /><span>{children}{hint && <span className="block text-[.92rem] text-dim">{hint}</span>}</span></label>;
/** Two taps to delete: the button asks once before it acts. */
export function Delete({ label = 'Delete', confirm, onDelete, className = 'btn btn-quiet' }: { label?: string; confirm: string; onDelete: () => void; className?: string }) { const [sure, set] = useState(false); return sure ? <span className="inline-flex flex-wrap gap-2"><button className="btn border-bad" onClick={() => { set(false); onDelete(); }}>{confirm}</button><button className="btn btn-quiet" onClick={() => set(false)}>Keep it</button></span> : <button className={className} onClick={() => set(true)}>{label}</button>; }

/** Prints posting text safely: "## " lines are headings and "- " lines are bullets. */
export function Posting({ text }: { text: string }) {
  const out: ReactNode[] = []; let items: string[] = [];
  const flush = () => { if (items.length) out.push(<ul key={out.length}>{items.map((t, i) => <li key={i}>{t}</li>)}</ul>); items = []; };
  for (const l of text.split('\n')) { if (l.startsWith('- ')) { items.push(l.slice(2)); continue; } flush(); if (l.startsWith('## ')) out.push(<h4 key={out.length}>{l.slice(3)}</h4>); else if (l.trim()) out.push(<p key={out.length}>{l}</p>); }
  flush(); return <div className="posting max-w-[70ch] break-words">{out}</div>;
}
