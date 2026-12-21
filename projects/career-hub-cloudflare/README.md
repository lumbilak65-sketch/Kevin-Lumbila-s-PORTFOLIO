# Career Studio — Cloudflare app scaffold

This is the first independent implementation scaffold, isolated from the existing portfolio demo and the current live ChatGPT-hosted workspace.

## Stack
- Cloudflare Worker serves the static frontend and same-origin JSON API.
- Cloudflare D1 stores profile, jobs, shortlist, applications, and search-run records.
- Cloudflare Cron Triggers provide the scheduled execution entrypoint.
- Cloudflare Access must protect the **entire hostname** before any private user data is stored.
- Résumé file storage is intentionally not enabled until a private R2 bucket and authorization flow are configured.

## Local setup
1. Install Node.js and Wrangler.
2. From this directory, run `npm install -D wrangler`.
3. Create a D1 database: `npx wrangler d1 create career-studio-db`.
4. Replace the placeholder `database_id` in `wrangler.jsonc` with the ID returned by Wrangler.
5. Apply the schema to the new staging database: `npx wrangler d1 execute career-studio-db --remote --file=./schema.sql`.
6. Run locally: `npx wrangler dev`.

## Deployment prerequisites
- A Cloudflare account with Workers enabled.
- A new D1 database for staging.
- Cloudflare Access application and an allow policy for the owner's email. Protect the complete application hostname, not only /api routes.
- GitHub integration or Wrangler deployment from a trusted environment.
- Before production, add an approved job listings data provider and implement its API integration, attribution, rate limits, freshness checks, and duplicate handling.

## Current limitations
- No production Career Hub source export or database export has been recovered. This scaffold is not a copy of the old app's backend.
- The current scheduled handler only records that the cron ran. It does not crawl job boards or fetch listings.
- Résumé vault is a placeholder until private R2 storage is configured.
- Assisted application submission is deliberately disabled. User approval is required for each application.
- No public candidate page is published by default.
- The app expects Cloudflare Access to inject `Cf-Access-Jwt-Assertion`; the API returns 401 if it is absent. Configure Access before use.

## Safety and cutover
Do not replace the existing live site or its automations yet. First deploy a private staging environment, verify sign-in, data persistence, privacy, imports, and scheduled job ingestion, then obtain explicit approval for a cutover. Keep the old app available as rollback.
