# Career Hub

Finds jobs that fit your rules, says why, tailors your résumé without making anything up, and tracks every application to an offer.

**Open it:** https://lumbilak65-sketch.github.io/Kevin-Lumbila-s-PORTFOLIO/projects/career-hub/

Choose "Look around with sample data" for a tour. The applicant is made up. The postings are real and refreshed every hour.

![Overview: one line for each kind of job, one stop for each stage](platform/docs/images/overview.webp)

## What it does

| | |
| --- | --- |
| **Discovers** | Reads 117 employer career sites on Greenhouse, Lever and Ashby, plus Himalayas, Jobicy, Remotive and Remote OK. USAJOBS and Adzuna turn on with free keys. |
| **Matches** | Scores distance, pay, skills and experience, with a reason for each point. Spots citizenship and clearance requirements, and whether a remote job accepts Maryland residents. |
| **Tailors** | Reorders your résumé for each posting, builds a clean PDF, then reads it back to confirm software can parse it. |
| **Applies** | Prepares strong matches within a daily limit. A helper on your computer submits approved ones and stops when a form needs a person. |
| **Tracks** | A drag-and-drop pipeline with notes, next steps and history. |
| **Prepares** | Interview practice and cover letters from the posting and your own experience. |
| **Automates** | Hourly, daily and weekly searches with logs, retries and source health. |

## Two editions, one codebase

| | Browser edition | Hosted edition |
| --- | --- | --- |
| Runs on | GitHub Pages, free | Vercel and Supabase, or any Node and Postgres host |
| Your data | Stays in your browser | PostgreSQL, behind a sign-in |
| Searches | Jobs refresh hourly, and your searches run while the site is open | Run on schedule while you're away |
| Claude | Not used | Optional |
| Admin and email alerts | No | Yes |

Neither needs Claude or ChatGPT to run.

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS, PostgreSQL, Prisma, Better Auth, Recharts, the Claude API, GitHub Actions, Vitest and Playwright.

## Find your way around

| | |
| --- | --- |
| [`platform/`](platform) | The application |
| [`platform/docs/ARCHITECTURE.md`](platform/docs/ARCHITECTURE.md) | Diagrams, decisions, security and known limits |
| [`platform/docs/DEPLOY.md`](platform/docs/DEPLOY.md) | Put the hosted edition online |
| [`platform/docs/APPLY-HELPER.md`](platform/docs/APPLY-HELPER.md) | Set up the apply helper |
| [`feed/`](feed) | The hourly job feed |
| [`classic/`](classic) | Career Studio, the earlier version. Encrypted data saved there still opens there. |

Everything else in this folder is the built browser edition. Don't edit it by hand. Run `npm run build:pages` in `platform` instead.

## Run it locally

```
cd platform
cp .env.example .env.local     # fill in the first three values
npm install
set -a; . ./.env.local; set +a
npm run db:migrate
npm run db:seed                # optional sample account
npm run dev
```

Tests: `npm test` needs a Postgres database in `TEST_DATABASE_URL`. `npm run test:e2e` runs the browser tests after `npm run build`.

To change which employers are read, edit `platform/sources.json`.
