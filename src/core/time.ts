import type { IsoUtc } from './snapshot/types.js';

/** The last second a snapshot date ('YYYY-MM-DDTHH:MM:SSZ') holds: 9999-12-31T23:59:59Z. Git accepts any later one (#349). */
export const MAX_DATE_S = 253_402_300_799;

/**
 * A git timestamp as git writes it (`%ct`, `%at`, `%(committerdate:unix)`: unsigned decimal seconds, no padding,
 * sign or exponent) in seconds; null when malformed or past MAX_DATE_S, so isoUtc can always write it (#349).
 */
export function gitSeconds(t: string): number | null {
  const s = commitSeconds(t);
  return s !== null && Number(t) <= MAX_DATE_S ? s : null;
}

/**
 * A commit time in HEAD's own history, which only places the commit in time: as gitSeconds, but one past
 * MAX_DATE_S is read as that last second ("at or after"), so such a commit never stops the scan (#349). Null
 * only when malformed. A ref's or worktree's date decides its debris class and cleanup, so those use gitSeconds.
 */
export function commitSeconds(t: string): number | null {
  return /^(?:0|[1-9][0-9]*)$/.test(t) ? Math.min(Number(t), MAX_DATE_S) : null;
}

/** Epoch milliseconds → 'YYYY-MM-DDTHH:MM:SSZ' (seconds precision, UTC). */
export function isoUtc(ms: number): IsoUtc {
  return new Date(ms).toISOString().slice(0, 19) + 'Z';
}

/** Calendar-month subtraction in UTC, clamping the day (Mar 31 − 1 month = Feb 28/29). */
export function minusMonths(ms: number, months: number): number {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() - months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(d.getUTCDate(), lastDay), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());
}
