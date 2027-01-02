import { describe, expect, it } from 'vitest';
import type { Job, MatchedJob } from '@/core/types';
import { familyOf } from '@/core/families';
import { payFromText, requirements, residency, toText, merge } from '@/core/posting';
import { milesFrom } from '@/core/places';
import { DEFAULT_PREFS, matchJob } from '@/core/match';
import { queryJobs } from '@/core/query';
import { nextRun, retryAt, withRetry, HttpError } from '@/core/schedule';
import { hasSkill, skillsIn } from '@/core/skills';
import { analyzeResume, answersFrom, parseResume } from '@/core/resume';
import { isFaithful, tailorResume } from '@/core/tailor';
import { resumePdf } from '@/core/pdf';
import { extractText } from '@/core/extract';
import { buildPacket, DEFAULT_AUTO, pickForAutoApply } from '@/core/autoapply';
import { salaryRows } from '@/core/salary';
import { overview } from '@/core/stats';
import { discover } from '@/core/sources';
import { RESUME } from './fixtures/resume';

const job = (o: Partial<Job> = {}): Job => ({ id: 'a', title: 'IT Support Specialist', company: 'Acme', family: 'support', places: ['Rockville, MD'], remote: false, posted: new Date().toISOString(), url: 'https://x.test/a', source: 'Lever', text: 'Use ServiceNow, Okta, Jamf and Intune. Troubleshoot Windows.', pay: { min: 30, max: 35, period: 'hour', yearly: 72800 }, ...o });
const profile = { answers: { first: 'Jordan', last: 'Sample', email: 'j@example.com', phone: '2405550142', authorized: 'Yes', sponsor: 'No' }, questions: [], about: '' };

describe('reading postings', () => {
  it('sorts titles into job families', () => {
    const cases: [string, string | null][] = [['Help Desk Technician', 'support'], ['Cloud Support Associate', 'cloud'], ['Junior Software Engineer', 'dev'], ['Debt Recovery Specialist', 'recovery'], ['Collections Representative', 'recovery'], ['Disaster Recovery Analyst', 'disaster'], ['Blood Collections Specialist', null], ['Data Collection Specialist', null], ['Pastry Chef', null], ['Senior Software Engineer', null], ['Addiction Recovery Specialist', null]];
    for (const [t, f] of cases) expect([t, familyOf(t)]).toEqual([t, f]);
  });
  it('spots citizenship and clearance rules only when they are required', () => {
    const c = (t: string) => { const r = requirements('IT Support', t); return [!!r.citizen, !!r.clearance]; };
    expect(c('Must be a U.S. citizen.')).toEqual([true, false]);
    expect(c('US Citizenship is required.')).toEqual([true, false]);
    expect(c('Must be a US citizen or permanent resident.')).toEqual([false, false]);
    expect(c('US citizenship is not required.')).toEqual([false, false]);
    expect(c('We hire regardless of race or United States citizenship.')).toEqual([false, false]);
    expect(c('Active Secret clearance required.')).toEqual([false, true]);
    expect(c('A security clearance is preferred.')).toEqual([false, false]);
    expect(c('No security clearance required.')).toEqual([false, false]);
  });
  it('tells whether a remote job accepts Maryland residents', () => {
    expect(residency(['United States'], 'Great team.')).toBe('unstated');
    expect(residency(['Remote, MD'], '')).toBe('named');
    expect(residency(['US'], 'You must reside in one of the following states: FL, GA, MD, OH, TX.')).toBe('named');
    expect(residency(['US'], 'We can hire in the following states: Texas, Florida, Georgia and Ohio.')).toBe('excluded');
    expect(residency(['US'], 'Candidates must live in Texas.')).toBe('excluded');
    expect(residency(['US'], 'Work from anywhere in the United States.')).toBe('nationwide');
    expect(residency(['US'], 'This role is not available to residents of Maryland or Colorado.')).toBe('excluded');
    expect(residency(['US'], 'Our headquarters are in Bethesda, Maryland.')).toBe('unstated');
    expect(residency(['US'], 'In California, Colorado and New York the salary range is $60,000 - $70,000.')).toBe('unstated');
    expect(residency(['US'], 'MD-102 certification. Jamf, Intune, AD, CO, ME')).not.toBe('named');
  });
  it('reads pay ranges and strips markup', () => {
    expect(payFromText('$28.50 - $32.00 per hour')).toMatchObject({ min: 28.5, max: 32, period: 'hour' });
    expect(payFromText('We raised $2 billion.')).toBeNull();
    expect(toText('<script>alert(1)</script><p onclick="x">Hi</p>')).toBe('Hi');
  });
  it('measures distance from home', () => {
    expect(milesFrom('Silver Spring, MD', ['McLean, VA'])).toBeLessThan(15);
    expect(milesFrom('Silver Spring, MD', ['Baltimore, Maryland, United States'])).toBeGreaterThan(20);
    expect(milesFrom('Silver Spring, MD', ['Hybrid - Reston, VA'])).toBeLessThan(30);
    expect(milesFrom('Silver Spring, MD', ['Seattle, WA'])).toBeNull();
  });
  it('merges the same job from two boards', () => {
    const m = merge([job({ source: 'Remotive', residency: 'unstated' }), job({ id: 'b', company: 'Acme, Inc.', form: 'lever', residency: 'named' })]);
    expect(m).toHaveLength(1); expect(m[0]).toMatchObject({ id: 'b', residency: 'named' });
  });
});

describe('matching', () => {
  it('scores a close, well paid, skilled match highly and explains it', () => {
    const m = matchJob(job(), DEFAULT_PREFS, RESUME);
    expect(m.verdict).toBe('show'); expect(m.score).toBeGreaterThan(75); expect(m.missing).toContain('Intune'); expect(m.have).toContain('Okta');
  });
  it('applies every rule', () => {
    const v = (o: Partial<Job>, p = {}) => matchJob(job(o), { ...DEFAULT_PREFS, ...p }, RESUME).verdict;
    expect(v({ pay: { min: 18, max: 21, period: 'hour', yearly: 43680 } })).toBe('excluded');
    expect(v({ pay: { min: 45000, max: 55000, period: 'year', yearly: 55000 } })).toBe('show');
    expect(v({ places: ['Philadelphia, PA'] })).toBe('excluded');
    expect(v({ citizen: true })).toBe('excluded'); expect(v({ clearance: true })).toBe('excluded');
    expect(v({ family: 'recovery', title: 'Collections Specialist' })).toBe('excluded');
    expect(v({ remote: true, places: ['US'], residency: 'unstated' })).toBe('held');
    expect(v({ remote: true, places: ['US'], residency: 'unstated' }, { strictResidency: false })).toBe('show');
    expect(v({ remote: true, places: ['US'], residency: 'named', family: 'recovery' })).toBe('show');
    expect(v({ remote: true, places: ['US'], residency: 'excluded' })).toBe('excluded');
  });
  it('finds skills by exact name', () => {
    expect(hasSkill('You will go far with our teams', 'Go')).toBe(false); expect(hasSkill('our teams', 'Teams')).toBe(false);
    expect(skillsIn('Azure Active Directory, K8s and JavaScript')).toEqual(expect.arrayContaining(['Entra ID', 'Kubernetes', 'JavaScript']));
    expect(skillsIn('JavaScript only')).not.toContain('Java');
  });
  it('searches with phrases, exclusions and filters', () => {
    const mk = (o: Partial<Job>): MatchedJob => { const j = job(o); return { ...j, match: matchJob(j, DEFAULT_PREFS, RESUME) }; };
    const all = [mk({ id: '1' }), mk({ id: '2', title: 'Service Desk Analyst', pay: undefined }), mk({ id: '3', citizen: true })];
    expect(queryJobs(all, {}).counts).toEqual({ matches: 2, held: 0, excluded: 1 });
    expect(queryJobs(all, { q: '"service desk"' }).jobs.map(j => j.id)).toEqual(['2']);
    expect(queryJobs(all, { q: '-desk' }).jobs.map(j => j.id)).toEqual(['1']);
    expect(queryJobs(all, { payStated: true }).total).toBe(1);
  });
});

describe('schedules and retries', () => {
  it('keeps its slot after missed runs', () => {
    const from = new Date('2027-01-01T09:00:00Z');
    expect(nextRun('hourly', from, new Date('2027-01-01T12:10:00Z')).toISOString()).toBe('2027-01-01T13:00:00.000Z');
    expect(nextRun('weekly', from, from).toISOString()).toBe('2027-01-08T09:00:00.000Z');
  });
  it('backs off, then gives up', () => {
    const n = new Date(0); expect(+retryAt(1, n)!).toBe(3e5); expect(+retryAt(2, n)!).toBe(12e5); expect(retryAt(3, n)).toBeNull();
  });
  it('retries server errors but not 404s', async () => {
    let n = 0; await expect(withRetry(async () => { if (++n < 3) throw new HttpError(503, 'x'); return 'ok'; }, { wait: 1 })).resolves.toBe('ok');
    n = 0; await expect(withRetry(async () => { n++; throw new HttpError(404, 'x'); }, { wait: 1 })).rejects.toThrow('404'); expect(n).toBe(1);
  });
  it('keeps the last known jobs when a source is down, and flags sources without keys', async () => {
    const prev = job({ source: 'Remotive' }), logs: string[] = [];
    const fake = (async (u: string) => u.includes('remoteok') ? Response.json([{ id: 1, position: 'Help Desk Technician', company: 'B', date: new Date().toISOString(), url: 'https://remoteok.com/1', location: 'USA', description: 'Open to anyone living in Maryland, Ohio or Texas.' }]) : new Response('', { status: 404 })) as unknown as typeof fetch;
    const r = await discover({ cfg: { maxAgeDays: 7, greenhouse: [], lever: [], ashby: [], himalayas: [], jobicy: [], minHoursBetween: {} }, previous: { jobs: [prev], sources: [] }, fetch: fake, log: (l, m) => logs.push(l + m), only: ['Remotive', 'Remote OK', 'USAJOBS'] });
    expect(r.jobs.map(j => j.company).sort()).toEqual(['Acme', 'B']); expect(r.failed).toEqual(['Remotive']);
    expect(r.jobs.find(j => j.company === 'B')!.residency).toBe('named');
    expect(r.sources.find(s => s.name === 'USAJOBS')!.needsKey).toBe(true); expect(logs.some(l => l.startsWith('error'))).toBe(true);
  });
});

describe('résumé', () => {
  it('reads sections, contact details and wrapped bullets', () => {
    const d = parseResume(RESUME);
    expect(d.name).toBe('Jordan Sample'); expect(d.sections.map(s => s.kind)).toEqual(['summary', 'experience', 'projects', 'skills', 'education', 'languages']);
    expect(d.sections[1].lines.find(l => l.text.includes('ServiceNow'))!.text).toMatch(/70 employees$/);
    expect(answersFrom(RESUME)).toMatchObject({ first: 'Jordan', last: 'Sample', city: 'Silver Spring, MD', linkedin: 'https://linkedin.com/in/jordan-sample' });
    expect(analyzeResume(RESUME).checks.find(c => c.label.startsWith('Email'))!.ok).toBe(true);
  });
  it('tailors without adding or losing a fact', () => {
    const t = tailorResume(RESUME, job()), before = parseResume(RESUME).sections.flatMap(s => s.lines.filter(l => l.bullet).map(l => l.text)).sort();
    expect(t.doc.sections.flatMap(s => s.lines.filter(l => l.bullet).map(l => l.text)).sort()).toEqual(before);
    expect(t.doc.sections.find(s => s.kind === 'experience')!.lines[1].text).toMatch(/Okta|ServiceNow/);
    expect(t.notOnResume).toEqual(['Intune', 'troubleshooting']); expect(JSON.stringify(t.doc)).not.toContain('Intune');
  });
  it('keeps both words of a combined heading', () => {
    const t = RESUME.replace('\nEducation\n', '\nCERTIFICATIONS & EDUCATION\n');
    expect(tailorResume(t, job()).doc.sections.map(s => s.title)).toContain('CERTIFICATIONS & EDUCATION'); expect(analyzeResume(t).checks.find(c => c.label.startsWith('Education'))!.ok).toBe(true);
  });
  it('handles page headers, wrapped skill lists and capitals, and stays on two pages', async () => {
    const long = `SAM SAMPLE • IT SUPPORT Page 1 of 2\nSAM SAMPLE\nJunior IT Support Specialist | AWS Certified\nSilver Spring, MD • 301-555-0142 • sam@example.com\nCORE COMPETENCIES\nIdentity & Access: Okta • SSO • Active Directory •\nSharePoint • Citrix\nCloud: AWS (IAM, Lambda, S3)\n· Python · Terraform\nEXPERIENCE\nTechnician | Acme — Oct 2023 – Sep 2026\n${Array.from({ length: 44 }, (_, i) => `• Resolved issue number ${i} for employees using ServiceNow and wrote clear notes so that the next person could follow every step without asking again.`).join('\n')}`;
    const d = parseResume(long); expect(d.name).toBe('SAM SAMPLE'); expect(d.headline).toBe('Junior IT Support Specialist | AWS Certified'); expect(answersFrom(long)).toMatchObject({ first: 'Sam', last: 'Sample' });
    expect(d.sections[0].lines.map(l => l.text)).toEqual(['Identity & Access: Okta • SSO • Active Directory • SharePoint • Citrix', 'Cloud: AWS (IAM, Lambda, S3) · Python · Terraform']);
    const { getDocumentProxy } = await import('unpdf'); expect((await getDocumentProxy(await resumePdf(d))).numPages).toBe(2);
  });
  it('rejects rewrites that invent things', () => {
    const src = 'Resolved tickets in Zendesk for 70 employees';
    expect(isFaithful('Resolved Zendesk tickets for 70 employees', src, RESUME)).toBe(true);
    expect(isFaithful('Resolved Zendesk tickets for 500 employees', src, RESUME)).toBe(false);
    expect(isFaithful('Resolved Intune tickets for 70 employees', src, RESUME)).toBe(false);
    expect(isFaithful('Resolved tickets at Google for 70 employees', src, RESUME)).toBe(false);
  });
  it('makes a PDF whose text survives being read back', async () => {
    const t = tailorResume(RESUME, job()), back = await extractText('r.pdf', await resumePdf(t.doc)), again = parseResume(back);
    expect(again.sections.map(s => s.kind)).toEqual(t.doc.sections.map(s => s.kind));
    expect(again.sections.map(s => s.lines.map(l => l.text).join(' '))).toEqual(t.doc.sections.map(s => s.lines.map(l => l.text).join(' ')));
    expect(skillsIn(back).sort()).toEqual(expect.arrayContaining(t.covered.sort()));
  });
});

describe('auto-apply', () => {
  const mj = (id: string, score: number, o: Partial<Job> = {}): MatchedJob => { const j = job({ id, company: id, ...o }); return { ...j, match: { ...matchJob(j, DEFAULT_PREFS, RESUME), score } }; };
  const on = { ...DEFAULT_AUTO, enabled: true, dailyCap: 2 };
  it('does nothing until turned on, then respects score and the daily limit', () => {
    const jobs = [mj('a', 80), mj('b', 95), mj('c', 90), mj('d', 40)];
    expect(pickForAutoApply(jobs, [], DEFAULT_AUTO)).toEqual([]);
    expect(pickForAutoApply(jobs, [], on).map(j => j.id)).toEqual(['b', 'c']);
  });
  it('only pre-approves when asked to and when nothing is missing', () => {
    expect(buildPacket(job(), RESUME, profile, on).status).toBe('prepared');
    expect(buildPacket(job(), RESUME, profile, { ...on, submit: 'auto' }).status).toBe('approved');
    const p = buildPacket(job(), RESUME, { ...profile, answers: { first: 'J' } }, { ...on, submit: 'auto' });
    expect(p.status).toBe('needs-you'); expect(p.note).toContain('visa sponsorship'); expect(p.letter).not.toMatch(/\[/);
  });
});

describe('numbers', () => {
  it('summarises pay and progress', () => {
    const jobs = [60, 70, 80, 90, 100].map((k, i) => job({ id: String(i), pay: { min: k * 1000, max: k * 1000, period: 'year', yearly: k * 1000 } }));
    expect(salaryRows(jobs, 75000)[0]).toMatchObject({ n: 5, mid: 80000, meets: .6, enough: true });
    const o = overview([], [{ id: '1', jobId: 'a', job: job(), stage: 'closed', history: [{ stage: 'applied', at: '' }, { stage: 'interview', at: '' }], createdAt: '', updatedAt: '', appliedAt: new Date().toISOString(), notes: '', nextStep: '', due: null, position: 0, score: 1 }]);
    expect(o.line[0].stops).toEqual([0, 1, 1, 1, 1, 0]); expect(o.replyRate).toBe(1);
  });
});
