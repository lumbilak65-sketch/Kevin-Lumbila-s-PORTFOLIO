import type { Application, Job, Notice, Resume, Run, SavedSearch, Settings, Stage } from '../core/types.ts';
import { DEFAULTS, DEFAULT_SEARCHES } from '../core/service.ts';
import { analyzeResume } from '../core/resume.ts';
import { matchJob } from '../core/match.ts';
import { buildPacket, DEFAULT_AUTO } from '../core/autoapply.ts';

const RESUME = `Jordan Sample
IT Support Specialist (Tier 1 / Tier 2)
Silver Spring, MD | (240) 555-0142 | jordan.sample@example.com | linkedin.com/in/jordan-sample
Summary
IT support specialist who resolves hardware, software and access problems for remote and office staff.
Experience
IT Support Technician, Northside Services    Oct 2023 - Sep 2026
• Set up laptops and phones for new hires and collected equipment from people leaving
• Resolved tickets in ServiceNow and Zendesk, meeting SLA targets on 88% of requests
• Reset accounts and managed access in Active Directory, Okta and Google Workspace
• Wrote knowledge base articles for the 20 most common requests
Shift Lead, Corner Kitchen    Aug 2021 - Oct 2023
• Trained 12 new team members and wrote the weekly schedule
• Handled payments, disputed payments and refunds
Projects
Cloud help desk on AWS
• Built a ticket intake form with Python, Lambda and Terraform
Skills
Support: Jira, Zendesk, ServiceNow, Okta, Active Directory, Remote Desktop
Systems: macOS, Windows, Jamf, Python, AWS, DNS, VPN
Education
Associate of Science, Computer Science
Languages
English, French, Spanish`;

/** A made-up applicant and made-up employers, so the product can be explored. Nothing here is saved. */
export function sampleData(now = Date.now()) {
  const ago = (d: number) => new Date(now - d * 864e5).toISOString(), day = (d: number) => new Date(now + d * 864e5).toISOString().slice(0, 10);
  const settings: Settings = { ...structuredClone(DEFAULTS), prefs: { ...DEFAULTS.prefs, strictResidency: false }, profile: { answers: { first: 'Jordan', last: 'Sample', email: 'jordan.sample@example.com', phone: '(240) 555-0142', city: 'Silver Spring, MD', authorized: 'Yes', sponsor: 'No', start: 'Two weeks after an offer' }, questions: [{ q: 'How did you hear about this job?', a: 'Online job search' }], about: '' } };
  const resume: Resume = { id: 'sample-resume', name: 'Jordan Sample resume.pdf', text: RESUME, primary: true, createdAt: ago(12), report: analyzeResume(RESUME), demo: true };
  const mk = (i: number, title: string, company: string, family: Job['family'], stage: Stage, days: number, pay: [number, number, 'hour' | 'year'], skills: string, o: Partial<Application> = {}): Application => {
    const path: Stage[] = ['saved', 'ready', 'applied', 'interview', 'offer'], upTo = stage === 'closed' ? 2 : path.indexOf(stage);
    const job: Job = { id: `sample-${i}`, title, company, family, places: i % 3 ? ['Remote, MD'] : ['Rockville, MD'], remote: !!(i % 3), residency: i % 3 ? 'named' : undefined, posted: ago(days + 1), url: 'https://example.com/', source: 'Sample', pay: { min: pay[0], max: pay[1], period: pay[2], yearly: pay[2] === 'hour' ? pay[1] * 2080 : pay[1] }, text: `This is a made-up posting.\n\n## What you would do\n- Work with ${skills}\n- Write clear documentation\n- Explain technical problems in plain language`, demo: true };
    const a: Application = { id: `sample-app-${i}`, jobId: job.id, job, stage, position: i, notes: '', nextStep: '', due: null, createdAt: ago(days), updatedAt: ago(days / 2), appliedAt: upTo >= 2 ? ago(days * .7) : null, score: matchJob(job, settings.prefs, RESUME).score, history: [...path.slice(0, upTo + 1).map((s, n) => ({ stage: s, at: ago(days - n * days / 6) })), ...(stage === 'closed' ? [{ stage, at: ago(1) }] : [])], demo: true, ...o };
    if (upTo >= 1) { a.packet = buildPacket(job, RESUME, settings.profile, DEFAULT_AUTO, new Date(now - days * 864e5)); if (upTo >= 2) a.packet.status = 'submitted'; }
    return a;
  };
  const applications = [
    mk(1, 'Help Desk Technician', 'Larkspur Clinics', 'support', 'interview', 11, [27, 33, 'hour'], 'ServiceNow, Active Directory and Windows', { nextStep: 'Second interview with the team lead', due: day(2) }),
    mk(2, 'Desktop Support Analyst', 'Tidewater Schools', 'support', 'applied', 8, [58000, 66000, 'year'], 'Jamf, Intune and macOS', { nextStep: 'Follow up by email', due: day(4) }),
    mk(3, 'Service Desk Specialist', 'Fernhill Credit Union', 'support', 'ready', 2, [26, 30, 'hour'], 'Zendesk, Okta and VPN'),
    mk(4, 'IT Support Specialist', 'Bramble Logistics', 'support', 'closed', 13, [55000, 62000, 'year'], 'Jira and Google Workspace', { notes: 'They hired from inside. Asked me to apply again in spring.' }),
    mk(5, 'Cloud Support Associate', 'Copperline Data', 'cloud', 'applied', 6, [64000, 78000, 'year'], 'AWS, Terraform and Python'),
    mk(6, 'Junior Systems Administrator', 'Halyard Health', 'cloud', 'saved', 1, [60000, 72000, 'year'], 'Windows Server, DNS and PowerShell'),
    mk(7, 'Junior Web Developer', 'Pennant Studio', 'dev', 'saved', 1, [56000, 68000, 'year'], 'JavaScript, React and Git'),
    mk(8, 'Debt Recovery Specialist', 'Mooring Financial', 'recovery', 'applied', 5, [25, 29, 'hour'], 'dispute resolution, negotiation and Salesforce'),
    mk(9, 'Disaster Recovery Analyst', 'Keystone Relief Services', 'disaster', 'ready', 3, [61000, 70000, 'year'], 'disaster recovery, backup and documentation'),
  ];
  const searches: SavedSearch[] = DEFAULT_SEARCHES.map((s, i) => ({ id: `sample-search-${i}`, ...s, enabled: true, nextRunAt: new Date(now + (i + 1) * 31 * 6e4).toISOString(), lastRunAt: ago(.03 * (i + 1)), lastFound: [14, 6, 2, 3][i], seen: [], demo: true }));
  const run = (i: number, status: Run['status'], h: number, events: Run['events'], n = 0): Run => ({ id: `sample-run-${i}`, searchId: 'sample-search-0', name: searches[i % 4].name, trigger: 'schedule', status, attempt: status === 'ok' && i === 2 ? 2 : 1, startedAt: ago(h / 24), finishedAt: new Date(now - h * 36e5 + 9000).toISOString(), found: 14 - i, fresh: n, events, demo: true });
  const at = (h: number, s = 0) => new Date(now - h * 36e5 + s * 1000).toISOString();
  const runs: Run[] = [
    run(0, 'ok', .7, [{ at: at(.7, 1), level: 'info', source: 'Greenhouse', message: '9 matching postings' }, { at: at(.7, 4), level: 'info', source: 'Lever', message: '12 matching postings' }, { at: at(.7, 9), level: 'info', message: '14 postings match, 2 new since the last run' }], 2),
    run(1, 'partial', 1.7, [{ at: at(1.7, 2), level: 'warn', source: 'Remotive', message: 'remotive.com answered 503. Trying again (2 of 3)' }, { at: at(1.7, 6), level: 'error', source: 'Remotive', message: 'Failed. remotive.com answered 503' }, { at: at(1.7, 9), level: 'info', message: '13 postings match, 0 new since the last run' }]),
    run(2, 'ok', 2.7, [{ at: at(2.9), level: 'error', message: 'None of the job sources could be read' }, { at: at(2.9), level: 'warn', message: 'Will try again in 5 minutes' }, { at: at(2.7), level: 'info', message: 'Attempt 2' }, { at: at(2.7, 8), level: 'info', message: '12 postings match, 1 new since the last run' }], 1),
  ];
  const notices: Notice[] = [
    { id: 'sn1', kind: 'match', title: '2 new matches for IT support and help desk', body: 'Open Jobs to see the newest first.', href: '/jobs', read: false, at: at(.7), demo: true },
    { id: 'sn2', kind: 'application', title: 'Interview with Larkspur Clinics in 2 days', body: 'Your practice questions are in Prepare.', href: '/prepare', read: false, at: at(5), demo: true },
  ];
  return { settings, resumes: [resume], applications, searches, runs, notices, documents: [] };
}
