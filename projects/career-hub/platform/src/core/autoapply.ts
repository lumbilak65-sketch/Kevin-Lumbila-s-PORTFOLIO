import type { Application, AutoApply, Job, MatchedJob, Packet, Profile } from './types.ts';
import { tailorResume } from './tailor.ts';
import { buildLetter } from './letter.ts';

export const DEFAULT_AUTO: AutoApply = { enabled: false, minScore: 75, families: ['support', 'cloud', 'dev', 'recovery', 'disaster'], dailyCap: 5, submit: 'ask' };
const NEEDED: [keyof Profile['answers'], string][] = [['first', 'first name'], ['last', 'last name'], ['email', 'email'], ['phone', 'phone'], ['authorized', 'work authorization'], ['sponsor', 'visa sponsorship']];
export const missingAnswers = (p: Profile) => NEEDED.filter(([k]) => !p.answers[k]?.trim()).map(([, n]) => n);

/** Which jobs auto-apply should prepare now: best first, within the daily cap, never the same job twice. */
export function pickForAutoApply(jobs: MatchedJob[], apps: Application[], rules: AutoApply, now = new Date()): MatchedJob[] {
  if (!rules.enabled) return [];
  const today = apps.filter(a => a.packet && now.getTime() - Date.parse(a.packet.preparedAt) < 864e5).length, room = Math.max(0, rules.dailyCap - today);
  const done = new Set(apps.map(a => a.jobId)), key = (j: { company: string; title: string }) => `${j.company}|${j.title}`.toLowerCase(), names = new Set(apps.map(a => key(a.job)));
  return jobs.filter(j => j.match.verdict === 'show' && j.match.score >= rules.minScore && rules.families.includes(j.family) && !done.has(j.id) && !names.has(key(j))).sort((a, b) => b.match.score - a.match.score).slice(0, room);
}

export function buildPacket(job: Job, resumeText: string, profile: Profile, rules: AutoApply, now = new Date()): Packet {
  // The placeholder sentence is removed here so nothing unfinished can ever be sent.
  const name = [profile.answers.first, profile.answers.last].filter(Boolean).join(' ');
  const letter = buildLetter(job, resumeText, name).replace(/\n*\[Add a sentence[^\]]*\]\n*/, profile.about.trim() ? `\n\n${profile.about.trim()}\n\n` : '\n\n');
  const lacks = missingAnswers(profile), auto = rules.enabled && rules.submit === 'auto' && !lacks.length;
  return { status: lacks.length ? 'needs-you' : auto ? 'approved' : 'prepared', approvedAt: auto ? now.toISOString() : undefined, letter, resume: tailorResume(resumeText, job), answers: profile.answers, questions: profile.questions, preparedAt: now.toISOString(), note: lacks.length ? `Add your ${lacks.join(', ')} in Settings first` : undefined };
}
