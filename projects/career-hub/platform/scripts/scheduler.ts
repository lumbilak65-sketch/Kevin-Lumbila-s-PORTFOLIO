// A scheduler for any machine: checks every minute. Use it instead of the GitHub Actions schedule if you self-host.
import 'dotenv/config';
import { tick } from '../src/server/scheduler.ts';
for (;;) { try { const r = await tick(); if (r.ran || r.retried) console.log(new Date().toISOString(), r); } catch (e) { console.error(new Date().toISOString(), (e as Error).message); } await new Promise(f => setTimeout(f, 60_000)); }
