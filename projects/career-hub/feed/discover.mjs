// Builds jobs.json from public job APIs. Runs hourly in GitHub Actions (see .github/workflows/career-feed.yml).
// It uses the hosted app's own connectors. Node 24 reads the TypeScript files directly, so there is nothing to install.
// Usage: node discover.mjs <output file> [previous jobs.json]
import { readFile, writeFile } from 'node:fs/promises';
import { discover } from '../platform/src/core/sources.ts';

const [, , outFile = 'jobs.json', prevFile] = process.argv;
const cfg = JSON.parse(await readFile(new URL('../platform/sources.json', import.meta.url)));
const previous = prevFile ? await readFile(prevFile, 'utf8').then(JSON.parse).catch(() => null) : null;
// Files from before version 2 hold a different shape, so they are not reused.
const r = await discover({ cfg, env: process.env, previous: previous?.version === 2 ? previous : null, budgetMs: 12 * 60e3, log: (level, message, source) => console.log(`${level === 'info' ? ' ' : level}  ${source ? `${source}: ` : ''}${message}`) });
if (!r.ok) { console.error('Every source failed, so the last feed stays.'); process.exit(1); }
await writeFile(outFile, JSON.stringify({ version: 2, built: new Date().toISOString(), maxAgeDays: cfg.maxAgeDays, sources: r.sources, jobs: r.jobs }));
console.log(`\n${r.jobs.length} jobs`); for (const s of r.sources) console.log(`${s.name}: ${s.needsKey ? 'off' : s.count}${s.note ? ` (${s.note})` : ''}`);
