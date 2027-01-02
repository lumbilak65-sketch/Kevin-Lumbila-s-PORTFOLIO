// Sends approved applications from your own computer, in a browser window you can watch.
//   npm run apply                          fetches approved applications (set CAREER_HUB_URL and CAREER_HUB_KEY)
//   npm run apply -- --pack file.json      sends an application downloaded from the browser edition
//   npm run apply -- --review              fills each form, then leaves the last click to you
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import type { Frame, Page } from '@playwright/test';
import { resumePdf } from '../src/core/pdf.ts';
import type { Packet } from '../src/core/types.ts';
import { fillPage } from './fill-page.ts';

export interface Item { id: string; job: { title: string; company: string; url: string; form?: string }; packet: Packet; pdf?: string }
export type Outcome = { ok: true } | { ok: false; note: string };
const THANKS = /thank(s| you) for (applying|your (application|interest|submission))|application (has been |was |is )?(successfully )?(received|submitted|sent)|we('ve| have) received your application/i;

const formUrl = (i: Item) => { const u = new URL(i.job.url); if (i.job.form === 'lever' && !u.pathname.endsWith('/apply')) u.pathname = u.pathname.replace(/\/$/, '') + '/apply'; if (i.job.form === 'ashby' && !u.pathname.endsWith('/application')) u.pathname = u.pathname.replace(/\/$/, '') + '/application'; return u.href; };
async function findForm(page: Page): Promise<Frame | null> {
  for (let n = 0; n < 12; n++) { for (const f of page.frames()) if (await f.locator('input[type=email], input[name*=email i], input[id*=email i]').first().isVisible().catch(() => false) && await f.locator('input[type=file]').count().catch(() => 0)) return f; await page.waitForTimeout(500); }
  return null;
}
/** True when a person check is on screen. The helper never tries to solve or avoid one. */
async function personCheck(page: Page): Promise<boolean> {
  for (const h of await page.locator('iframe[src*="hcaptcha.com"], iframe[src*="/recaptcha/"], iframe[src*="challenges.cloudflare.com"], iframe[title*="captcha" i], [data-captcha]').all()) {
    const b = await h.boundingBox().catch(() => null), src = await h.getAttribute('src').catch(() => '') ?? '';
    if (b && b.width > 150 && b.height > 50 && await h.isVisible() && !/size=invisible/.test(src)) return true;
  }
  return false;
}

export async function apply(page: Page, item: Item, opts: { review?: boolean } = {}): Promise<Outcome> {
  const res = await page.goto(formUrl(item), { waitUntil: 'domcontentloaded', timeout: 45000 }).catch((e: Error) => { if (/HTTP_RESPONSE_CODE/.test(e.message)) return 'gone' as const; throw e; });
  if (res === 'gone' || (res && res.status() >= 400)) return { ok: false, note: 'The posting is gone or the site refused to open it' };
  if (await personCheck(page)) return { ok: false, note: 'The site asked to check that you are a person' };
  const form = await findForm(page);
  if (!form) return { ok: false, note: 'No application form was found. This employer may need an account, or takes applications on another site' };
  const pdf = item.pdf ? Buffer.from(item.pdf, 'base64') : Buffer.from(await resumePdf(item.packet.resume.doc)), files = form.locator('input[type=file]'), n = await files.count();
  let target = files.first();
  for (let i = 0; i < n; i++) { const about = await files.nth(i).evaluate(e => `${e.id} ${e.getAttribute('name')} ${(e as HTMLInputElement).labels?.[0]?.textContent ?? ''} ${e.closest('.field,fieldset,.application-question,[class*=fieldEntry]')?.textContent ?? ''}`.slice(0, 300)); if (/r[ée]sum[ée]|\bcv\b/i.test(about) && !/cover/i.test(about)) { target = files.nth(i); break; } }
  await target.setInputFiles({ name: `${item.packet.resume.doc.name} Resume.pdf`, mimeType: 'application/pdf', buffer: pdf });
  await page.waitForTimeout(1500); // some forms read the résumé and fill a few fields themselves
  // tsx and esbuild wrap functions with a small name helper that doesn't exist in the page.
  await form.evaluate('globalThis.__name ??= f => f');
  const { missing } = await form.evaluate(fillPage, { answers: item.packet.answers, questions: item.packet.questions, letter: item.packet.letter });
  if (missing.length) return { ok: false, note: `Needs your answer: ${missing.join('; ')}` };
  if (await personCheck(page)) return { ok: false, note: 'The form asks to check that you are a person' };
  if (opts.review) return { ok: false, note: 'Filled in and waiting for you to submit' };
  const button = form.getByRole('button', { name: /^submit( (my |your )?application)?$|^apply( now)?$|^send application$/i }).last();
  if (!await button.isVisible().catch(() => false)) return { ok: false, note: 'The submit button was not found' };
  await button.click();
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(500);
    for (const f of page.frames()) if (THANKS.test(await f.locator('body').innerText({ timeout: 1000 }).catch(() => ''))) return { ok: true };
    if (await personCheck(page)) return { ok: false, note: 'The site asked to check that you are a person before it would accept the form' };
  }
  // Never reported as sent without the employer's own confirmation, and never sent twice.
  return { ok: false, note: 'The form was submitted but no confirmation appeared. Check your email before you try again' };
}

async function main() {
  const args = process.argv.slice(2), pack = args.includes('--pack') ? args[args.indexOf('--pack') + 1] : null, review = args.includes('--review'), url = process.env.CAREER_HUB_URL?.replace(/\/$/, ''), key = process.env.CAREER_HUB_KEY;
  if (!pack && !(url && key)) { console.log('Set CAREER_HUB_URL and CAREER_HUB_KEY in a file named .env, or use --pack with a file you downloaded from Career Hub.'); process.exit(1); }
  const call = async (method: string, path: string, body?: unknown) => { const r = await fetch(`${url}/api/v1/${path}`, { method, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); if (!r.ok) throw new Error(r.status === 401 ? 'Career Hub did not accept that key. Create a new one in Settings.' : `Career Hub answered ${r.status}`); return r.json(); };
  const items: Item[] = pack ? JSON.parse(readFileSync(pack, 'utf8')).items : await call('GET', 'helper/next');
  if (!items.length) { console.log('No approved applications are waiting.'); return; }
  const { chromium } = await import('@playwright/test'), ask = createInterface({ input: process.stdin, output: process.stdout });
  const browser = await chromium.launchPersistentContext(join(homedir(), '.career-hub-helper'), { headless: false, viewport: null });
  for (const item of items) {
    console.log(`\n${item.job.title} at ${item.job.company}`);
    const page = await browser.newPage(); let out: Outcome;
    try { out = await apply(page, item, { review }); } catch (e) { out = { ok: false, note: `The form could not be finished. ${(e as Error).message.split('\n')[0]}` }; }
    if (!out.ok) {
      console.log(`  ${out.note}.`);
      const a = (await ask.question('  Finish it in the browser window, then type "sent". Or press Enter to skip it: ')).trim().toLowerCase();
      if (a === 'sent') out = { ok: true };
    }
    console.log(out.ok ? '  Sent.' : '  Skipped. It stays in Career Hub under "Needs you".');
    if (!pack) await call('POST', `helper/${encodeURIComponent(item.id)}/result`, out.ok ? { ok: true } : { ok: false, note: out.note });
    await page.close().catch(() => {});
    await new Promise(f => setTimeout(f, 4000)); // one at a time, at a person's pace
  }
  ask.close(); await browser.close();
  if (pack) console.log('\nIn Career Hub, choose "I sent it" on each application you sent.');
}
if (process.argv[1]?.endsWith('apply-helper.ts')) main().catch(e => { console.error((e as Error).message); process.exit(1); });
