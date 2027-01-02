// Writes src/core/places.json: towns within 230 miles of Silver Spring, MD, from the "zipcodes" package (US Census data).
import zipcodes from 'zipcodes';
import { writeFileSync } from 'node:fs';
const home = zipcodes.lookup('20910'), out = {};
for (const z of Object.values(zipcodes.codes)) {
  if (z.country !== 'US' || !z.city) continue;
  const mi = 3959 * 2 * Math.asin(Math.sqrt(Math.sin((z.latitude - home.latitude) * Math.PI / 360) ** 2 + Math.cos(home.latitude * Math.PI / 180) * Math.cos(z.latitude * Math.PI / 180) * Math.sin((z.longitude - home.longitude) * Math.PI / 360) ** 2));
  if (mi > 230) continue;
  const k = `${z.city}, ${z.state}`;
  (out[k] ||= []).push([z.latitude, z.longitude]);
}
const avg = (a, i) => +(a.reduce((s, p) => s + p[i], 0) / a.length).toFixed(3);
const rows = Object.fromEntries(Object.entries(out).sort().map(([k, v]) => [k, [avg(v, 0), avg(v, 1)]]));
writeFileSync(new URL('../src/core/places.json', import.meta.url), JSON.stringify(rows));
console.log(Object.keys(rows).length, 'towns');
