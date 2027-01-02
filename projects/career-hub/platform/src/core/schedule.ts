import type { Cadence } from './types.ts';

/** The next run, always in the future, keeping the same slot even after missed runs. */
export function nextRun(cadence: Cadence, from: Date, now = new Date()): Date {
  const step = { hourly: 36e5, daily: 864e5, weekly: 7 * 864e5 }[cadence];
  const missed = Math.max(0, Math.floor((+now - +from) / step));
  return new Date(+from + (missed + 1) * step);
}
export const MAX_ATTEMPTS = 3;
/** Wait before trying a failed run again: 5 minutes, then 20. Null when out of attempts. */
export const retryAt = (attempt: number, now = new Date()): Date | null => attempt >= MAX_ATTEMPTS ? null : new Date(+now + 5 * 60e3 * 4 ** (attempt - 1));

export class HttpError extends Error { status: number; constructor(status: number, host: string) { super(`${host} answered ${status}`); this.status = status; } }
/** Retries timeouts, 429 and server errors with growing waits. Other 4xx answers fail at once. */
export async function withRetry<T>(work: () => Promise<T>, opts: { tries?: number; wait?: number; onRetry?: (e: Error, attempt: number) => void } = {}): Promise<T> {
  const { tries = 3, wait = 800, onRetry } = opts;
  for (let i = 1; ; i++) {
    try { return await work(); }
    catch (e) {
      const final = e instanceof HttpError && e.status < 500 && e.status !== 429;
      if (final || i >= tries) throw e;
      onRetry?.(e as Error, i);
      await new Promise(f => setTimeout(f, wait * 2 ** (i - 1) * (0.75 + Math.random() / 2)));
    }
  }
}
