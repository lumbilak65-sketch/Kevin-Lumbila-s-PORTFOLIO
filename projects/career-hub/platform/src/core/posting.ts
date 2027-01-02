// Reads facts out of job postings. Pure functions, no dependencies, no network.
import type { Job, Pay, Residency } from './types.ts';

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bull: '•', hellip: '…', eacute: 'é', middot: '·' };

export function decode(s: unknown): string {
  return String(s ?? '').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m: string, e: string) => {
    if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1);
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
  });
}

/** HTML to plain text the site can print safely. Lines starting "## " are headings, "- " are bullets. */
export function toText(html: unknown, max = 6000): string {
  let s = String(html ?? '');
  if (/&lt;\/?[a-z]/i.test(s)) s = decode(s);
  s = s
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/<h[1-6][^>]*>/gi, '\n\n## ')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|ul|ol|section|tr)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  s = decode(s)
    .replace(/[ \t\u00a0\u200b]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/^(##|-) *$/gm, '')
    .replace(/\n- *\n+(?=\S)/g, '\n- ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\n\n(?=- )/g, '\n')
    .trim();
  if (s.length <= max) return s;
  const cut = s.lastIndexOf('\n', max);
  return s.slice(0, cut > max * 0.6 ? cut : max).trimEnd() + '\n\n…';
}

const HOURS = 2080;
const num = (s: string) => { const n = parseFloat(s.replace(/,/g, '')); return Number.isFinite(n) ? n : null; };

/** Work out a pay range from numbers. Returns null when it does not look like a US wage or salary. */
export function payRange(lo: unknown, hi: unknown, period?: string | null): Pay | null {
  let min = Number(lo) || Number(hi) || 0, max = Number(hi) || min;
  if (!min) return null;
  if (min > max) [min, max] = [max, min];
  const p = /hour/i.test(period || '') || (!period && max < 250) ? 'hour' : 'year';
  if (p === 'hour' && (min < 7 || max > 250)) return null;
  if (p === 'year' && (min < 15000 || max > 900000)) return null;
  return { min, max, period: p, yearly: Math.round(p === 'hour' ? max * HOURS : max) };
}

/** Find a stated pay range inside a posting. Only ranges count, so "$2B raised" is never read as pay. */
export function payFromText(text: unknown): Pay | null {
  const re = /\$\s?(\d[\d,]*(?:\.\d+)?)\s?(k)?(?:\s?(?:USD|per hour|\/\s?h(?:ou)?r|an hour))?\s*(?:-|–|—|to|and)\s*(?:USD\s*)?\$?\s?(\d[\d,]*(?:\.\d+)?)\s?(k)?/gi;
  for (const m of String(text ?? '').matchAll(re)) {
    let a = num(m[1]), b = num(m[3]);
    if (a == null || b == null) continue;
    if (m[2] || m[4]) { if (a < 1000) a *= 1000; if (b < 1000) b *= 1000; }
    const r = payRange(a, b);
    if (r) return r;
  }
  return null;
}

const STATES = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' ').join('|');
const STATE_NAMES = 'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming';
const US = new RegExp(`\\b(United States|USA|U\\.S\\.A?\\.?|US)\\b|[,\\s(-](${STATES})(?=$|[\\s,;)/|-])|\\b(${STATE_NAMES}|San Francisco|Chicago|Boston|Seattle|Austin|Denver|Atlanta|Los Angeles|NYC)\\b`);
const ELSEWHERE = /\b(Canada|Toronto|Vancouver|Ontario|UK|United Kingdom|London|Ireland|Dublin|Germany|Berlin|Munich|France|Paris|Spain|Madrid|Barcelona|Portugal|Lisbon|Poland|Warsaw|Romania|Netherlands|Amsterdam|Sweden|Israel|Tel Aviv|India|Bangalore|Bengaluru|Hyderabad|Pune|Mumbai|Singapore|Japan|Tokyo|Korea|Seoul|China|Taiwan|Philippines|Manila|Australia|Sydney|Melbourne|New Zealand|Brazil|São Paulo|Mexico(?! City, MO)|Colombia|Argentina|Costa Rica|EMEA|APAC|LATAM|Europe|Africa|UAE|Dubai|Serbia|Ukraine|Turkey|Vietnam|Malaysia|Indonesia|Thailand)\b/i;

/** Sort a list of location strings into the places this board covers. */
export function placeOf(list: string[], remoteFlag = false) {
  const all = [...new Set(list.map(s => decode(s).trim()).filter(Boolean))];
  const newMexico = (s: string) => s.replace(/New Mexico/g, 'NM');
  const abroad = (s: string) => ELSEWHERE.test(newMexico(s)) && !/\b(United States|USA|US)\b/.test(s);
  const places = all.filter(s => !abroad(s));
  const remote = remoteFlag || places.some(s => /remote|anywhere|worldwide|distributed|flexible/i.test(s));
  const us = places.some(s => US.test(s)) || (remote && (!all.length || places.some(s => /^(\W*(fully )?remote\W*|anywhere.*|worldwide|global|flexible \/ remote|north america.*|americas?)$/i.test(s))));
  return { places, remote, us };
}

export function iso(d: string | number | null | undefined): string | null {
  if (d == null || d === '') return null;
  if (typeof d === 'number') d = d < 1e12 ? d * 1000 : d;
  else if (/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d)?(\.\d+)?$/.test(d)) d = d.replace(' ', 'T') + 'Z';
  const t = new Date(d);
  return isNaN(+t) ? null : t.toISOString();
}

/** Older than the limit, dated in the future, or not dated at all: none of these are shown. */
export function isFresh(posted: string | null | undefined, now: number, days: number) {
  const t = Date.parse(posted ?? '');
  return Number.isFinite(t) && t <= now + 36e5 * 14 && now - t <= days * 864e5;
}

const squash = (s: string) => s.toLowerCase().replace(/\b(inc|llc|corp|corporation|ltd|co)\b\.?/g, '').replace(/[^a-z0-9]+/g, '');
export const sameJob = (j: { company: string; title: string }) => squash(j.company) + '|' + squash(j.title);

const rank = (r?: Residency) => ['excluded', 'unstated', 'nationwide', 'named'].indexOf(r ?? 'excluded');

/** One entry per company and title. Employer boards win over aggregators; places are merged; the earliest date is kept. */
export function merge(jobs: Job[]): Job[] {
  const out = new Map<string, Job>();
  for (const j of [...jobs].sort((a, b) => (b.form ? 1 : 0) - (a.form ? 1 : 0))) {
    const k = sameJob(j), had = out.get(k);
    if (!had) { out.set(k, { ...j }); continue; }
    had.places = [...new Set([...had.places, ...j.places])];
    had.remote ||= j.remote; if (rank(j.residency) > rank(had.residency)) had.residency = j.residency; had.pay ||= j.pay;
    if (j.posted < had.posted) had.posted = j.posted;
  }
  return [...out.values()].sort((a, b) => b.posted.localeCompare(a.posted));
}

const sentences = (t: string) => t.split(/\n+|(?<=[.!?;])\s+(?=[A-Z“"(])/);
const SOFT = /\b(preferred|a plus|is a bonus|nice to have|desired|desirable|advantage|ideally)\b/i;
const NEGATED = /\b(no|not|without|never|isn't|aren't|doesn't|don't)\b[^.]{0,45}\b(require[ds]?|need(ed)?|necessary|citizen\w*|clearance)\b|regardless of|\bdiscriminat|\bequal opportunity|\bprotected\b/i;

/** Requirements that rule a role in or out. Each is read sentence by sentence from the posting's own words. */
export function requirements(title: string, text: string): Pick<Job, 'senior' | 'years' | 'clearance' | 'citizen' | 'publicTrust'> {
  const t = `${title}\n${text}`;
  const years = [...t.matchAll(/(\d{1,2})\s?(?:\+|or more|plus)?\s?(?:(?:-|–|to)\s?\d{1,2}\+?\s?)?(?:years|yrs)\b(?! old| ago| in business| of (?:age|history))/gi)].map(m => +m[1]).filter(n => n > 0 && n <= 15);
  const out: ReturnType<typeof requirements> = {
    senior: /\b(senior|sn?r\.?|staff|principal|lead|architect|iii|iv)\b/i.test(title) || undefined,
    years: years.length ? years[0] : undefined,
  };
  for (const s of sentences(t)) {
    if (NEGATED.test(s)) continue;
    if (/\b(TS\/SCI|top secret|secret clearance|security clearance|active clearance|(DoD|government|federal) clearance|polygraph)\b/i.test(s) && !SOFT.test(s)) out.clearance = true;
    if (/\bpublic trust\b/i.test(s)) out.publicTrust = true;
    if (/\b(U\.?S\.?A?|United States|American)\s+citizen(s|ship)?\b/i.test(s) && !SOFT.test(s)
      && !/permanent resident|green card|\bGC\b|lawful|asylee|refugee|work authori[sz]ation/i.test(s)
      && (/\b(must|requires?|required|only|need|mandatory|proof of)\b/i.test(s) || s.trim().length < 60)) out.citizen = true;
  }
  return out;
}

const CODES = new RegExp(`(?<![A-Za-z])(${STATES})(?![A-Za-z]|-\\d)`, 'g');
const NAMES = new RegExp(`\\b(${STATE_NAMES})\\b`, 'g');
const US_WIDE = /\banywhere (with)?in the (continental |contiguous )?(U\.?S\.?A?|United States|country)\b|\b(all|any) (of the )?(50|fifty) (U\.?S\.? )?states\b|\b(any|all) U\.?S\.? states?\b|\bnationwide\b|\b(reside|live|located|based|residing|living) (anywhere )?(with)?in the (continental |contiguous )?(U\.?S\.?A?|United States)\b/i;

/**
 * What a remote posting says about Maryland residents:
 * named (Maryland is listed), nationwide (says anywhere in the US), unstated, or excluded (a list of states without Maryland).
 */
export function residency(places: string[], text: string): Residency {
  const where = places.join(' ; ');
  if (/\bMaryland\b|, ?MD\b/.test(where)) return 'named';
  let found: Residency = 'unstated';
  for (const s of sentences(text)) {
    const named = new Set((s.match(NAMES) || []).map(x => x));
    const codes = new Set(s.match(CODES) || []);
    const listed = named.size + (codes.size >= 3 ? codes.size : 0);
    const md = named.has('Maryland') || (codes.size >= 3 && codes.has('MD')) || /, MD\b/.test(s);
    const office = /headquarter|\bHQ\b|our (main )?office|offices in|founded|based company/i.test(s);
    const rule = /\b(resid\w*|live|living|located|based|hir(e|ing)|eligible|following states|open to|available (in|to)|employ\w*|registered)\b/i.test(s);
    const pay = /\$|\b(salary|pay|compensation|wage|range)\b/i.test(s);
    if (md && !office) {
      if (/\b(not|unable|cannot|can't|except|exclud\w*|outside)\b/i.test(s) && !/not (limited|only)/i.test(s)) return 'excluded';
      found = 'named'; continue;
    }
    if (found !== 'named' && !pay && !office && rule && listed) {
      const negative = /\b(not|unable|cannot|can't|except|exclud\w*)\b/i.test(s);
      if (!negative && (listed >= 3 || /\b(must|required to|only|need to)\b/i.test(s))) return 'excluded';
    }
    if (found === 'unstated' && US_WIDE.test(s)) found = 'nationwide';
  }
  return found;
}
