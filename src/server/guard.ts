// Request gates for `commet open` (R14, docs/contracts/phase2.md "Local HTTP surface"), and the shared
// validators every feature's exact query and body parsers use (src/server/routes/). Pure checks, so each
// one has a direct unit test as well as the real-socket round trips in test/server/.
import { randomBytes, timingSafeEqual } from 'node:crypto';

/** The only address the server binds. Deliberately not configurable (CONSTITUTION, "Requires human approval"). */
export const BIND_HOST = '127.0.0.1';

/** A fresh 256-bit secret per launch, URL-safe so it can sit in the `#t=` fragment. */
export function newToken(): string {
  return randomBytes(32).toString('base64url');
}

/** The view's own origins: the opened URL, and its `localhost` spelling. */
function ownOrigins(port: number): string[] {
  return [`http://${BIND_HOST}:${port}`, `http://localhost:${port}`];
}

/**
 * DNS-rebinding defence: a page on `evil.example` that re-resolves to 127.0.0.1 still sends
 * `Host: evil.example:<port>`, so only the two loopback spellings with our exact port pass.
 */
export function hostAllowed(host: string | undefined, port: number): boolean {
  if (host === undefined) return false;
  const h = host.toLowerCase();
  return h === `${BIND_HOST}:${port}` || h === `localhost:${port}`;
}

/**
 * Cross-origin refusal for every data route. No `Origin` means a non-browser client, which still
 * needs the token. A browser page elsewhere (another site, another local port, a file:// page sending
 * `Origin: null`) is refused even before the token is checked. `Sec-Fetch-Site`, when the browser
 * sends it, must agree.
 */
export function sameOrigin(origin: string | undefined, fetchSite: string | undefined, port: number): boolean {
  if (fetchSite !== undefined && fetchSite !== 'same-origin' && fetchSite !== 'none') return false;
  return origin === undefined || ownOrigins(port).includes(origin.toLowerCase());
}

/** Constant-time compare. Repeated headers arrive comma-joined or as an array, and never match. */
export function tokenMatches(given: string | string[] | undefined, token: string): boolean {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** A file id: `f_` and hex. */
export const FILE_ID = /^f_[0-9a-f]{12,64}$/;
/** A folder (planet or continent) id: `d_` and hex. */
export const DIR_ID = /^d_[0-9a-f]{12,64}$/;
/** A session key: `s_` and hex (14 from the scanner; the contract fixtures use 12). */
export const SESSION_KEY = /^s_[0-9a-f]{12,64}$/;
/** A person id: `p_` and hex (12 from the scanner). */
export const PERSON_ID = /^p_[0-9a-f]{12,64}$/;
/** A quiz id as quizRoutes mints them (16 random bytes, base64url); a call chain's id too (#204). */
export const QUIZ_ID = /^[A-Za-z0-9_-]{22}$/;
/** Longest query string the read routes take; theirs are two ids. */
const MAX_QUERY = 256;

/**
 * The query parameters of a request target (`/api/diff?fileId=…&at=…`) as exactly the keys `keys`,
 * each once, or null: no other key, no repeat, no fragment, nothing past MAX_QUERY.
 */
export function exactQuery<K extends string>(target: string, keys: readonly K[]): Record<K, string> | null {
  const q = target.indexOf('?');
  const search = q < 0 ? '' : target.slice(q + 1);
  if (search.length > MAX_QUERY || search.includes('#')) return null;
  const params = new URLSearchParams(search);
  const seen = [...params.keys()];
  if (seen.length !== keys.length || keys.some((k) => params.getAll(k).length !== 1)) return null;
  return Object.fromEntries(keys.map((k) => [k, params.get(k)!])) as Record<K, string>;
}

/** The keys of a JSON body object, sorted and joined, or null when it isn't a plain object. */
export const bodyKeys = (value: unknown): string | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.keys(value).sort().join(',') : null;

/** A whole number from 0 to `max`. */
export const smallInt = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;
