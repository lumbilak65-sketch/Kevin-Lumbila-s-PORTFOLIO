// Checks the hourly feed end to end with a stand-in for the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { discover } from '../platform/src/core/sources.ts';
const now = Date.now(), iso = h => new Date(now - h * 36e5).toISOString();
const cfg = { maxAgeDays: 7, greenhouse: ['acme'], lever: ['beta'], ashby: ['gamma'], himalayas: ['help desk'], jobicy: ['admin'], minHoursBetween: {} };
const answers = [
  [/greenhouse.*\/jobs$/, { jobs: [{ id: 1, title: 'IT Support Specialist', first_published: iso(3), location: { name: 'Reston, VA' }, absolute_url: 'https://g/1' }, { id: 2, title: 'IT Support Specialist', first_published: iso(900), location: { name: 'Reston, VA' } }] }],
  [/greenhouse.*\/jobs\/1/, { company_name: 'Acme', content: '&lt;p&gt;Must be a U.S. citizen.&lt;/p&gt;', pay_input_ranges: [{ currency_type: 'USD', min_cents: 6000000, max_cents: 7500000 }] }],
  [/lever/, [{ id: 'l1', text: 'Collections Specialist', categories: { location: 'Remote - US' }, workplaceType: 'remote', createdAt: now - 36e5, hostedUrl: 'https://l/1', description: 'Open to residents of Maryland, Ohio and Texas.', lists: [] }]],
  [/ashby/, { jobs: [{ id: 'a1', title: 'Junior Software Engineer', location: 'London', isRemote: false, publishedAt: iso(2), jobUrl: 'https://a/1', address: { postalAddress: { addressCountry: 'United Kingdom' } } }] }],
];
test('reads each source, keeps fresh US jobs, and records what failed', async () => {
  const r = await discover({ cfg, fetch: async u => { const hit = answers.find(([re]) => re.test(String(u))); return hit ? Response.json(hit[1]) : new Response('', { status: 404 }); } });
  assert.deepEqual(r.jobs.map(j => j.id).sort(), ['gh-acme-1', 'lv-l1']);
  const [g, l] = ['gh-acme-1', 'lv-l1'].map(id => r.jobs.find(j => j.id === id));
  assert.equal(g.citizen, true); assert.deepEqual(g.pay, { min: 60000, max: 75000, period: 'year', yearly: 75000 }); assert.equal(l.family, 'recovery'); assert.equal(l.residency, 'named');
  assert.ok(r.failed.includes('Remotive')); assert.equal(r.sources.find(s => s.name === 'USAJOBS').needsKey, true);
});
