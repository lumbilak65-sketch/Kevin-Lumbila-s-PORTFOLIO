import towns from './places.json' with { type: 'json' };

type Point = [number, number];
const ALIASES: Record<string, Point> = {
  'McLean, VA': [38.934, -77.177], 'Tysons, VA': [38.918, -77.231], 'Tysons Corner, VA': [38.918, -77.231], 'Fort Meade, MD': [39.108, -76.743], 'Fort George G Meade, MD': [39.108, -76.743],
  'North Bethesda, MD': [39.045, -77.119], 'Crystal City, VA': [38.857, -77.051], 'Washington DC, DC': [38.896, -77.021], 'National Harbor, MD': [38.783, -77.017], 'Landover, MD': [38.934, -76.897],
};
const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
const index = new Map<string, Point>([...Object.entries(towns as unknown as Record<string, Point>), ...Object.entries(ALIASES)].map(([k, v]) => [key(k), v]));
const STATE: Record<string, string> = { maryland: 'MD', virginia: 'VA', 'west virginia': 'WV', delaware: 'DE', pennsylvania: 'PA', 'new jersey': 'NJ', 'district of columbia': 'DC', 'new york': 'NY', 'north carolina': 'NC', ohio: 'OH' };

/** Coordinates for a place written the way job boards write it, or null when the town isn't in the region. */
export function locate(place: string): Point | null {
  const s = place.replace(/\(.*?\)/g, ' ').trim();
  if (/\bwashington\b[, ]*\b(d\.?c\.?|district of columbia)|^(d\.?c\.?|district of columbia)$/i.test(s)) return index.get('washingtondc')!;
  const us = s.match(/^(?:US-)?(MD|VA|DC|DE|PA|WV|NJ)-(.+)$/i);
  if (us) return index.get(key(us[2] + us[1])) ?? null;
  const parts = s.replace(/^(hybrid|remote|on-?site)\s*[-–:,]\s*/i, '').split(/\s*,\s*/).map(p => p.replace(/\b\d{5}(-\d{4})?\b/, '').trim());
  for (let i = 0; i < parts.length - 1; i++) {
    const st = STATE[parts[i + 1].toLowerCase()] ?? (/^[A-Z]{2}$/i.test(parts[i + 1]) ? parts[i + 1] : null);
    const hit = st && index.get(key(parts[i] + st));
    if (hit) return hit;
  }
  return null;
}

export function milesBetween(a: Point, b: Point): number {
  const r = Math.PI / 180, h = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2;
  return 3959 * 2 * Math.asin(Math.sqrt(h));
}

/** Straight-line miles from home to the closest listed place. Null when no listed place can be located. */
export function milesFrom(home: string, places: string[]): number | null {
  const h = locate(home);
  if (!h) return null;
  const d = places.map(locate).filter((p): p is Point => !!p).map(p => milesBetween(h, p));
  return d.length ? Math.round(Math.min(...d)) : null;
}
export const towns_ = Object.keys(towns).concat(Object.keys(ALIASES)).sort();
export function suggestTowns(q: string, n = 8): string[] {
  const k = q.toLowerCase();
  return k.length < 2 ? [] : towns_.filter(t => t.toLowerCase().startsWith(k)).sort((a, b) => Number(/, (MD|DC|VA)$/.test(b)) - Number(/, (MD|DC|VA)$/.test(a))).slice(0, n);
}
