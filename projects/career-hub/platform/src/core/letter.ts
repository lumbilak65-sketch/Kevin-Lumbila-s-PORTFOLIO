import type { InterviewPrep, Job } from './types.ts';
import { hasSkill, list, skillsIn } from './skills.ts';
import { parseResume } from './resume.ts';

const bulletsFor = (resume: string, wanted: string[], n: number) => parseResume(resume).sections.filter(s => s.kind === 'experience' || s.kind === 'projects').flatMap(s => s.lines).filter(l => l.bullet)
  .map(l => ({ t: l.text.replace(/\.$/, ''), v: wanted.filter(s => hasSkill(l.text, s)).length * 2 + (/\d/.test(l.text) ? 1 : 0) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, n).map(x => x.t);

/** A letter assembled from the résumé's own lines. Nothing in it is invented, so it may need a personal sentence. */
export function buildLetter(job: Job, resume: string, name: string): string {
  const wanted = skillsIn(`${job.title}\n${job.text}`), have = wanted.filter(s => hasSkill(resume, s)), proof = bulletsFor(resume, wanted, 3);
  return [
    `Dear ${job.company} hiring team,`,
    `I'm applying for the ${job.title} role.${have.length ? ` Your posting asks for ${list(have.slice(0, 4))}, and I've worked with ${have.length === 1 ? 'it' : have.length === 2 ? 'both' : 'all of them'}.` : ''}`,
    proof.length ? `A few examples from my work:\n${proof.map(p => `- ${p}`).join('\n')}` : '',
    `[Add a sentence on why ${job.company} interests you.]`,
    "I'd welcome the chance to talk about how I can help your team. Thank you for your time.",
    `Sincerely,\n${name || '[Your name]'}`,
  ].filter(Boolean).join('\n\n');
}
export const unfinished = (t: string) => /\[[^\]\n]{3,}\]/.exec(t)?.[0];

const BANK: Record<Job['family'], [string, string][]> = {
  support: [['A user says their computer is slow and they have a meeting in ten minutes. What do you do?', 'Shows how you triage under time pressure.'], ['Walk me through how you handle a ticket from first contact to closing it.', 'Checks your process and your notes.'], ['Tell me about a time you had to escalate. How did you decide?', 'They want to hear you know your limits.'], ['How do you explain a technical problem to someone who is frustrated?', 'Tests patience and plain language.']],
  cloud: [['A server stopped responding. What do you check, and in what order?', 'Looks for a method, not a lucky guess.'], ['How do you give someone access without giving them too much?', 'Checks least-privilege thinking.'], ['Tell me about something you automated. What did it save?', 'They want a real result.'], ['How would you find out why last month’s cloud bill went up?', 'Tests cost awareness.']],
  dev: [['Pick a project on your résumé and explain one decision you would change.', 'Shows you can judge your own work.'], ['How do you track down a bug you can’t reproduce?', 'Checks your method.'], ['Tell me about feedback on your code that you disagreed with.', 'Tests how you work with others.'], ['How do you decide when something is tested enough?', 'Looks for judgement about risk.']],
  recovery: [['Someone tells you they can’t pay and starts to get upset. What do you say?', 'Checks empathy and control of the call.'], ['How do you stay within the rules on a collections call?', 'They expect you to know the FDCPA basics.'], ['Tell me about a payment dispute you resolved.', 'Looks for fact-finding before blame.'], ['How do you keep going after a run of difficult calls?', 'Tests resilience.']],
  disaster: [['Several people need help at once and information is incomplete. How do you prioritise?', 'Checks triage under pressure.'], ['How would you test that a recovery plan works?', 'Looks for practice, not paperwork.'], ['Tell me about a time a process failed. What did you change?', 'They want a lesson that stuck.'], ['How do you document a case so someone else can pick it up?', 'Checks handover habits.']],
};
/** Interview practice from the posting's own skills and the résumé's own examples. */
export function buildInterview(job: Job, resume: string): InterviewPrep {
  const wanted = skillsIn(`${job.title}\n${job.text}`), have = wanted.filter(s => hasSkill(resume, s)), missing = wanted.filter(s => !have.includes(s)), proof = bulletsFor(resume, wanted, 6);
  const notes = (s: string) => proof.filter(p => hasSkill(p, s)).slice(0, 2);
  return {
    engine: 'built-in', focus: have.slice(0, 6),
    questions: [
      { q: `Why do you want to work at ${job.company}?`, why: 'Almost always asked. Name one thing from the posting that fits you.', notes: [] },
      ...have.slice(0, 3).map(s => ({ q: `Tell me about a time you used ${s}.`, why: 'The posting names it, and it’s on your résumé.', notes: notes(s) })),
      ...missing.slice(0, 2).map(s => ({ q: `How much experience do you have with ${s}?`, why: 'The posting names it, but your résumé doesn’t. Say so plainly, then name the closest thing you’ve used.', notes: [] })),
      ...BANK[job.family].map(([q, why]) => ({ q, why, notes: proof.slice(0, 1) })),
    ],
    ask: ['What would you want the person in this role to have done after 90 days?', 'What does a hard week look like on this team?', job.remote ? 'How does the team stay in touch when everyone is remote?' : 'How is the work split between on site and remote?', 'What happens next in the process?'],
  };
}
