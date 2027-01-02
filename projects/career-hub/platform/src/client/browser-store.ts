// The GitHub Pages edition: the same service as the hosted app, with this browser as its database.
import type { Job, Kind, Records, Settings, SourceHealth, Store } from '../core/types.ts';
import { DEFAULTS, DEFAULT_SEARCHES, createService } from '../core/service.ts';
import { familyOf } from '../core/families.ts';
import { requirements, residency } from '../core/posting.ts';
import { skillsIn } from '../core/skills.ts';
import { sampleData } from './sample.ts';

const FEED = 'https://raw.githubusercontent.com/lumbilak65-sketch/Kevin-Lumbila-s-PORTFOLIO/career-data/jobs.json';
type Data = { [K in Kind]: Records[K][] } & { settings: Settings };
const idb = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('career-hub', 1); r.onupgradeneeded = () => r.result.createObjectStore('data'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function disk<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest): Promise<T> { const d = await idb(); try { return await new Promise<T>((ok, no) => { const t = d.transaction('data', mode), r = work(t.objectStore('data')); t.oncomplete = () => ok(r.result as T); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } }

const empty = (): Data => ({ settings: structuredClone(DEFAULTS), applications: [], resumes: [], documents: [], runs: [], notices: [], searches: DEFAULT_SEARCHES.map(s => ({ id: crypto.randomUUID(), ...s, enabled: true, nextRunAt: new Date().toISOString(), lastRunAt: null, lastFound: null, seen: [] })) });
export const isSample = () => { try { return sessionStorage.getItem('career-hub-sample') === '1'; } catch { return false; } };
export const setSample = (on: boolean) => { try { on ? sessionStorage.setItem('career-hub-sample', '1') : sessionStorage.removeItem('career-hub-sample'); } catch { /* private window */ } };

interface Feed { version: number; built: string; sources: SourceHealth[]; jobs: (Job & { area?: string })[] }
let feed: Promise<Feed> | null = null;
/** The hourly GitHub job publishes this file. Postings from the older format are read with the same rules. */
function loadFeed(force = false): Promise<Feed> {
  if (force || !feed) {
    feed = fetch(`${FEED}?t=${Math.floor(Date.now() / 3e5)}`, { cache: force ? 'reload' : 'default' }).then(async r => {
      if (!r.ok) throw new Error(`The job feed answered ${r.status}`);
      const f = await r.json() as Feed;
      f.jobs = f.jobs.flatMap(j => { const family = j.family ?? familyOf(j.title); return family ? [{ ...j, family, ...(f.version < 2 ? { clearance: undefined, citizen: undefined, ...requirements(j.title, j.text), residency: j.remote ? residency(j.places, j.text) : undefined } : {}), skills: j.skills ?? skillsIn(`${j.title}\n${j.text}`) }] : []; });
      return f;
    });
    feed.catch(() => { feed = null; });
  }
  return feed;
}
export const feedInfo = () => loadFeed().then(f => ({ built: f.built }));

let data: Promise<Data> | null = null, loadedSample: boolean | null = null;
const load = () => { const s = isSample(); if (!data || loadedSample !== s) { loadedSample = s; data = s ? Promise.resolve({ ...empty(), ...sampleData() }) : disk<Data | undefined>('readonly', o => o.get('main')).then(d => d ? { ...empty(), ...d } : empty()); } return data; };
let queue = Promise.resolve();
const save = (): Promise<void> => {
  if (isSample()) return Promise.resolve();
  const d = data!;
  queue = queue.catch(() => {}).then(async () => { const v = await d; await disk('readwrite', s => s.put(v, 'main')); });
  return queue;
};
const trim: Partial<Record<Kind, number>> = { runs: 60, notices: 80 };

const store: Store = {
  edition: 'browser',
  jobs: async () => (await loadFeed()).jobs, job: async id => (await loadFeed()).jobs.find(j => j.id === id) ?? null,
  sources: async () => (await loadFeed()).sources,
  async discover(log) {
    const f = await loadFeed(true), failed = f.sources.filter(s => !s.ok && !s.needsKey).map(s => s.name);
    log({ level: 'info', message: `Read the feed GitHub published at ${new Date(f.built).toLocaleString()}` });
    for (const s of f.sources) if (!s.needsKey) log({ level: s.ok ? 'info' : 'warn', source: s.name, message: s.ok ? `${s.count} postings` : s.note ?? 'Did not answer' });
    return { failed };
  },
  settings: async () => structuredClone({ ...DEFAULTS, ...(await load()).settings }), async saveSettings(s) { const d = await load(); d.settings = { ...d.settings, ...Object.fromEntries(Object.entries(s).filter(([, v]) => v)) }; await save(); },
  async list(k) { return structuredClone((await load())[k]) as never; }, async get(k, id) { return structuredClone((await load())[k].find(x => x.id === id) ?? null) as never; },
  async put(k, rec) { const d = await load(), a = d[k] as { id: string }[], i = a.findIndex(x => x.id === rec.id); if (i < 0) a.unshift(structuredClone(rec)); else a[i] = structuredClone(rec); if (trim[k]) a.length = Math.min(a.length, trim[k]!); await save(); },
  async del(k, id) { const d = await load(); (d[k] as { id: string }[]) = (d[k] as { id: string }[]).filter(x => x.id !== id); await save(); },
};
export const browserService = createService(store);
export const exportAll = async () => structuredClone(await load());
export async function importAll(text: string) { const v = JSON.parse(text) as Data; if (!v || !v.settings?.prefs || !Array.isArray(v.applications)) throw new Error("That file isn't a Career Hub backup."); data = Promise.resolve({ ...empty(), ...v }); await save(); }
export async function eraseAll() { data = Promise.resolve(empty()); await save(); }
