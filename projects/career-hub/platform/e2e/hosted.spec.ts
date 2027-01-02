import { expect, test } from '@playwright/test';
import pg from 'pg';
import { RESUME } from '../tests/fixtures/resume';
const db = () => new pg.Client({ connectionString: process.env.TEST_DATABASE_URL || 'postgresql://postgres@localhost:5433/career_test' });
test.beforeAll(async () => {
  const c = db(); await c.connect(); await c.query('TRUNCATE "user","job","source_state" CASCADE');
  const text = 'Work from anywhere in the United States. Use ServiceNow, Okta and Intune.\n\n## About\n- Help people';
  for (let i = 1; i <= 3; i++) await c.query(`INSERT INTO job (id,title,company,family,places,remote,posted,url,source,data,text,"lastSeen") VALUES ($1,$2,$3,'support','{US}',true,now(),'https://example.com/','Lever',$4,$5,now() at time zone 'utc')`, [`e2e-${i}`, `Help Desk Technician ${i}`, `Employer ${i}`, { residency: 'nationwide', pay: { min: 30, max: 35, period: 'hour', yearly: 72800 } }, text]);
  await c.end();
});
test('sign up, add a résumé, tailor, approve, track and sign out', async ({ page }, info) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && /Content Security|Refused/.test(m.text())) errors.push(m.text()); });
  await page.goto('/overview'); await expect(page).toHaveURL(/sign-in/); await page.goto('/sign-up');
  await page.getByLabel('Name').fill('Jordan Sample'); await page.getByLabel('Email').fill(`${info.project.name}@example.com`); await page.getByLabel('Password').fill('correct horse battery'); await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/resume/); await page.locator('input[type=file]').setInputFiles({ name: 'resume.txt', mimeType: 'text/plain', buffer: Buffer.from(RESUME) }); await expect(page.getByText(/checks pass/)).toBeVisible();
  await page.goto('/settings'); await page.getByLabel('Are you authorized to work in the US?').selectOption('Yes'); await page.getByLabel('Will you need visa sponsorship?').selectOption('No'); await page.getByRole('button', { name: 'Save answers' }).click(); await expect(page.getByText('Answers saved')).toBeVisible();
  await page.goto('/jobs'); await page.getByPlaceholder(/Search titles/).fill('"technician 2"'); await expect(page.getByRole('region', { name: 'Results' }).getByRole('listitem')).toHaveCount(1); await page.getByRole('button', { name: /Help Desk Technician 2/ }).click();
  await expect(page.getByText('Remote from anywhere in the US')).toBeVisible(); await page.getByRole('button', { name: 'Tailor résumé and prepare' }).click();
  await expect(page).toHaveURL(/apply/); await page.getByRole('button', { name: /Help Desk Technician 2/ }).click(); await expect(page.getByText(/Software can read this PDF/)).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'PDF' }).first().click()]); expect(file.suggestedFilename()).toBe('Jordan Sample Employer 2 resume.pdf');
  await page.getByRole('button', { name: 'Approve', exact: true }).click(); await expect(page.getByText('Approved, waiting to be sent')).toBeVisible();
  await page.goto('/pipeline'); await page.getByLabel('Move Help Desk Technician 2 to').selectOption('interview'); await expect(page.getByRole('region', { name: 'Interview, 1' })).toBeVisible(); await page.reload(); await expect(page.getByRole('region', { name: 'Interview, 1' })).toBeVisible();
  await page.goto('/prepare'); await page.getByRole('button', { name: 'Practice for the interview' }).click(); await expect(page.getByText('Question 1 of')).toBeVisible();
  for (const p of ['overview', 'salary', 'automation']) { await page.goto('/' + p); await expect(page.locator('h1')).toBeVisible(); await expect(page.getByRole('status', { name: 'Loading' })).toHaveCount(0); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); }
  await page.goto('/settings'); await page.getByRole('button', { name: 'Create a key' }).click(); await expect(page.getByText(/^chub_/)).toBeVisible(); await page.getByRole('button', { name: 'Sign out' }).click(); await expect(page).toHaveURL(/\/$/); await page.goto('/overview'); await expect(page).toHaveURL(/sign-in/);
  expect(errors).toEqual([]);
});
test('drags a card between stops', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Phones use the menu on each card');
  await page.goto('/sign-in'); await page.getByLabel('Email').fill('desktop@example.com'); await page.getByLabel('Password').fill('correct horse battery'); await page.getByRole('button', { name: 'Sign in' }).click(); await expect(page).toHaveURL(/overview/);
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/pipeline'); const from = (await page.getByText('Employer 2').boundingBox())!, to = (await page.getByRole('region', { name: /^Offer/ }).boundingBox())!;
  await page.mouse.move(from.x + 5, from.y + 5); await page.mouse.down(); await page.mouse.move(from.x + 40, from.y + 20, { steps: 5 }); await page.mouse.move(to.x + 60, to.y + 130, { steps: 15 }); await page.mouse.up(); await expect(page.getByRole('region', { name: 'Offer, 1' })).toBeVisible();
});
