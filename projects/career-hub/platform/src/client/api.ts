'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Api } from '../core/service.ts';
import type { Resume } from '../core/types.ts';
import { extractText } from '../core/extract.ts';

export const HOSTED = process.env.NEXT_PUBLIC_EDITION !== 'browser';
export interface Me { user: { id: string; name: string; email: string; role: string } | null; edition: 'hosted' | 'browser'; claude: boolean; email: boolean; unread: number; sample?: boolean }
export class SignedOut extends Error {}

export async function http<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const r = await fetch(`/api/v1/${path}`, { method, headers: body && !form ? { 'content-type': 'application/json' } : undefined, body: form ? body : body === undefined ? undefined : JSON.stringify(body) }).catch(() => { throw new Error("Career Hub can't be reached. Check your connection and try again."); });
  if (r.status === 401) { if (!location.pathname.startsWith('/sign')) location.assign(`/sign-in?next=${encodeURIComponent(location.pathname)}`); throw new SignedOut('Sign in to continue.'); }
  const v = await r.json().catch(() => ({ error: 'The server sent an answer that could not be read.' }));
  if (!r.ok) throw new Error(v.error ?? 'Something went wrong. Try again.');
  return v as T;
}
const e = encodeURIComponent, sub = (k: string, id: string, rest = '') => `${k}/${e(id)}${rest}`;
const remote = {
  overview: () => http('GET', 'overview'), jobs: q => http('GET', `jobs?f=${e(JSON.stringify(q))}`), job: id => http('GET', sub('jobs', id)), review: id => http('POST', sub('jobs', id, '/review'), {}), saveJob: id => http('POST', sub('jobs', id, '/save'), {}), prepare: id => http('POST', sub('jobs', id, '/prepare'), {}),
  applications: () => http('GET', 'applications'), updateApplication: (id, p) => http('PATCH', sub('applications', id), p), removeApplication: id => http('DELETE', sub('applications', id)), approve: (id, p) => http('POST', sub('applications', id, '/approve'), p), markSent: (id, p) => http('POST', sub('applications', id, '/sent'), p),
  resumes: () => http('GET', 'resumes'), addResume: () => { throw new Error('Use uploadResume'); }, primaryResume: id => http('POST', sub('resumes', id, '/primary'), {}), removeResume: id => http('DELETE', sub('resumes', id)),
  documents: () => http('GET', 'documents'), write: (kind, jobId) => http('POST', 'documents', { kind, jobId }), editDocument: (id, body) => http('PATCH', sub('documents', id), { body }), removeDocument: id => http('DELETE', sub('documents', id)),
  settings: () => http('GET', 'settings'), saveSettings: s => http('PUT', 'settings', s), searches: () => http('GET', 'searches'), saveSearch: s => http('POST', 'searches', s), removeSearch: id => http('DELETE', sub('searches', id)), runSearch: id => http('POST', sub('searches', id, '/run'), {}), runs: () => http('GET', 'runs'),
  sources: () => http('GET', 'sources'), salary: () => http('GET', 'salary'), autoApply: () => http('POST', 'auto', {}), notices: () => http('GET', 'notices'), readNotices: () => http('POST', 'notices', {}),
} as Api;

let local: Promise<typeof import('./browser-store.ts')> | null = null;
export const browser = () => (local ??= import('./browser-store.ts'));
/** One interface for both editions. Pages never need to know which one they run in. */
export const api: Api = HOSTED ? remote : new Proxy({} as Api, { get: (_, k: string) => async (...a: unknown[]) => ((await browser()).browserService as any)[k](...a) });
export async function me(): Promise<Me> {
  if (HOSTED) return http<Me>('GET', 'me');
  const b = await browser(); return { user: null, edition: 'browser', claude: false, email: false, unread: (await api.notices()).filter(n => !n.read).length, sample: b.isSample() };
}
export async function uploadResume(file: File): Promise<Resume> {
  if (HOSTED) { const f = new FormData(); f.set('file', file); return http('POST', 'resumes', f); }
  return api.addResume(file.name, await extractText(file.name, new Uint8Array(await file.arrayBuffer())));
}

const CHANGED = 'career-hub-changed';
export const changed = () => window.dispatchEvent(new Event(CHANGED));
/** Loads data, keeps the last good copy while refreshing, and reloads after any change in the app. */
export function useData<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [s, set] = useState<{ data: T | null; error: string | null; busy: boolean }>({ data: null, error: null, busy: true }), n = useRef(0), fn = useRef(load); fn.current = load;
  const reload = useCallback(() => { const mine = ++n.current; set(x => ({ ...x, busy: true })); return fn.current().then(data => { if (mine === n.current) set({ data, error: null, busy: false }); }, err => { if (mine === n.current && !(err instanceof SignedOut)) set(x => ({ ...x, error: err.message, busy: false })); }); }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void reload(); }, [reload, ...deps]);
  useEffect(() => { const h = () => void reload(); window.addEventListener(CHANGED, h); return () => window.removeEventListener(CHANGED, h); }, [reload]);
  return { ...s, reload, set: (data: T) => set({ data, error: null, busy: false }) };
}
export function download(name: string, data: BlobPart, type: string) { const u = URL.createObjectURL(new Blob([data], { type })), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
export const fileName = (s: string) => s.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
export const ago = (iso: string | null) => { if (!iso) return 'never'; const s = (Date.now() - Date.parse(iso)) / 1000, f = (n: number, u: string) => `${Math.round(n)} ${u}${Math.round(n) === 1 ? '' : 's'}`; const a = Math.abs(s), t = a < 60 ? 'a moment' : a < 3600 ? f(a / 60, 'minute') : a < 86400 ? f(a / 3600, 'hour') : f(a / 86400, 'day'); return s < 0 ? `in ${t}` : a < 60 ? 'just now' : `${t} ago`; };
