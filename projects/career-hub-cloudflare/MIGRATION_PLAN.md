# Career Hub — Cloudflare migration

## Goal
Move Career Studio out of its ChatGPT-hosted runtime so the owner can access it independently from any browser. Preserve the current visual identity and the existing workflow wherever the original data and behavior can be recovered.

## Safety rule
This migration is staged on the `career-hub-cloudflare-migration` branch. The existing live Career Hub and the portfolio demo are not modified. Do not switch DNS, replace the live site, or delete the old app until the Cloudflare version passes acceptance tests.

## Confirmed starting points
- Live workspace: https://kevin-career-hub.dewygerbil1.chatgpt.site
- Portfolio repository: https://github.com/lumbilak65-sketch/Kevin-Lumbila-s-PORTFOLIO
- Existing portfolio preview: `projects/career-hub/index.html` (explicitly fictional/demo-only; not the production app).
- This repository does not currently contain the complete production application source or a verified export of its database.
- The live app exposes applicant workflow features, but no project export or hosting settings have been located.

## Target architecture
- Cloudflare Pages: browser UI and static assets.
- Cloudflare Worker: authenticated application API.
- Cloudflare D1: user profile, preferences, job records, shortlist, application tracking, and search-run metadata.
- Cloudflare R2 (optional): private résumé/document storage; use short-lived signed access and never make résumé files public.
- Worker Cron Triggers: scheduled job discovery and feed refresh independent of ChatGPT.
- GitHub: source control and reviewed deployments.

## Features to preserve
- Overview dashboard and profile readiness
- My profile and job-search preferences
- Résumé vault (private files)
- Incoming jobs and filters
- Job shortlist
- Assisted-apply queue with explicit per-application approval
- Application Studio and application history
- Candidate page with explicit public/private controls
- Search schedule and run history

## Applicant-safety requirements
- A queued application is not a submitted application.
- Never submit an application without explicit approval for that exact role and the exact résumé/answers being sent.
- Unknown screening answers must be requested from the applicant.
- Record an application as Submitted only after employer confirmation or a receipt.
- Do not store credentials or API secrets in GitHub. Use Cloudflare secrets.
- Require authentication and owner-only access for private profile, résumé, and application data.

## Migration work
1. Recover/export the production app's source, data model, and user data if the platform offers an export.
2. Inventory the current screens, actions, schedules, integrations, and data fields.
3. Implement the Cloudflare app in this isolated branch.
4. Add authentication, D1 schema, private file storage, and scheduled job ingestion.
5. Import user-approved data and verify counts/records.
6. Test privacy, duplicate prevention, job freshness, application approval, and submission-state handling.
7. Deploy a private staging URL and obtain owner acceptance.
8. Only then plan a controlled cutover. Keep the old site available as rollback.

## Current blockers
- No production source-code export or full database export has been located.
- Cloudflare account/project access is not connected here yet.
- A live job-data provider/API and its terms/rate limits must be selected before automated discovery can run independently.
- Existing scheduled automations in ChatGPT are separate from the future Cloudflare Cron Triggers and must not be assumed to have migrated.

## Acceptance criteria
- The owner can sign in directly at a non-ChatGPT URL.
- Profile, résumé, jobs, shortlist, and application records persist across sessions.
- Search schedules run while ChatGPT is closed.
- Job cards show verified posting dates and deduplicate postings.
- All private data is owner-only.
- Existing records are imported and reconciled, or any unavailable records are explicitly documented.
- Existing ChatGPT-hosted app remains untouched until cutover approval.
