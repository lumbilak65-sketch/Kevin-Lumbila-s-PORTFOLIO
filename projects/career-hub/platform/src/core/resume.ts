import type { Check, ResumeDoc, ResumeReport, ResumeSection } from './types.ts';
import { skillsIn } from './skills.ts';

const HEADINGS: [ResumeSection['kind'], RegExp][] = [
  ['summary', /^(professional |career |executive )?(summary|profile|objective|about( me)?)$/i],
  ['skills', /^((technical|core|key|relevant|professional) )?(skills|competencies|technologies|tools)( (and|&) \w+)*$/i],
  ['experience', /^((professional|work|relevant|employment) )?(experience|history|employment)( history)?$/i],
  ['projects', /^((technical|personal|selected|key|cloud|it) )?projects?( experience)?$/i],
  ['education', /^education( (and|&) \w+)*$/i],
  ['certifications', /^(professional )?(certifications?|licenses?)( (and|&) \w+)*$/i],
  ['languages', /^(spoken )?languages?$/i],
  ['other', /^(awards|honors|volunteer\w*( experience)?|activities|interests|references|achievements|publications)$/i],
];
const BULLET = /^\s*(?:[•●▪◦‣■–*·]|-(?=\s)|\uf0b7|o(?=\s{2,}))\s*/;
const headingKind = (l: string) => { const t = l.replace(/[:_\-–—|]+$/, '').trim(); return t.length < 45 ? HEADINGS.find(([, r]) => r.test(t))?.[0] : undefined; };
export const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/, PHONE = /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/;

/** Splits résumé text into sections and lines. Wrapped bullet lines are joined back together. Nothing is dropped. */
export function parseResume(text: string): ResumeDoc {
  const lines = text.replace(/\r/g, '').split('\n').map(l => l.replace(/[ \t\u00a0]+/g, ' ').trim()).filter(l => l && !/(^|\s)page \d+ (of|\/) \d+$/i.test(l));
  const first = lines.findIndex(l => headingKind(l)), top = first < 0 ? lines.slice(0, 4) : lines.slice(0, first), rest = first < 0 ? lines.slice(4) : lines.slice(first);
  const name = top[0] ?? '', contact: string[] = [], extra: string[] = []; let headline = '';
  for (const l of top.slice(1)) {
    if (EMAIL.test(l) || PHONE.test(l) || /linkedin|github|https?:|www\.|\b[A-Z][a-z]+, [A-Z]{2}\b/.test(l)) contact.push(...l.split(/\s*[|•·]\s*/).filter(Boolean));
    else if (!headline && l.length < 140) headline = l; else extra.push(l);
  }
  const sections: ResumeSection[] = extra.length ? [{ title: 'Summary', kind: 'summary', lines: [{ text: extra.join(' '), bullet: false }] }] : [];
  let cur: ResumeSection | null = null;
  for (const raw of rest) {
    const kind = headingKind(raw);
    if (kind) { cur = { title: raw.replace(/[:]+$/, ''), kind, lines: [] }; sections.push(cur); continue; }
    cur ??= (sections.push({ title: 'Experience', kind: 'experience', lines: [] }), sections[sections.length - 1]);
    // In a skills section, a separator at the start of a line means the list wrapped. It isn't a new bullet.
    const prev = cur.lines[cur.lines.length - 1], labelled = (s: string) => /^[^:•|]{2,45}:\s/.test(s);
    const wrapped = !!prev && !prev.bullet && (/[•·|,]$/.test(prev.text) || /^[a-z(&]/.test(raw) || (cur.kind === 'skills' && labelled(prev.text) && !labelled(raw)));
    if (wrapped) { prev.text += ' ' + raw; continue; }
    const bullet = BULLET.test(raw), t = raw.replace(BULLET, '').trim();
    if (!t) continue;
    // A line that continues the bullet above it: starts lowercase, or the bullet stopped mid-sentence at full width.
    if (!bullet && prev && ((prev.bullet && (/^[a-z(&,]/.test(t) || (prev.text.length > 60 && !/[.!?)]$/.test(prev.text) && !/\b(19|20)\d\d\b/.test(t)))) || (cur.kind === 'summary'))) prev.text += ' ' + t;
    else cur.lines.push({ text: t, bullet });
  }
  return { name, contact, headline, sections };
}

export function resumeToText(d: ResumeDoc): string {
  return [d.name, d.headline, d.contact.join(' | '), ...d.sections.flatMap(s => ['', s.title, ...s.lines.map(l => (l.bullet ? '- ' : '') + l.text)])].filter((l, i) => l || i > 2).join('\n');
}

/** Checks what an applicant tracking system needs to read a résumé. Each check says how to fix it. */
export function analyzeResume(text: string): ResumeReport {
  const d = parseResume(text), words = (text.match(/\S+/g) || []).length, skills = skillsIn(text), kinds = new Set(d.sections.map(s => s.kind));
  const bullets = d.sections.filter(s => s.kind === 'experience' || s.kind === 'projects').flatMap(s => s.lines).filter(l => l.bullet);
  const numbers = bullets.filter(b => /\d/.test(b.text)).length, weak = bullets.filter(b => /^(responsible for|helped|worked on|duties|assisted)/i.test(b.text)).length;
  const checks: Check[] = [
    { ok: words > 80, label: 'Text can be read by software', fix: 'This looks like a scan or picture. Export it from Word or Google Docs as a PDF.' },
    { ok: EMAIL.test(text) && PHONE.test(text), label: 'Email and phone are found', fix: 'Put your email and phone number in the body of the page, not in a header or an image.' },
    { ok: kinds.has('experience'), label: 'Experience section has a standard name', fix: 'Title the section "Experience" so software can find it.' },
    { ok: kinds.has('skills'), label: 'Skills section has a standard name', fix: 'Add a section titled "Skills" and list tools by their full names.' },
    { ok: kinds.has('education') || d.sections.some(s => /education/i.test(s.title)), label: 'Education section has a standard name', fix: 'Add a section titled "Education".' },
    { ok: /\b(19|20)\d\d\b/.test(text), label: 'Jobs have dates', fix: 'Add start and end dates, such as Oct 2023 to Sep 2026.' },
    { ok: words >= 250 && words <= 1300, label: 'Length suits one to two pages', fix: words < 250 ? 'Add more about what you did in each role.' : 'Cut the oldest or least relevant details.' },
    { ok: bullets.length > 0 && numbers / bullets.length >= .25, label: 'Results include numbers', fix: `Only ${numbers} of ${bullets.length} bullets have a number. Add counts, times or percentages you can back up.` },
    { ok: bullets.length === 0 || weak / bullets.length < .25, label: 'Bullets start with what you did', fix: 'Open bullets with a verb such as "Resolved" or "Configured" instead of "Responsible for".' },
    { ok: skills.length >= 8, label: 'Names specific tools', fix: 'Name the systems you have used, such as ServiceNow or Active Directory.' },
  ];
  return { score: Math.round(checks.filter(c => c.ok).length / checks.length * 100), checks, skills, words };
}

/** Pulls contact details for the answers form. Only fills in what the résumé states. */
export function answersFrom(text: string) {
  const d = parseResume(text), proper = (s: string) => s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, c => c.toUpperCase()) : s, parts = proper(d.name).split(/\s+/).filter(Boolean), city = text.match(/\b([A-Z][a-z]+(?: [A-Z][a-z]+)*, (?:[A-Z]{2}|Maryland|Virginia))\b/)?.[1];
  const url = (r: RegExp) => { const m = text.match(r)?.[0]; return m && (/^http/.test(m) ? m : 'https://' + m); };
  return { first: parts[0], last: parts.slice(1).join(' ') || undefined, email: text.match(EMAIL)?.[0], phone: text.match(PHONE)?.[0]?.trim(), city, linkedin: url(/(https?:\/\/)?(www\.)?linkedin\.com\/in\/[\w-]+/i), github: url(/(https?:\/\/)?github\.com\/[\w-]+/i) };
}
