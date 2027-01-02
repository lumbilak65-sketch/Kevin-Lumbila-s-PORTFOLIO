// Loads the public job list that GitHub Actions rebuilds every hour, and filters it.
const FEED = 'https://raw.githubusercontent.com/lumbilak65-sketch/Kevin-Lumbila-s-PORTFOLIO/career-data/jobs.json';
export const DAY = 864e5;

export async function loadFeed() {
  const r = await fetch(FEED, { cache: 'no-cache' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const feed = await r.json(), now = Date.now();
  // Checked again here, so a job still leaves on time if the hourly run is late.
  feed.jobs = feed.jobs.filter(j => now - Date.parse(j.posted) <= feed.maxAgeDays * DAY && /^https:\/\//.test(j.url));
  // Career Hub's feed names job types differently, so they are mapped to the names used here.
  const AREAS = { support: 'IT support', cloud: 'Cloud and systems', dev: 'Web', recovery: 'Debt recovery', disaster: 'Disaster recovery' };
  for (const j of feed.jobs) if (j.family) { j.area = AREAS[j.family]; j.dmv = j.places.some(p => /, ?(MD|DC)\b|Maryland|District of Columbia|(Arlington|Alexandria|McLean|Reston|Herndon|Tysons|Vienna|Fairfax|Chantilly|Ashburn|Sterling), (VA|Virginia)/.test(p)); }
  return feed;
}

export const DEFAULT_FILTERS = { q: '', area: '', place: '', pay: '', senior: true, years: true, clearance: false, citizen: false };

export function passes(j, f) {
  if (f.area && j.area !== f.area) return false;
  if (f.place === 'remote' && !j.remote) return false;
  if (f.place === 'dmv' && !j.dmv) return false;
  if (f.place === 'either' && !j.dmv && !j.remote) return false;
  if (f.pay && !(j.pay && j.pay.yearly >= +f.pay)) return false;
  if (f.senior && j.senior) return false;
  if (f.years && j.years >= 5) return false;
  if (f.clearance && j.clearance) return false;
  if (f.citizen && j.citizen) return false;
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = `${j.title} ${j.company} ${j.places.join(' ')} ${j.text}`.toLowerCase();
  return words.every(w => hay.includes(w));
}

const midnight = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; };
export const dayKey = t => { const d = midnight(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/** Today and the seven days before it, newest first. */
export function week(now = Date.now()) {
  return Array.from({ length: 8 }, (_, i) => {
    const d = midnight(now); d.setDate(d.getDate() - i);
    return { key: dayKey(d), date: d, name: i === 0 ? 'Today' : i === 1 ? 'Yesterday' : d.toLocaleDateString('en-US', { weekday: 'long' }), short: i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' }) };
  });
}

export function ago(t, now = Date.now()) {
  const m = Math.max(0, Math.round((now - Date.parse(t)) / 6e4));
  if (m < 60) return m <= 1 ? 'just now' : `${m} minutes ago`;
  const hours = Math.round(m / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  const d = Math.round(hours / 24);
  return d === 1 ? '1 day ago' : `${d} days ago`;
}
export const longDate = t => new Date(t).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

export function payText(p) {
  if (!p) return null;
  const f = n => p.period === 'hour' ? '$' + (n % 1 ? n.toFixed(2) : n) : '$' + Math.round(n / 1000) + 'k';
  return (p.min === p.max || f(p.min) === f(p.max) ? f(p.max) : `${f(p.min)} to ${f(p.max)}`) + (p.period === 'hour' ? ' an hour' : ' a year');
}

export const placeText = j => {
  const real = j.places.filter(p => !/^(us|usa|united states|us only|anywhere|worldwide|remote.*|flexible.*)$/i.test(p));
  const list = real.slice(0, 2).join('; ') + (real.length > 2 ? ` and ${real.length - 2} more` : '');
  return j.remote ? (list ? `Remote, or ${list}` : 'Remote in the US') : list || 'United States';
};
