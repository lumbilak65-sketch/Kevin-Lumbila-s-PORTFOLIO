// Builds the browser edition and places it in projects/career-hub, where GitHub Pages serves it.
// GitHub Pages skips folders that start with "_", so Next's "_next" folder becomes "assets" and its "__next.*" files become "route.*".
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'out'), site = join(root, '..'), base = process.env.PAGES_BASE || '/Kevin-Lumbila-s-PORTFOLIO/projects/career-hub';
const PAGES = ['overview', 'jobs', 'pipeline', 'apply', 'prepare', 'salary', 'resume', 'automation', 'settings', 'admin'];
// Next can split a path across two inline script tags, so the match allows that break between any two letters.
const BREAK = '(?:"\\]\\)</script><script>self\\.__next_f\\.push\\(\\[1,")?', OLD = new RegExp([...'/_next/'].join(BREAK), 'g');
rmSync(out, { recursive: true, force: true }); rmSync(join(root, '.next'), { recursive: true, force: true });
execFileSync('npx', ['next', 'build'], { cwd: root, stdio: 'inherit', env: { ...process.env, PAGES: '1', PAGES_BASE: base } });
renameSync(join(out, '_next'), join(out, 'assets'));
(function walk(dir) { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) walk(p); else if (/\.(html|js|css|txt|json)$/.test(e.name)) { const s = readFileSync(p, 'utf8'); const t = s.replace(OLD, m => m === '/_next/' ? '/assets/' : '/assets/' + m.slice(m.indexOf('"'), m.lastIndexOf('"') + 1)).replaceAll('`__next${', '`route${'); if (t !== s) writeFileSync(p, t); } if (e.isFile() && e.name.startsWith('__next.')) renameSync(p, join(dir, e.name.replace('__next', 'route'))); } })(out);
for (const n of ['assets', 'index.html', ...PAGES]) { const to = join(site, n); rmSync(to, { recursive: true, force: true }); if (existsSync(join(out, n))) cpSync(join(out, n), to, { recursive: true }); }
for (const e of readdirSync(site)) if (/^(route|__next)\..*\.txt$/.test(e)) rmSync(join(site, e));
for (const e of readdirSync(out)) if (/\.(txt|svg)$/.test(e)) cpSync(join(out, e), join(site, e));
rmSync(join(root, '.next'), { recursive: true, force: true }); rmSync(out, { recursive: true, force: true });
console.log('Browser edition written to projects/career-hub');
