// Applies prisma/migrations in order and records them in Prisma's own table, so `prisma migrate deploy` also works.
// Kept separate because it needs no engine download: only Node and a database address.
import { createHash, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import 'dotenv/config';

const dir = fileURLToPath(new URL('../prisma/migrations/', import.meta.url)), url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) { console.error('Set DATABASE_URL first. See docs/DEPLOY.md.'); process.exit(1); }
const db = new pg.Client({ connectionString: url });
await db.connect();
try {
  await db.query('BEGIN'); await db.query('SELECT pg_advisory_xact_lock(727274)');
  await db.query('CREATE TABLE IF NOT EXISTS "_prisma_migrations" (id VARCHAR(36) PRIMARY KEY, checksum VARCHAR(64) NOT NULL, finished_at TIMESTAMPTZ, migration_name VARCHAR(255) NOT NULL, logs TEXT, rolled_back_at TIMESTAMPTZ, started_at TIMESTAMPTZ NOT NULL DEFAULT now(), applied_steps_count INTEGER NOT NULL DEFAULT 0)');
  await db.query('ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY');
  const done = new Map((await db.query('SELECT migration_name, checksum FROM "_prisma_migrations" WHERE finished_at IS NOT NULL')).rows.map(r => [r.migration_name, r.checksum]));
  let n = 0;
  for (const name of readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort()) {
    const sql = readFileSync(`${dir}${name}/migration.sql`, 'utf8'), sum = createHash('sha256').update(sql).digest('hex');
    if (done.has(name)) { if (done.get(name) !== sum) throw new Error(`${name} was edited after it was applied. Add a new migration instead.`); continue; }
    await db.query(sql);
    await db.query('INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, applied_steps_count) VALUES ($1, $2, now(), $3, 1)', [randomUUID(), sum, name]);
    console.log('Applied', name); n++;
  }
  await db.query('COMMIT'); console.log(n ? 'Database is up to date.' : 'Nothing to apply.');
} catch (e) { await db.query('ROLLBACK'); console.error(e.message); process.exitCode = 1; } finally { await db.end(); }
