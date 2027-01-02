import type { Job, Match, Prefs, Reason } from './types.ts';
import { FAMILIES } from './families.ts';
import { milesFrom } from './places.ts';
import { skillsIn, list } from './skills.ts';

export const DEFAULT_PREFS: Prefs = {
  home: 'Silver Spring, MD', nearMiles: 30, maxMiles: 50, families: ['support', 'cloud', 'dev', 'recovery', 'disaster'], remoteOnly: ['recovery', 'disaster'],
  minHourly: 25, minYearly: 50000, strictResidency: true, excludeCitizenship: true, excludeClearance: true, hideSenior: false, maxYears: 4,
  emailAlerts: false, alertScore: 75,
};

export const money = (n: number) => '$' + n.toLocaleString('en-US', { maximumFractionDigits: n % 1 ? 2 : 0, minimumFractionDigits: n % 1 ? 2 : 0 });
export const payText = (p?: { min: number; max: number; period: string } | null) => !p ? 'Pay not listed' : `${money(p.min)}${p.max > p.min ? ` to ${money(p.max)}` : ''} ${p.period === 'hour' ? 'an hour' : 'a year'}`;

/** Scores one posting against someone's preferences and the skills on their résumé. Every point has a stated reason. */
export function matchJob(job: Job, prefs: Prefs, resumeText = '', mySkills = resumeText ? skillsIn(resumeText) : []): Match {
  const reasons: Reason[] = [];
  const good = (text: string) => reasons.push({ tone: 'good', text }), warn = (text: string) => reasons.push({ tone: 'warn', text });
  let out = false, held = false;
  const bad = (text: string) => { reasons.push({ tone: 'bad', text }); out = true; };

  const miles = milesFrom(prefs.home, job.places);
  const order = prefs.families.indexOf(job.family);
  if (order < 0) bad(`${FAMILIES[job.family].name} is turned off in your preferences`);
  const role = order < 0 ? 0 : 25;

  let place = 0;
  const near = miles != null && miles <= prefs.maxMiles;
  if (near && !(prefs.remoteOnly.includes(job.family) && !job.remote)) {
    place = miles! <= prefs.nearMiles ? 20 : 12;
    (miles! <= prefs.nearMiles ? good : warn)(`${miles} miles from ${prefs.home.split(',')[0]}`);
  } else if (job.remote) {
    const r = job.residency ?? 'unstated';
    if (r === 'excluded') bad('Remote, but limited to states that leave out Maryland');
    else if (r === 'named') { place = 20; good('Remote, and names Maryland'); }
    else if (r === 'nationwide') { place = 18; good('Remote from anywhere in the US'); }
    else { place = 10; if (prefs.strictResidency) held = true; warn("Remote in the US, but doesn't say Maryland residents are accepted"); }
  } else if (prefs.remoteOnly.includes(job.family)) bad(`${FAMILIES[job.family].name} roles are remote only in your preferences`);
  else if (miles != null) bad(`${miles} miles away, past your ${prefs.maxMiles}-mile limit`);
  else bad(`On site in ${job.places[0] || 'a place the posting does not name'}, outside your area`);

  let pay = 5;
  if (job.pay) {
    const floor = job.pay.period === 'hour' ? prefs.minHourly : prefs.minYearly;
    if (job.pay.max < floor) { pay = 0; bad(`Pays up to ${money(job.pay.max)}, under your ${money(floor)} minimum`); }
    else if (job.pay.min < floor) { pay = 9; warn(`Pay starts at ${money(job.pay.min)}, under your ${money(floor)} minimum, and goes up to ${money(job.pay.max)}`); }
    else { pay = 15; good(payText(job.pay)); }
  } else warn('Pay not listed');

  const wanted = job.skills ?? skillsIn(`${job.title}\n${job.text}`), mine = new Set(mySkills);
  const have = wanted.filter(s => mine.has(s)), missing = wanted.filter(s => !mine.has(s));
  let skills = 15;
  if (resumeText && wanted.length) {
    // Short skill lists say less, so they pull the score toward the middle.
    const weight = Math.min(1, wanted.length / 6);
    skills = Math.round(30 * ((have.length / wanted.length) * weight + 0.5 * (1 - weight)));
    if (have.length) good(`Your résumé covers ${have.length} of ${wanted.length} named skills, including ${list(have.slice(0, 3))}`);
    else warn('None of the named skills are on your résumé');
  } else if (!resumeText) warn('Add a résumé to score skills');

  let level = 10;
  if (job.senior) { level -= 7; if (prefs.hideSenior) bad('Senior role'); else warn('Senior title'); }
  if (job.years != null && job.years > prefs.maxYears) { level -= Math.min(level, 2 + (job.years - prefs.maxYears)); warn(`Asks for ${job.years} or more years of experience`); }
  else if (job.years != null) good(`Asks for ${job.years} ${job.years === 1 ? 'year' : 'years'} of experience`);

  if (job.citizen) prefs.excludeCitizenship ? bad('Requires US citizenship') : warn('Requires US citizenship');
  if (job.clearance) prefs.excludeClearance ? bad('Requires a security clearance') : warn('Requires a security clearance');
  if (job.publicTrust) warn('Mentions a public trust background check');

  const score = out ? 0 : Math.max(0, Math.min(100, role + skills + place + pay + level));
  return { score, verdict: out ? 'excluded' : held ? 'held' : 'show', reasons, miles, have, missing, parts: { role, skills, place, pay, level } };
}
