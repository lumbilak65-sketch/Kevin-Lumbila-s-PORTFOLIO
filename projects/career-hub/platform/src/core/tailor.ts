import type { Job, ResumeDoc, ResumeLine, ResumeSection, Tailored } from './types.ts';
import { ALL_SKILLS, hasSkill, skillsIn, list } from './skills.ts';
import { parseResume, resumeToText } from './resume.ts';

const COMMON = new Set('about above across after again also been being both could each from have into more most other over same some such than that their them then there these they this those through under very what when where which while will with would your years experience work working team role ability strong including position candidate'.split(' '));
const words = (s: string) => (s.toLowerCase().match(/[a-z][a-z+#.]{3,}/g) || []).map(w => w.replace(/(ing|ed|es|s)$/, '')).filter(w => !COMMON.has(w));

function relevance(job: Job) {
  const wanted = skillsIn(`${job.title}\n${job.text}`), freq = new Map<string, number>();
  for (const w of words(job.text)) freq.set(w, (freq.get(w) || 0) + 1);
  return { wanted, score: (t: string) => wanted.filter(s => hasSkill(t, s)).length * 4 + [...new Set(words(t))].reduce((n, w) => n + Math.min(2, freq.get(w) || 0) * .5, 0) + (/\d%|\b\d{2,}/.test(t) ? 5 : 0) }; // results with numbers stay near the top
}
/** Moves the most relevant bullets up inside each role. Headings and dates stay where they are. */
function sortBullets(lines: ResumeLine[], score: (t: string) => number): { lines: ResumeLine[]; moved: number } {
  const out: ResumeLine[] = []; let moved = 0, run: ResumeLine[] = [];
  const flush = () => { const s = run.map((l, i) => ({ l, i, v: score(l.text) })).sort((a, b) => b.v - a.v || a.i - b.i); moved += s.filter((x, i) => x.i > i).length; out.push(...s.map(x => x.l)); run = []; };
  for (const l of lines) if (l.bullet) run.push(l); else { flush(); out.push(l); }
  flush();
  return { lines: out, moved };
}
/** Puts matching skills first inside each skills line, such as "Tools: Jira, ServiceNow". */
function sortSkillLine(t: string, wanted: string[]): string {
  const m = t.match(/^([^:]{2,40}:\s*)?(.+)$/)!, sep = /\s[|•·]\s/.test(m[2]) ? /\s*[|•·;]\s*/ : /,\s*(?![^(]*\))/;
  const items = m[2].split(sep).map(s => s.trim()).filter(Boolean);
  if (items.length < 3) return t;
  const end = /\.$/.test(items[items.length - 1]); if (end) items[items.length - 1] = items[items.length - 1].slice(0, -1);
  const hit = (s: string) => wanted.some(w => hasSkill(s, w));
  return (m[1] || '') + [...items.filter(hit), ...items.filter(s => !hit(s))].join(/\s[|•·]\s/.test(m[2]) ? ' • ' : ', ') + (end ? '.' : '');
}

const coverageOf = (text: string, wanted: string[]) => wanted.length ? Math.round(wanted.filter(s => hasSkill(text, s)).length / wanted.length * 100) : 100;

/** Tailors a résumé using only what is already in it: order and emphasis change, facts never do. */
export function tailorResume(resumeText: string, job: Job): Tailored {
  const doc = parseResume(resumeText), { wanted, score } = relevance(job), changes: string[] = [];
  const covered = wanted.filter(s => hasSkill(resumeText, s)), notOnResume = wanted.filter(s => !covered.includes(s));
  const sections: ResumeSection[] = doc.sections.map(s => {
    if (s.kind === 'skills') {
      const lines = s.lines.map(l => ({ ...l, text: sortSkillLine(l.text, wanted) }));
      const ranked = lines.map((l, i) => ({ l, i, v: covered.filter(w => hasSkill(l.text, w)).length })).sort((a, b) => b.v - a.v || a.i - b.i).map(x => x.l);
      if (resumeToText({ ...doc, sections: [s] }) !== resumeToText({ ...doc, sections: [{ ...s, lines: ranked }] })) changes.push('Moved the skills this posting names to the front of your skills list');
      return { ...s, lines: lines.every(l => l.bullet || /^[^:]{2,40}:/.test(l.text)) ? ranked : lines };
    }
    if (s.kind === 'experience' || s.kind === 'projects') {
      const r = sortBullets(s.lines, score);
      if (r.moved) changes.push(`Moved the ${r.moved} most relevant ${r.moved === 1 ? 'point' : 'points'} up in ${s.title.toLowerCase()}`);
      return { ...s, lines: r.lines };
    }
    return s;
  });
  if (covered.length >= 2) {
    const line = `Experience relevant to this ${job.title.replace(/\s*[(,|–—-].*$/, '')} role: ${list(covered.slice(0, 8))}.`, sum = sections.find(s => s.kind === 'summary');
    if (sum) { const i = sections.indexOf(sum); sections[i] = { ...sum, lines: [...sum.lines, { text: line, bullet: false }] }; }
    else sections.unshift({ title: 'Summary', kind: 'summary', lines: [{ text: line, bullet: false }] });
    changes.push('Added one line naming the skills you share with this posting');
  }
  const rank: ResumeSection['kind'][] = ['summary', 'skills', 'experience', 'projects', 'certifications', 'education', 'languages', 'other'];
  const ordered = sections.map((s, i) => ({ s, i })).sort((a, b) => rank.indexOf(a.s.kind) - rank.indexOf(b.s.kind) || a.i - b.i).map(x => x.s);
  if (ordered.some((s, i) => s !== sections[i])) changes.push('Put sections in the order hiring software expects');
  // Standard section names, because applicant tracking systems look for these words.
  const standard: Partial<Record<ResumeSection['kind'], string>> = { summary: 'Summary', skills: 'Skills', experience: 'Experience', projects: 'Projects', education: 'Education', certifications: 'Certifications', languages: 'Languages' };
  const out: ResumeDoc = { ...doc, sections: ordered.map(s => ({ ...s, title: /&|\band\b/i.test(s.title) ? s.title : standard[s.kind] ?? s.title })) };
  return { doc: out, changes, covered, notOnResume, coverage: { before: coverageOf(resumeText, wanted), after: coverageOf(resumeToText(out), wanted) }, engine: 'built-in' };
}

/** True when a rewritten line adds no number, skill or named thing that the original résumé doesn't contain. */
export function isFaithful(rewritten: string, source: string, resumeText: string): boolean {
  const nums = (s: string) => (s.match(/\d[\d,.]*%?/g) || []).map(n => n.replace(/[,.]$/g, '')), have = new Set(nums(source));
  if (nums(rewritten).some(n => !have.has(n))) return false;
  if (ALL_SKILLS.some(s => hasSkill(rewritten, s) && !hasSkill(resumeText, s))) return false;
  const low = resumeText.toLowerCase();
  // Capitalised words after the first must already be in the résumé: employers, products, places, certificates.
  return !(rewritten.slice(1).match(/\b[A-Z][\w+#.-]+/g) || []).some(w => !low.includes(w.toLowerCase().replace(/[.,]$/, '')));
}
