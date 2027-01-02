'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Field, Note } from './bits';
import { Mark } from './shell';

type Mode = 'in' | 'up' | 'forgot' | 'reset';
const COPY: Record<Mode, [string, string]> = { in: ['Sign in', 'Sign in'], up: ['Create your account', 'Create account'], forgot: ['Reset your password', 'Email me a link'], reset: ['Choose a new password', 'Save password'] };
/** Only ever sends people to a page inside this site. */
const nextPath = () => { const n = new URLSearchParams(location.search).get('next') ?? ''; return /^\/(?![/\\])[\w/-]*$/.test(n) ? n : '/overview'; };
export function AuthForm({ mode, social = [], email = false, open = true }: { mode: Mode; social?: string[]; email?: boolean; open?: boolean }) {
  const [f, set] = useState({ name: '', email: '', password: '' }), [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState(''), [title, button] = COPY[mode];
  useEffect(() => { if (mode === 'reset' && new URLSearchParams(location.search).has('error')) setError('That link has expired. Ask for a new one.'); }, [mode]);
  const post = async (path: string, body: unknown) => { const r = await fetch(`/api/auth/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null), v = await r?.json().catch(() => null); if (!r) throw new Error('Career Hub can’t be reached. Check your connection.'); if (!r.ok) throw new Error(r.status === 429 ? 'Too many tries. Wait a few minutes, then try again.' : v?.message ?? 'That didn’t work. Try again.'); return v; };
  const go = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setError(''); try {
    if (mode === 'in') { await post('sign-in/email', { email: f.email, password: f.password }); location.assign(nextPath()); return; }
    if (mode === 'up') { const r = await post('sign-up/email', f); if (r?.token) { location.assign('/resume'); return; } setDone('Check your email for a link to finish setting up your account.'); }
    if (mode === 'forgot') { await post('request-password-reset', { email: f.email, redirectTo: '/reset' }); setDone('If that email has an account, a reset link is on its way.'); }
    if (mode === 'reset') { await post('reset-password', { newPassword: f.password, token: new URLSearchParams(location.search).get('token') }); setDone('Password saved. You can sign in now.'); }
  } catch (x) { setError((x as Error).message); } setBusy(false); };
  return <main id="main" className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-5 py-10"><Link href="/" className="sign flex items-center gap-2.5 text-[1.3rem] font-extrabold"><Mark />Career Hub</Link><h1>{title}</h1>
    {error && <Note tone="bad">{error}</Note>}{done ? <><Note tone="good">{done}</Note><Link href="/sign-in" className="btn">Go to sign in</Link></> : mode === 'up' && !open ? <p>New accounts are closed on this server.</p> : mode === 'forgot' && !email ? <p>This server can’t send email, so it can’t send a reset link. Ask the person who runs it.</p> : <form onSubmit={go} className="grid gap-4">
      {mode === 'up' && <Field label="Name"><input required autoComplete="name" maxLength={100} className="field" value={f.name} onChange={e => set({ ...f, name: e.target.value })} /></Field>}
      {mode !== 'reset' && <Field label="Email"><input required type="email" autoComplete="email" className="field" value={f.email} onChange={e => set({ ...f, email: e.target.value })} /></Field>}
      {mode !== 'forgot' && <Field label={mode === 'reset' ? 'New password' : 'Password'} hint={mode === 'in' ? undefined : 'At least 10 characters. A few words in a row works well.'}><input required type="password" minLength={mode === 'in' ? undefined : 10} maxLength={128} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} className="field" value={f.password} onChange={e => set({ ...f, password: e.target.value })} /></Field>}
      <button className="btn btn-main" disabled={busy}>{busy ? 'One moment…' : button}</button></form>}
    {(mode === 'in' || (mode === 'up' && open)) && social.map(p => <button key={p} className="btn" onClick={async () => { try { const r = await post('sign-in/social', { provider: p, callbackURL: '/overview' }); if (r?.url) location.assign(r.url); } catch (x) { setError((x as Error).message); } }}>Continue with {p === 'github' ? 'GitHub' : 'Google'}</button>)}
    {mode === 'in' && <p className="text-dim">{open && <>New here? <Link className="text-ink underline" href="/sign-up">Create an account</Link>. </>}<Link className="text-ink underline" href="/forgot">Forgot your password?</Link></p>}{mode === 'up' && <p className="text-dim">Have an account? <Link className="text-ink underline" href="/sign-in">Sign in</Link></p>}</main>;
}
