import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { toText, payFromText, payRange, placeOf, areaOf, requirements, isFresh, merge, iso } from './lib.mjs';
const cfg = JSON.parse(await readFile(new URL('./sources.json', import.meta.url)));
const now = Date.parse('2026-12-23T12:00:00Z');

test('undated, stale and far-future postings are left out', () => {
  assert.equal(isFresh('2026-12-22T00:00:00Z', now, 7), true);
  assert.equal(isFresh('2026-12-15T00:00:00Z', now, 7), false);
  assert.equal(isFresh('2027-02-01T00:00:00Z', now, 7), false);
  assert.equal(isFresh(null, now, 7), false);
  assert.equal(isFresh('soon', now, 7), false);
});
test('dates arrive as seconds, milliseconds or text', () => {
  assert.equal(iso(1766448000), iso(1766448000000));
  assert.equal(iso('2026-12-20 10:00:00'), '2026-12-20T10:00:00.000Z');
  assert.equal(iso(''), null);
});
test('pay is read from ranges only', () => {
  assert.deepEqual(payFromText('Pay: $28.50 - $32.00 per hour'), { min: 28.5, max: 32, period: 'hour', yearly: 66560 });
  assert.equal(payFromText('between $70k and $85k').max, 85000);
  assert.equal(payFromText('$104,000—$130,000 USD').min, 104000);
  assert.equal(payFromText('We raised $2 billion. $500 stipend.'), null);
  assert.equal(payRange(0, 0), null);
});
test('places', () => {
  assert.deepEqual([placeOf(['Reston, VA']).dmv, placeOf(['Washington, DC']).dmv, placeOf(['Baltimore, Maryland']).dmv], [true, true, true]);
  assert.equal(placeOf(['US-VA-Arlington']).dmv && placeOf(['US-VA-Arlington']).us, true);
  assert.equal(placeOf(['Seattle, Washington']).dmv, false);
  assert.equal(placeOf(['Remote - US']).us, true);
  assert.equal(placeOf(['Remote']).us, true);
  assert.equal(placeOf(['Remote, Canada']).us, false);
  assert.equal(placeOf(['London, UK'], true).us, false);
  assert.equal(placeOf(['Albuquerque, New Mexico']).us, true);
  assert.equal(placeOf(['Tokyo'], true).us, false);
});
test('titles', () => {
  assert.equal(areaOf('Help Desk Technician', cfg.titles), 'IT support');
  assert.equal(areaOf('Junior Systems Administrator', cfg.titles), 'Systems and access');
  assert.equal(areaOf('Pastry Chef', cfg.titles), null);
});
test('requirements', () => {
  const r = requirements('Sr. Systems Administrator', 'Requires 5+ years of experience. Active Secret clearance. Must be a U.S. citizen.');
  assert.deepEqual(r, { senior: true, years: 5, clearance: true, citizen: true });
  assert.equal(requirements('Help Desk', 'We hire regardless of race or citizenship. In 20 years in business.').citizen, undefined);
});
test('html becomes plain text with no markup left', () => {
  assert.equal(toText('&lt;h2&gt;Role&lt;/h2&gt;&lt;ul&gt;&lt;li&gt;&lt;p&gt;Fix PCs&lt;/p&gt;&lt;/li&gt;&lt;/ul&gt;'), '## Role\n- Fix PCs');
  assert.doesNotMatch(toText('<script>alert(1)</script><p onclick="x">Hi</p>'), /alert|onclick/);
});
test('the same job from two places becomes one, and the employer link wins', () => {
  const a = { company: 'Acme, Inc.', title: 'IT Support', places: ['Remote'], posted: '2026-12-22', source: 'Remotive', url: 'r' };
  const b = { company: 'Acme', title: 'IT  support', places: ['Reston, VA'], posted: '2026-12-21', form: 'lever', dmv: true, url: 'l' };
  const [m, ...rest] = merge([a, b]);
  assert.equal(rest.length, 0); assert.equal(m.url, 'l'); assert.deepEqual(m.places, ['Reston, VA', 'Remote']); assert.equal(m.posted, '2026-12-21');
});
