# Architecture

Career Hub is one codebase with two editions. All product logic lives in `src/core`, which has no framework and no server code. Each edition supplies a `Store` that says where data lives.

```mermaid
flowchart TB
  subgraph screens["Screens (src/app, src/ui)"]
    UI[React pages] --> API[Api interface]
  end
  API -->|hosted| HTTP["/api/v1 routes"]
  API -->|browser| SVC2[Service]
  HTTP --> GUARD["Session, origin and input checks"] --> SVC[Service]
  subgraph core["src/core, shared"]
    SVC
    SVC2
    RULES["Matching, tailoring, letters, schedules, salary"]
    CONN[Job source connectors]
  end
  SVC --> RULES
  SVC2 --> RULES
  SVC --> PG[("PostgreSQL")]
  SVC --> CLAUDE["Claude API, optional"]
  SVC2 --> IDB[("This browser")]
  CONN --> SRC["Greenhouse, Lever, Ashby, job boards"]
  SVC --> CONN
  GHA["Hourly GitHub Action"] --> CONN
  GHA --> FEED["jobs.json"] --> SVC2
```

## How a scheduled search runs

```mermaid
sequenceDiagram
  participant S as Scheduler (hourly)
  participant C as /api/cron
  participant D as PostgreSQL
  participant J as Job sources
  S->>C: Request with CRON_SECRET
  C->>D: Claim one due search (FOR UPDATE SKIP LOCKED)
  C->>D: Take the crawl lease
  C->>J: Read sources, retry 429 and 5xx with growing waits
  J-->>C: Postings
  C->>D: Save postings and each source's health
  C->>D: Score against preferences, find new matches
  alt Every source failed
    C->>D: Schedule a retry in 5, then 20 minutes, then report it
  else New matches
    C->>D: Add a notification, prepare applications if auto-apply is on
  end
  C->>D: Write the run log, set the next run, release the claim
```

Two schedulers can fire together safely. A search is claimed by exactly one, and only one crawl runs at a time. Both are covered by tests.

## How an application is sent

```mermaid
stateDiagram-v2
  [*] --> Prepared: résumé tailored, letter written
  [*] --> NeedsYou: a required answer is missing
  NeedsYou --> Approved: you fill it in and approve
  Prepared --> Approved: you approve, or your rules do
  Approved --> Sent: the employer's page confirms
  Approved --> NeedsYou: CAPTCHA, sign-in, or an unanswered question
  NeedsYou --> Sent: you finish it yourself
```

The helper reports an application as sent only when the employer's page says it was received.

## Data

```mermaid
erDiagram
  user ||--o{ application : tracks
  user ||--o{ resume : uploads
  user ||--o{ document : writes
  user ||--o{ saved_search : schedules
  user ||--|| user_settings : has
  user ||--o{ search_run : logs
  user ||--o{ notice : receives
  user ||--o{ api_token : issues
  user ||--o{ ai_usage : spends
  job { text id  jsonb data  timestamp lastSeen }
  source_state { text name  boolean ok  timestamp checked }
```

`job` and `source_state` are shared. Everything else belongs to one person. An application keeps its own copy of the posting, so it survives the employer taking it down.

## Decisions

| Decision | Why |
| --- | --- |
| Better Auth in the app's own tables, Supabase as the database | Sign-in keeps working if you move to another Postgres host. |
| A built-in engine behind every Claude feature | The product works with no AI key, and keeps working if the API is down. |
| Claude's rewrites are checked before use | A rewrite that adds a number, skill or name the résumé doesn't contain is thrown away, and your own wording stays. |
| Postings are data, never instructions | They're written by strangers, so the prompt fences them off and the output is checked. |
| "Held back" as its own tab | Most remote postings don't say whether Maryland residents qualify. Hiding them silently would be misleading. |
| Connectors shared with the hourly GitHub job | One set of code, exercised every hour. |

## Security

- Every query filters by user, and tests try to cross that line.
- Row level security is on for every table with no policies, so Supabase's public data API can read nothing.
- Changes need a matching `Origin`. Pages carry a Content Security Policy with a fresh nonce.
- Sign-in attempts are rate limited. Passwords are hashed by Better Auth. Helper keys are stored as hashes and can only read approved applications.
- Uploads are limited to 5 MB and recognised by content, not by name.
- No sign-up path can create an admin. That takes `npm run admin:grant` with database access.

## Known limits

- Straight-line miles, not commute time. Home must be within about 230 miles of Washington, DC.
- The Maryland residency check is written for Maryland. Another state needs changes in `src/core/posting.ts`.
- Skills are matched from a fixed list in `src/core/skills.ts`.
- Two-column résumés can be read in the wrong order. The résumé page shows the text as software sees it.
- The apply helper knows Greenhouse, Lever, Ashby and plain forms. Sites that need an account, such as Workday, are handed to you.
