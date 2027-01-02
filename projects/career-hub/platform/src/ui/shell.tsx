'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Bell, List, MagnifyingGlass } from '@phosphor-icons/react';
import { HOSTED, ago, api, browser, changed, me as loadMe, useData, type Me } from '@/client/api';
import { Sheet, Toasts } from './bits';
import { Palette } from './palette';

export const STOPS = [
  { href: '/overview', name: 'Overview' }, { href: '/jobs', name: 'Jobs' }, { href: '/pipeline', name: 'Pipeline' }, { href: '/apply', name: 'Apply' }, { href: '/prepare', name: 'Prepare' },
  { href: '/salary', name: 'Salary' }, { href: '/resume', name: 'Résumé' }, { href: '/automation', name: 'Automation' }, { href: '/settings', name: 'Settings' },
];
export const Mark = ({ size = 30 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden><path d="M2 46h24M38 18h24" stroke="#E8604A" strokeWidth="9" /><path d="M2 18h24" stroke="#2E93D1" strokeWidth="9" /><path d="M38 46h24" stroke="#1FA085" strokeWidth="9" /><circle cx="32" cy="32" r="17" fill="#0c1a1f" stroke="#F2E6C9" strokeWidth="8" /></svg>;

function Notices({ close }: { close: () => void }) {
  const d = useData(() => api.notices());
  useEffect(() => { if (d.data?.some(n => !n.read)) { const t = setTimeout(() => void api.readNotices().then(changed), 1500); return () => clearTimeout(t); } }, [d.data]);
  if (!d.data) return <p className="text-dim">{d.error ?? 'Loading'}</p>;
  if (!d.data.length) return <p className="text-dim">Nothing yet. New matches, sent applications and failed searches show up here.</p>;
  return <ul className="divide-y divide-rule">{d.data.map(n => { const body = <><span className="flex items-baseline justify-between gap-3"><strong className="font-semibold">{!n.read && <span className="mr-2 inline-block size-2.5 rounded-full bg-enamel align-middle"><span className="sr-only">New</span></span>}{n.title}</strong><span className="shrink-0 text-[.9rem] text-dim">{ago(n.at)}</span></span><span className="mt-1 block whitespace-pre-line text-dim">{n.body}</span></>; return <li key={n.id}>{n.href ? <Link href={n.href} onClick={close} className="block py-3.5 hover:bg-raise">{body}</Link> : <div className="py-3.5">{body}</div>}</li>; })}</ul>;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, ''), router = useRouter(), who = useData<Me>(loadMe);
  const [find, setFind] = useState(false), [bell, setBell] = useState(false), [more, setMore] = useState(false);
  const stops = who.data?.user?.role === 'admin' ? [...STOPS, { href: '/admin', name: 'Admin' }] : STOPS, at = stops.findIndex(s => path.startsWith(s.href));
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFind(v => !v); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  // The browser edition has no server, so due searches run while a tab is open.
  useEffect(() => { if (HOSTED) return; let on = true; const go = async () => { const b = await browser(); if (on && !b.isSample() && (await b.browserService.runDue()).length) changed(); }; void go().catch(() => {}); const t = setInterval(() => void go().catch(() => {}), 60_000); return () => { on = false; clearInterval(t); }; }, []);
  const main = useRef<HTMLElement>(null), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } main.current?.focus({ preventScroll: true }); scrollTo(0, 0); }, [path]);
  if (HOSTED && !who.data) return <main id="main" className="grid min-h-dvh place-items-center p-6">{who.error ? <div className="max-w-md"><h1 className="text-3xl">Career Hub can’t load</h1><p className="my-4 text-dim">{who.error}</p><button className="btn" onClick={() => void who.reload()}>Try again</button></div> : <span className="wait" role="status" aria-label="Loading"><Mark size={54} /></span>}</main>;
  const unread = who.data?.unread ?? 0, H = 44;
  return <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15rem_1fr]">
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-rule px-5 py-6 lg:flex">
      <Link href="/overview" className="sign mb-7 flex items-center gap-2.5 text-[1.35rem] font-extrabold"><Mark />Career Hub</Link>
      <nav aria-label="Main" className="relative">
        <div aria-hidden className="absolute left-[9px] w-[4px] rounded bg-rule" style={{ top: H / 2, height: H * (stops.length - 1) }} />
        {at >= 0 && <div aria-hidden className="train absolute left-0 z-10 grid w-[22px] place-items-center" style={{ height: H, transform: `translateY(${at * H}px)` }}><span className="size-[22px] rounded-full border-[6px] border-enamel bg-ground" /></div>}
        <ul>{stops.map((s, i) => <li key={s.href}><Link href={s.href} aria-current={i === at ? 'page' : undefined} className={`group relative flex items-center pl-9 text-[1.06rem] ${i === at ? 'font-bold text-ink' : 'text-dim hover:text-ink'}`} style={{ height: H }}><span aria-hidden className="absolute left-[5px] size-3 rounded-full border-[3px] border-edge bg-ground transition-colors group-hover:border-ink" />{s.name}</Link></li>)}</ul>
      </nav>
      <div className="mt-auto grid gap-1">
        <button className="btn btn-quiet justify-start" onClick={() => setFind(true)}><MagnifyingGlass size={19} />Find anything<kbd className="ml-auto font-sans text-[.85rem]">Ctrl K</kbd></button>
        <button className="btn btn-quiet justify-start" onClick={() => setBell(true)}><Bell size={19} weight={unread ? 'fill' : 'regular'} />Notifications{unread > 0 && <span className="ml-auto rounded-full bg-enamel px-2 font-bold text-onenamel">{unread}</span>}</button>
      </div>
    </aside>
    <div className="min-w-0">
      <div className="flex items-center justify-between border-b border-rule px-4 py-2.5 lg:hidden"><Link href="/overview" className="sign flex items-center gap-2 text-[1.2rem] font-extrabold"><Mark size={26} />Career Hub</Link><div className="flex"><button className="btn btn-quiet" aria-label="Find anything" onClick={() => setFind(true)}><MagnifyingGlass size={22} /></button><button className="btn btn-quiet relative" aria-label={`Notifications, ${unread} new`} onClick={() => setBell(true)}><Bell size={22} weight={unread ? 'fill' : 'regular'} />{unread > 0 && <span aria-hidden className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-enamel" />}</button></div></div>
      {who.data?.sample && <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-enamel px-4 py-2 text-onenamel lg:px-10"><p><strong>Sample data.</strong> The applicant, employers and run history are made up. Jobs are real postings. Nothing you do here is saved.</p><button className="font-bold underline underline-offset-4" onClick={async () => { (await browser()).setSample(false); changed(); router.push('/overview'); }}>Start my own</button></div>}
      <main id="main" ref={main} tabIndex={-1} className="mx-auto max-w-[78rem] px-4 pb-32 pt-7 outline-none lg:px-10 lg:pb-16 lg:pt-10">{children}</main>
    </div>
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-ground pb-[env(safe-area-inset-bottom)] lg:hidden">
      <div className="relative grid grid-cols-5 pt-2.5"><div aria-hidden className="absolute left-[10%] right-[10%] top-[19px] h-[4px] rounded bg-rule" />
        {at >= 0 && <div aria-hidden className="train absolute top-2.5 z-10 grid w-1/5 place-items-center" style={{ transform: `translateX(${Math.min(at, 4) * 100}%)` }}><span className="size-[22px] rounded-full border-[6px] border-enamel bg-ground" /></div>}
        {stops.slice(0, 4).map((s, i) => <Link key={s.href} href={s.href} aria-current={i === at ? 'page' : undefined} className={`grid justify-items-center gap-1 pb-2 text-[.86rem] ${i === at ? 'font-bold' : 'text-dim'}`}><span aria-hidden className="relative my-[5px] size-3 rounded-full border-[3px] border-edge bg-ground" />{s.name}</Link>)}
        <button onClick={() => setMore(true)} className={`grid justify-items-center gap-1 pb-2 text-[.86rem] ${at >= 4 ? 'font-bold' : 'text-dim'}`}>{at >= 4 ? <span aria-hidden className="my-[5px] size-3" /> : <span aria-hidden className="relative grid h-[22px] place-items-center bg-ground px-1"><List size={20} weight="bold" /></span>}{at >= 4 ? stops[at].name : 'More'}</button></div>
    </nav>
    <Sheet open={more} onClose={() => setMore(false)} title="More"><ul className="divide-y divide-rule">{stops.slice(4).map(s => <li key={s.href}><Link href={s.href} onClick={() => setMore(false)} className="sign block py-3.5 text-xl font-bold">{s.name}</Link></li>)}</ul></Sheet>
    <Sheet open={bell} onClose={() => setBell(false)} title="Notifications"><Notices close={() => setBell(false)} /></Sheet>
    <Palette open={find} onClose={() => setFind(false)} stops={stops} /><Toasts />
  </div>;
}
