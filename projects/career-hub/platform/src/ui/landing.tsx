'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { HOSTED, ago, browser } from '@/client/api';
import type { Overview } from '@/core/stats';
import { FAMILY_ORDER } from '@/core/families';
import { LineMap } from './linemap';
import { Mark } from './shell';
import { Out } from './bits';

const EXAMPLE: Overview['line'] = [[14, 5, 4, 3, 1, 1], [9, 3, 2, 2, 0, 0], [4, 1, 0, 0, 0, 0], [3, 1, 1, 1, 0, 0], [2, 1, 1, 0, 0, 0]].map((stops, i) => ({ family: FAMILY_ORDER[i], stops }));
export function Landing() {
  const router = useRouter(), [built, setBuilt] = useState<string | null>(null);
  useEffect(() => { if (!HOSTED) void browser().then(b => b.feedInfo()).then(f => setBuilt(f.built), () => {}); }, []);
  const enter = async (sample: boolean) => { (await browser()).setSample(sample); router.push(sample ? '/overview' : '/resume'); };
  return <div className="mx-auto max-w-[76rem] px-5 lg:px-10"><header className="flex items-center justify-between py-6"><span className="sign flex items-center gap-2.5 text-[1.35rem] font-extrabold"><Mark size={34} />Career Hub</span>{HOSTED && <Link href="/sign-in" className="btn">Sign in</Link>}</header>
    <main id="main"><section className="pb-10 pt-10 lg:pt-16"><h1 className="max-w-[17ch] text-[clamp(2.7rem,1.6rem+4.6vw,5.1rem)] leading-[.98]">Every job search is a line with stops.</h1><p className="mt-5 max-w-[54ch] text-[1.2rem] text-dim">Career Hub finds postings that fit your rules, tells you why, tailors your résumé without making anything up, and shows how far each application has come.</p>
      <div className="mt-7 flex flex-wrap gap-3">{HOSTED ? <><Link href="/sign-up" className="btn btn-main">Create an account</Link><Link href="/sign-in" className="btn">Sign in</Link></> : <><button className="btn btn-main" onClick={() => void enter(false)}>Start my search</button><button className="btn" onClick={() => void enter(true)}>Look around with sample data</button></>}</div>{!HOSTED && <p className="mt-4 text-dim">Free, with no account. {built ? `Job sources were last checked ${ago(built)}.` : ''}</p>}</section>
      <section aria-label="Example"><LineMap line={EXAMPLE} link={false} /><p className="mt-3 text-dim">An example search. Yours fills in as you go.</p></section>
      <section className="grid gap-x-14 gap-y-9 py-16 md:grid-cols-2">{[['It explains every score', 'Distance, pay, experience, skills, and whether a remote job really takes Maryland residents. Each point has a reason you can read.'], ['It tailors, and never invents', 'Your most relevant work moves to the top of a clean PDF. Then Career Hub reads that PDF back, the way hiring software would, to check nothing was lost.'], ['It keeps looking', 'Searches run hourly, daily or weekly across employer career pages and job boards. If a source goes down, the log says so and the search tries again.'], ['It applies when you say so', 'Set a minimum match and a daily limit. A helper on your own computer fills in approved applications, and stops for you when a form needs a person.']].map(([t, b]) => <div key={t}><h2>{t}</h2><p className="mt-2 max-w-[52ch] text-dim">{b}</p></div>)}</section></main>
    <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-rule py-7 text-dim"><p>Designed and built by Kevin Lumbila</p><div className="flex gap-5"><Out className="inline-flex items-center gap-1 underline" href="https://lumbilak65-sketch.github.io/Kevin-Lumbila-s-PORTFOLIO/">Portfolio</Out><Out className="inline-flex items-center gap-1 underline" href="https://github.com/lumbilak65-sketch/Kevin-Lumbila-s-PORTFOLIO/tree/main/projects/career-hub">Source code</Out></div></footer></div>;
}
