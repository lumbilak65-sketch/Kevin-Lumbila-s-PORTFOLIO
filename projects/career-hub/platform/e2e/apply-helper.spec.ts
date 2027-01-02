import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { apply, type Item } from '../scripts/apply-helper';
import { buildPacket, DEFAULT_AUTO } from '../src/core/autoapply';
import { RESUME } from '../tests/fixtures/resume';
const job = { id: 'x', title: 'Help Desk Technician', company: 'Acme', family: 'support' as const, places: ['Rockville, MD'], remote: false, posted: '', url: '', source: 'Test', text: 'Use Okta and ServiceNow.' };
const profile = { answers: { first: 'Jordan', last: 'Sample', email: 'jordan@example.com', phone: '2405550142', authorized: 'Yes', sponsor: 'No' }, questions: [{ q: 'How did you hear about this job?', a: 'Online job search' }], about: '' };
const item = (page: string): Item => ({ id: '1', job: { ...job, url: `https://forms.test/${page}` }, packet: buildPacket(job, RESUME, profile, DEFAULT_AUTO) });
test.beforeEach(({ context }) => context.route('https://forms.test/**', r => { try { return r.fulfill({ body: readFileSync(`e2e/forms${new URL(r.request().url()).pathname}`), contentType: 'text/html' }); } catch { return r.fulfill({ status: 404, body: '' }); } }));

test('fills and submits a standard form, and leaves demographics blank', async ({ page }) => {
  expect(await apply(page, item('standard.html'))).toEqual({ ok: true });
  expect(await page.evaluate(() => (window as any).sent)).toEqual({ fn: 'Jordan', ln: 'Sample', em: 'jordan@example.com', ph: '2405550142', au: '1', sp: 'n', hear: 'Online job search', ge: '', cv: 'Jordan Sample Resume.pdf', cl: 0 });
});
test('stops when a form asks something you have not answered', async ({ page }) => {
  const r = await apply(page, item('asks-more.html')); expect(r.ok).toBe(false);
  for (const q of ['without sponsorship', 'Kubernetes', 'privacy policy']) expect((r as { note: string }).note).toContain(q); expect(await page.evaluate(() => (window as any).sent)).toBeUndefined();
});
test('stops at a person check', async ({ page }) => { const r = await apply(page, item('person-check.html')); expect(r).toMatchObject({ ok: false, note: expect.stringContaining('person') }); expect(await page.evaluate(() => (window as any).sent)).toBeUndefined(); });
test('never claims success without a confirmation', async ({ page }) => { expect(await apply(page, item('standard.html?silent'))).toMatchObject({ ok: false, note: expect.stringContaining('no confirmation') }); });
test('review mode leaves the last click to you, and dead links are reported', async ({ page }) => { expect((await apply(page, item('standard.html'), { review: true })).ok).toBe(false); expect(await page.evaluate(() => (window as any).sent)).toBeUndefined(); expect(await apply(page, item('gone.html'))).toMatchObject({ note: expect.stringContaining('gone') }); });
