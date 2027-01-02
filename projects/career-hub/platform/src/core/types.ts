export type Family = 'support' | 'cloud' | 'dev' | 'recovery' | 'disaster';
export type Stage = 'saved' | 'ready' | 'applied' | 'interview' | 'offer' | 'closed';
export type Cadence = 'hourly' | 'daily' | 'weekly';
/** What a remote posting says about Maryland residents. */
export type Residency = 'named' | 'nationwide' | 'unstated' | 'excluded';

export interface Pay { min: number; max: number; period: 'hour' | 'year'; yearly: number }

export interface Job {
  id: string; title: string; company: string; family: Family; places: string[]; remote: boolean;
  posted: string; url: string; source: string; form?: string; pay?: Pay; text: string;
  senior?: boolean; years?: number; clearance?: boolean; citizen?: boolean; publicTrust?: boolean;
  residency?: Residency; skills?: string[]; demo?: boolean;
}

export interface Prefs {
  home: string; nearMiles: number; maxMiles: number; families: Family[]; remoteOnly: Family[];
  minHourly: number; minYearly: number; strictResidency: boolean;
  excludeCitizenship: boolean; excludeClearance: boolean; hideSenior: boolean; maxYears: number;
  emailAlerts: boolean; alertScore: number;
}

export interface Reason { tone: 'good' | 'warn' | 'bad'; text: string }
export interface Match {
  score: number; verdict: 'show' | 'held' | 'excluded'; reasons: Reason[]; miles: number | null;
  have: string[]; missing: string[]; parts: { role: number; skills: number; place: number; pay: number; level: number };
}
export type MatchedJob = Job & { match: Match; stage?: Stage };

export interface JobQuery {
  q?: string; families?: Family[]; where?: 'any' | 'remote' | 'near'; miles?: number; minYearly?: number; payStated?: boolean;
  days?: number; source?: string; minScore?: number; view?: 'matches' | 'held' | 'excluded'; sort?: 'match' | 'newest' | 'pay' | 'distance'; page?: number;
}
export interface JobPage { jobs: MatchedJob[]; total: number; counts: { matches: number; held: number; excluded: number }; sources: string[]; page: number; pages: number }

export interface Application {
  id: string; jobId: string; job: Job; stage: Stage; position: number;
  notes: string; nextStep: string; due: string | null; createdAt: string; updatedAt: string; appliedAt: string | null;
  score: number; history: { stage: Stage; at: string }[]; packet?: Packet; demo?: boolean;
}

export interface Answers { first?: string; last?: string; email?: string; phone?: string; city?: string; linkedin?: string; github?: string; website?: string; authorized?: string; sponsor?: string; start?: string; pay?: string }
export interface Question { q: string; a: string }
export interface Profile { answers: Answers; questions: Question[]; about: string }

export interface ResumeLine { text: string; bullet: boolean }
export interface ResumeSection { title: string; kind: 'summary' | 'skills' | 'experience' | 'projects' | 'education' | 'certifications' | 'languages' | 'other'; lines: ResumeLine[] }
export interface ResumeDoc { name: string; contact: string[]; headline: string; sections: ResumeSection[] }
export interface Check { ok: boolean; label: string; fix?: string }
export interface ResumeReport { score: number; checks: Check[]; skills: string[]; words: number }
export interface Resume { id: string; name: string; text: string; primary: boolean; createdAt: string; report: ResumeReport; demo?: boolean }

export interface Tailored { doc: ResumeDoc; changes: string[]; covered: string[]; notOnResume: string[]; coverage: { before: number; after: number }; engine: 'built-in' | 'claude' }
export interface Packet {
  status: 'prepared' | 'approved' | 'submitted' | 'needs-you'; letter: string; resume: Tailored; answers: Answers; questions: Question[];
  preparedAt: string; approvedAt?: string; submittedAt?: string; note?: string;
}
export interface AutoApply { enabled: boolean; minScore: number; families: Family[]; dailyCap: number; submit: 'ask' | 'auto' }

export interface InterviewPrep { engine: 'built-in' | 'claude'; focus: string[]; questions: { q: string; why: string; notes: string[] }[]; ask: string[] }
export interface Doc { id: string; kind: 'letter' | 'interview'; jobId: string; title: string; body: string; prep?: InterviewPrep; engine: 'built-in' | 'claude'; createdAt: string; demo?: boolean }

export interface SavedSearch { id: string; name: string; cadence: Cadence; query: JobQuery; enabled: boolean; nextRunAt: string; lastRunAt: string | null; lastFound: number | null; seen: string[]; demo?: boolean }
export interface RunEvent { at: string; level: 'info' | 'warn' | 'error'; source?: string; message: string }
export interface Run { id: string; searchId: string | null; name: string; trigger: 'schedule' | 'manual'; status: 'running' | 'ok' | 'partial' | 'retrying' | 'failed'; attempt: number; startedAt: string; finishedAt: string | null; found: number; fresh: number; events: RunEvent[]; nextRetryAt?: string | null; demo?: boolean }
export interface SourceHealth { name: string; ok: boolean; checked: string | null; count: number; note?: string; needsKey?: boolean }

export interface Notice { id: string; kind: 'match' | 'run' | 'application' | 'system'; title: string; body: string; href?: string; read: boolean; at: string; demo?: boolean }

export interface Settings { prefs: Prefs; profile: Profile; auto: AutoApply }
export interface Records { applications: Application; resumes: Resume; documents: Doc; searches: SavedSearch; runs: Run; notices: Notice }
export type Kind = keyof Records;
export interface Review { engine: 'claude'; summary: string; strengths: string[]; gaps: string[]; verdict: 'strong' | 'possible' | 'weak' }

/** What the Claude integration offers. Every method may throw; callers fall back to the built-in engine. */
export interface Ai {
  letter(job: Job, resume: string, profile: Profile): Promise<string>;
  interview(job: Job, resume: string): Promise<InterviewPrep>;
  tailor(job: Job, resume: string, base: Tailored): Promise<Tailored>;
  review(job: Job, resume: string): Promise<Review>;
}
/** Where one person's data lives: Postgres in the hosted app, the browser in the GitHub Pages edition. */
export interface Store {
  edition: 'hosted' | 'browser'; ai?: Ai;
  jobs(): Promise<Job[]>; job(id: string): Promise<Job | null>; sources(): Promise<SourceHealth[]>;
  /** Checks the job sources now, or reuses a recent check. Throws when nothing could be read. */
  discover(log: (e: Omit<RunEvent, 'at'>) => void): Promise<{ failed: string[] }>;
  settings(): Promise<Settings>; saveSettings(s: Partial<Settings>): Promise<void>;
  list<K extends Kind>(kind: K): Promise<Records[K][]>; get<K extends Kind>(kind: K, id: string): Promise<Records[K] | null>;
  put<K extends Kind>(kind: K, rec: Records[K]): Promise<void>; del(kind: Kind, id: string): Promise<void>;
  /** Sends an email alert when the person asked for them and email is set up. */
  email?(subject: string, body: string): Promise<void>;
}
