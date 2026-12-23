// Pure helpers for the job feed. No dependencies, no network: everything here is unit tested.

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bull: '•', hellip: '…', eacute: 'é', middot: '·' };

export function decode(s) {
  return String(s ?? '').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1);
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
  });
}

/** HTML to plain text the site can print safely. Lines starting "## " are headings, "- " are bullets. */
export function toText(html, max = 6000) {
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
const num = s => { const n = parseFloat(s.replace(/,/g, '')); return Number.isFinite(n) ? n : null; };

/** Work out a pay range from numbers. Returns null when it does not look like a US wage or salary. */
export function payRange(min, max, period) {
  min = +min || +max || 0; max = +max || min;
  if (!min) return null;
  if (min > max) [min, max] = [max, min];
  const p = /hour/i.test(period || '') || (!period && max < 250) ? 'hour' : 'year';
  if (p === 'hour' && (min < 7 || max > 250)) return null;
  if (p === 'year' && (min < 15000 || max > 900000)) return null;
  return { min, max, period: p, yearly: Math.round(p === 'hour' ? max * HOURS : max) };
}

/** Find a stated pay range inside a posting. Only ranges count, so "$2B raised" is never read as pay. */
export function payFromText(text) {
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
const DMV = /\b(Washington,? D\.?C\.?|District of Columbia|Maryland|Northern Virginia|DMV)\b|, ?(MD|DC)\b|\b(Arlington|Alexandria|McLean|Mc Lean|Reston|Herndon|Tysons|Vienna|Fairfax|Chantilly|Ashburn|Sterling|Falls Church|Springfield|Leesburg|Manassas|Dulles),? (VA|Virginia)\b|\b(DC|MD)-|\bVA-(Arlington|Alexandria|McLean|Reston|Herndon|Fairfax|Chantilly|Tysons|Vienna|Ashburn|Sterling)/i;
const ELSEWHERE = /\b(Canada|Toronto|Vancouver|Ontario|UK|United Kingdom|London|Ireland|Dublin|Germany|Berlin|Munich|France|Paris|Spain|Madrid|Barcelona|Portugal|Lisbon|Poland|Warsaw|Romania|Netherlands|Amsterdam|Sweden|Israel|Tel Aviv|India|Bangalore|Bengaluru|Hyderabad|Pune|Mumbai|Singapore|Japan|Tokyo|Korea|Seoul|China|Taiwan|Philippines|Manila|Australia|Sydney|Melbourne|New Zealand|Brazil|São Paulo|Mexico(?! City, MO)|Colombia|Argentina|Costa Rica|EMEA|APAC|LATAM|Europe|Africa|UAE|Dubai|Serbia|Ukraine|Turkey|Vietnam|Malaysia|Indonesia|Thailand)\b/i;

/** Sort a list of location strings into the places this board covers. */
export function placeOf(list, remoteFlag = false) {
  const all = [...new Set(list.map(s => decode(s).trim()).filter(Boolean))];
  const newMexico = s => s.replace(/New Mexico/g, 'NM');
  const abroad = s => ELSEWHERE.test(newMexico(s)) && !/\b(United States|USA|US)\b/.test(s);
  const places = all.filter(s => !abroad(s));
  const remote = remoteFlag || places.some(s => /remote|anywhere|worldwide|distributed|flexible/i.test(s));
  const us = places.some(s => US.test(s)) || (remote && (!all.length || places.some(s => /^(\W*(fully )?remote\W*|anywhere.*|worldwide|global|flexible \/ remote|north america.*|americas?)$/i.test(s))));
  return { places, remote, dmv: places.some(s => DMV.test(s)), us };
}

export function areaOf(title, titles) {
  for (const [name, re] of Object.entries(titles)) if (new RegExp(re, 'i').test(title)) return name;
  return null;
}

/** Requirements that decide whether a role is worth opening. Each one is read from the posting's own words. */
export function requirements(title, text) {
  const t = `${title}\n${text}`;
  const years = [...t.matchAll(/(\d{1,2})\s?(?:\+|or more|plus)?\s?(?:(?:-|–|to)\s?\d{1,2}\+?\s?)?(?:years|yrs)\b(?! old| ago| in business| of (?:age|history))/gi)]
    .map(m => +m[1]).filter(n => n > 0 && n <= 15);
  return {
    senior: /\b(senior|sr\.?|staff|principal|lead|architect|iii|iv)\b/i.test(title) || undefined,
    years: years.length ? years[0] : undefined,
    clearance: /\b(TS\/SCI|top secret|secret clearance|security clearance|active clearance|public trust|polygraph)\b/i.test(t) || undefined,
    citizen: /\b(must be|requires?|required|only|proof of)\b[^.\n]{0,50}\b(U\.?S\.?|United States) (citizen|person)/i.test(t) || /\b(U\.?S\.?|United States) citizenship\b[^.\n]{0,30}\b(required|is a must)/i.test(t) || undefined,
  };
}

export function iso(d) {
  if (d == null || d === '') return null;
  if (typeof d === 'number') d = d < 1e12 ? d * 1000 : d;
  else if (/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d)?(\.\d+)?$/.test(d)) d = d.replace(' ', 'T') + 'Z';
  const t = new Date(d);
  return isNaN(t) ? null : t.toISOString();
}

/** Older than the limit, dated in the future, or not dated at all: none of these are shown. */
export function isFresh(posted, now, days) {
  const t = Date.parse(posted ?? '');
  return Number.isFinite(t) && t <= now + 36e5 * 14 && now - t <= days * 864e5;
}

const squash = s => s.toLowerCase().replace(/\b(inc|llc|corp|corporation|ltd|co)\b\.?/g, '').replace(/[^a-z0-9]+/g, '');
export const sameJob = j => squash(j.company) + '|' + squash(j.title);

/** One entry per company and title. Employer boards win over aggregators; places are merged; the earliest date is kept. */
export function merge(jobs) {
  const out = new Map();
  for (const j of [...jobs].sort((a, b) => (b.form ? 1 : 0) - (a.form ? 1 : 0))) {
    const k = sameJob(j), had = out.get(k);
    if (!had) { out.set(k, { ...j }); continue; }
    had.places = [...new Set([...had.places, ...j.places])];
    had.dmv ||= j.dmv; had.remote ||= j.remote; had.pay ||= j.pay;
    if (j.posted < had.posted) had.posted = j.posted;
  }
  return [...out.values()].sort((a, b) => b.posted.localeCompare(a.posted));
}
