// The drone view arrives as untrusted JSON (the local server or a dev fixture), so every field the view
// reads is checked here and a bad document is refused with a reason (AC 10), like layout and fog. So is
// a session's detail (#148).
import type { DroneDetailResult, DroneView } from '../../../src/core/contract/drones.js';
import { droneDetailProblems, isUtcTime } from '../../../src/core/drone-detail-check.js';
import { asNoticesView, type NoticesResult, type NoticesView } from '../../../src/core/contract/notices.js';
import type { Checked } from '../model/validate.js';
import { isSha } from '../../../src/core/sha.js';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const KEY = /^s_.+/;
const MAX_ERRORS = 8;
/** A string field the view prints: bounded, so a hostile document can't flood the panel. */
const MAX_TEXT = 200;

function checkSession(v: unknown, at: string, errors: string[]): void {
  if (!isObj(v)) { errors.push(`${at} must be an object`); return; }
  const bad = (field: string, what: string) => errors.push(`${at}.${field} ${what}`);
  const text = (f: string, nullable: boolean) => {
    const x = v[f];
    if (x === null && nullable) return;
    if (typeof x !== 'string' || x.length === 0 || x.length > MAX_TEXT) bad(f, `must be a non-empty string of at most ${MAX_TEXT} characters${nullable ? ' or null' : ''}`);
  };
  if (typeof v['key'] !== 'string' || !KEY.test(v['key']) || v['key'].length > MAX_TEXT) bad('key', 'must be a session key (s_…)');
  const seed = v['seed'];
  if (typeof seed !== 'number' || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) bad('seed', 'must be a uint32');
  text('tool', false);
  if (v['kind'] !== 'main' && v['kind'] !== 'subagent') bad('kind', 'must be main or subagent');
  if (v['parentKey'] !== null && (typeof v['parentKey'] !== 'string' || !KEY.test(v['parentKey']))) bad('parentKey', 'must be a session key or null');
  text('agentType', true);
  for (const f of ['startedAt', 'endedAt']) if (!isUtcTime(v[f])) bad(f, 'must be a UTC time'); // one that prints back as itself (Qodo 04eaa7d6)
  text('branch', true);
  text('model', true);
  if (typeof v['inferred'] !== 'boolean') bad('inferred', 'must be a boolean');
  if (v['home'] !== null && (typeof v['home'] !== 'string' || v['home'].length === 0 || v['home'].length > MAX_TEXT)) bad('home', 'must be a body id, "star" or null');
}

/** The first MAX_ERRORS reasons, and how many more there were. */
function refused<T>(errors: string[]): Checked<T> {
  const shown = errors.slice(0, MAX_ERRORS);
  if (errors.length > shown.length) shown.push(`…and ${errors.length - shown.length} more`);
  return { ok: false, errors: shown };
}

/**
 * `GET /api/drone-detail`'s answer (#148): one of its two refusals, or a detail that meets the shared rules
 * (`droneDetailProblems`, src/core/drone-detail-check.ts), the same ones the server checked it with before
 * serving it. File order is the view's own (it groups them by folder itself).
 */
export function checkDroneDetail(v: unknown): Checked<DroneDetailResult> {
  if (!isObj(v)) return { ok: false, errors: ['the session detail must be an object'] };
  if (v['ok'] !== true) {
    if (v['ok'] !== false) return { ok: false, errors: ['ok must be true or false'] }; // a refusal says so (Qodo 92f5f157)
    if (v['error'] === 'no-such-session' && v['head'] === undefined) return { ok: true, value: v as unknown as DroneDetailResult };
    if (v['error'] === 'unknown-head' && isSha(v['head'])) return { ok: true, value: v as unknown as DroneDetailResult };
    return { ok: false, errors: ['a refusal must be no-such-session, or unknown-head with the current head'] };
  }
  const errors = droneDetailProblems(v);
  return errors.length === 0 ? { ok: true, value: v as unknown as DroneDetailResult } : refused(errors);
}

export function checkDrones(v: unknown): Checked<DroneView> {
  const errors: string[] = [];
  if (!isObj(v)) return { ok: false, errors: ['the drone view must be an object'] };
  if (v['schemaVersion'] !== 'drones.1') errors.push('schemaVersion must be "drones.1"');
  if (!isSha(v['head'])) errors.push('head must be a full commit SHA');
  const sessions = Array.isArray(v['sessions']) ? v['sessions'] : (errors.push('sessions must be an array'), []);
  sessions.forEach((s, i) => checkSession(s, `sessions[${i}]`, errors));
  const keys = sessions.flatMap((s) => (isObj(s) && typeof s['key'] === 'string' ? [s['key']] : []));
  if (new Set(keys).size !== keys.length) errors.push('session keys must be unique');
  const homed = sessions.filter((s) => isObj(s) && s['home'] !== null).length;
  if (v['total'] !== sessions.length) errors.push('total must be the number of sessions');
  if (v['placed'] !== homed) errors.push('placed must be the number of sessions with a home');
  if (typeof v['needsRescan'] !== 'boolean') errors.push('needsRescan must be a boolean');
  else if (v['needsRescan'] && homed > 0) errors.push('needsRescan means no session has a home');
  return errors.length === 0 ? { ok: true, value: v as unknown as DroneView } : refused(errors);
}

/** #213 AC 2: the debrief notice's switch as the server answers it (contract/notices.ts), exactly its keys. */
export function checkNotices(v: unknown): Checked<NoticesView> {
  const n = asNoticesView(v);
  return n ? { ok: true, value: n } : { ok: false, errors: ['expected { schemaVersion: "notices.1", debrief: true or false }'] };
}

/** #213 AC 2: the answer to switching it: the stored view, or a fixed refusal. */
export function checkNoticesResult(v: unknown): Checked<NoticesResult> {
  if (!isObj(v)) return { ok: false, errors: ['expected an object'] };
  const keys = Object.keys(v).sort().join(',');
  if (v['ok'] === true && keys === 'notices,ok') {
    const n = asNoticesView(v['notices']);
    return n ? { ok: true, value: { ok: true, notices: n } } : { ok: false, errors: ['notices: expected { schemaVersion: "notices.1", debrief: true or false }'] };
  }
  if (v['ok'] === false && keys === 'error,ok' && typeof v['error'] === 'string') return { ok: true, value: { ok: false, error: v['error'] } };
  return { ok: false, errors: ['expected { ok: true, notices } or { ok: false, error }'] };
}
