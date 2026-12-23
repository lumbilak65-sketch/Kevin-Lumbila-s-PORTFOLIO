// The private side of Career Studio. Everything is encrypted with your passphrase (AES-256-GCM, key
// derived with PBKDF2) and kept in this browser's IndexedDB. No part of it is ever sent anywhere.
import { DEFAULT_SKILLS, DEFAULT_LETTER } from './words.js';

const ITERATIONS = 600000;
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = buf => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('career-studio', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('vault'); r.result.createObjectStore('files'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function store(names, mode, work) {
  const d = await db();
  try {
    return await new Promise((ok, no) => {
      const t = d.transaction(names, mode); let out;
      t.oncomplete = () => ok(out?.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error);
      out = work(t);
    });
  } finally { d.close(); }
}
const read = (name, key) => store([name], 'readonly', t => t.objectStore(name).get(key));

async function derive(pass, salt, iterations) {
  const raw = await crypto.subtle.importKey('raw', enc.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(key, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes) };
}
const unseal = (key, box) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv }, key, box.data);

const blank = () => ({ profile: {}, skills: [...DEFAULT_SKILLS], letter: DEFAULT_LETTER, qa: [], resumes: [], apps: [], backedUp: null });

export const vault = {
  state: null,      // decrypted contents while unlocked
  sample: false,    // true while the sample applicant is in use: memory only
  key: null, salt: null, iterations: ITERATIONS, rev: 0, queue: Promise.resolve(), files: new Map(),

  exists: async () => !!(await read('vault', 'main')),

  async create(pass) {
    this.lock();
    this.salt = crypto.getRandomValues(new Uint8Array(16));
    this.iterations = ITERATIONS;
    this.key = await derive(pass, this.salt, ITERATIONS);
    this.state = blank(); this.rev = (await read('vault', 'main'))?.rev || 0;
    await this.save();
    navigator.storage?.persist?.().catch(() => {});
  },

  async unlock(pass) {
    const rec = await read('vault', 'main');
    const key = await derive(pass, rec.salt, rec.iterations);
    let plain;
    try { plain = await unseal(key, rec.box); } catch { return false; }
    this.lock();
    Object.assign(this, { key, salt: rec.salt, iterations: rec.iterations, rev: rec.rev, state: { ...blank(), ...JSON.parse(dec.decode(plain)) } });
    return true;
  },

  lock() { Object.assign(this, { key: null, salt: null, state: null, sample: false, files: new Map() }); },

  /** Writes happen one at a time, and stop if another tab has saved something newer. */
  save() {
    if (this.sample || !this.key) return Promise.resolve();
    const { key, salt, iterations } = this, bytes = enc.encode(JSON.stringify(this.state));
    const job = this.queue.catch(() => {}).then(async () => {
      const now = await read('vault', 'main');
      if (now && now.rev !== this.rev) throw new Error('Your answers were changed in another tab. Reload this page to get the latest version.');
      const box = await seal(key, bytes), rev = this.rev + 1;
      await store(['vault'], 'readwrite', t => t.objectStore('vault').put({ version: 1, iterations, salt, box, rev }, 'main'));
      this.rev = rev;
    });
    this.queue = job;
    return job;
  },

  async addResume(file) {
    const bytes = await file.arrayBuffer();
    const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
    if (this.state.resumes.some(r => r.id === id)) return false;
    if (this.sample) this.files.set(id, bytes);
    else { const box = await seal(this.key, bytes); await store(['files'], 'readwrite', t => t.objectStore('files').put(box, id)); }
    this.state.resumes.push({ id, name: file.name, type: file.type || 'application/octet-stream', size: file.size, added: new Date().toISOString() });
    await this.save();
    return true;
  },

  async resumeBlob(r) {
    if (this.sample) { const b = this.files.get(r.id); return b && new Blob([b], { type: r.type }); }
    const box = await read('files', r.id);
    return box && new Blob([await unseal(this.key, box)], { type: r.type });
  },

  /** Take a résumé off the list. The file stays while an approved application still refers to it. */
  async removeResume(id) {
    this.state.resumes = this.state.resumes.filter(r => r.id !== id);
    await this.save(); await this.tidy();
  },
  async tidy() {
    if (this.sample) return;
    const keep = new Set([...this.state.resumes.map(r => r.id), ...this.state.apps.map(a => a.approved?.resume?.id).filter(Boolean)]);
    await store(['files'], 'readwrite', t => { const s = t.objectStore('files'), r = s.getAllKeys(); r.onsuccess = () => r.result.forEach(k => keep.has(k) || s.delete(k)); });
  },

  /** A backup is the encrypted records exactly as stored, so the file is useless without the passphrase. */
  async backup() {
    this.state.backedUp = new Date().toISOString(); await this.save();
    const rec = await read('vault', 'main');
    const keys = await store(['files'], 'readonly', t => t.objectStore('files').getAllKeys());
    const files = [];
    for (const k of keys) { const f = await read('files', k); files.push([k, b64(f.iv), b64(f.data)]); }
    return new Blob([JSON.stringify({ app: 'career-studio', version: 1, iterations: rec.iterations, salt: b64(rec.salt), box: [b64(rec.box.iv), b64(rec.box.data)], files })], { type: 'application/json' });
  },

  /** Replace this browser's vault with a backup, only after the passphrase has opened it. */
  async restore(text, pass) {
    let b; try { b = JSON.parse(text); } catch { b = null; }
    if (b?.app !== 'career-studio' || b.version !== 1) throw new Error("That file isn't a Career Studio backup.");
    const box = { iv: unb64(b.box[0]), data: unb64(b.box[1]).buffer }, salt = unb64(b.salt);
    const iterations = Math.min(Math.max(+b.iterations || 0, 100000), 5000000);
    try { await unseal(await derive(pass, salt, iterations), box); } catch { throw new Error("That passphrase doesn't open this backup."); }
    const rev = ((await read('vault', 'main'))?.rev || 0) + 1;
    await store(['vault', 'files'], 'readwrite', t => {
      t.objectStore('files').clear();
      for (const [k, iv, data] of b.files) t.objectStore('files').put({ iv: unb64(iv), data: unb64(data).buffer }, k);
      t.objectStore('vault').put({ version: 1, iterations, salt, box, rev }, 'main');
    });
    return this.unlock(pass);
  },

  async erase() {
    await this.queue.catch(() => {});
    await store(['vault', 'files'], 'readwrite', t => { t.objectStore('files').clear(); t.objectStore('vault').clear(); });
    this.lock();
  },

  async useSample() {
    this.lock();
    const s = blank();
    s.profile = { first: 'Jordan', last: 'Sample', email: 'jordan@example.com', phone: '555-0100', city: 'Silver Spring, MD', website: 'https://example.com', authorized: 'Yes', sponsor: 'No', start: 'Two weeks after an offer' };
    s.qa = [{ id: 'q1', q: 'How many years of IT support experience do you have?', a: '3' }];
    s.letter = DEFAULT_LETTER.replace(/\[.*\]/, 'In my last role I looked after laptops, accounts and access for an office of 70 people.');
    this.state = s; this.sample = true;
    await this.addResume(new File(['Jordan Sample\nSample resume for trying out Career Studio.\n'], 'Jordan-Sample-resume.txt', { type: 'text/plain' }));
  },
};
