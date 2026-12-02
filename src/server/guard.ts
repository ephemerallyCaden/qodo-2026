// Request gates for `commet open` (R14, docs/contracts/phase2.md "Local HTTP surface"). Pure checks,
// so each one has a direct unit test as well as the real-socket round trips in test/server.test.ts.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { STAR_HOME, type DiffQuery, type UnseenQuery } from '../core/contract/api.js';
import type { AgentConsent, SummaryBody } from '../core/contract/agent.js';
import type { BeaconAction } from '../core/contract/beacons.js';
import type { CrewDetailQuery } from '../core/contract/crew.js';
import type { DebrisDetailQuery } from '../core/contract/debris.js';
import type { DroneDetailQuery } from '../core/contract/drones.js';
import type { ChartAction } from '../core/contract/fog.js';
import type { DrillAnswerBody, DrillHintBody, DrillStartBody } from '../core/contract/drill.js';
import type { TourSeenAction } from '../core/contract/tour.js';
import type { ChainAnswerBody, ChainStartBody } from '../core/contract/chain.js';
import type { QuizAnswerBody, QuizFlagBody, QuizStartBody } from '../core/contract/quiz.js';
import { isSha } from '../core/sha.js';
import type { DebrisId, DirId, FileId, PersonId, SessionKey } from '../core/snapshot/types.js';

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

const FILE_ID = /^f_[0-9a-f]{12,64}$/;
const DIR_ID = /^d_[0-9a-f]{12,64}$/;
/** A session key: `s_` and hex (14 from the scanner; the contract fixtures use 12). */
const SESSION_KEY = /^s_[0-9a-f]{12,64}$/;
/** A person id: `p_` and hex (12 from the scanner). */
const PERSON_ID = /^p_[0-9a-f]{12,64}$/;
/** A debris item id: `x_` and 12 hex (R13). */
const DEBRIS_ID = /^x_[0-9a-f]{12}$/;
/** Longest query string the read routes take; theirs are two ids. */
const MAX_QUERY = 256;

/**
 * The query parameters of a request target (`/api/diff?fileId=…&at=…`) as exactly the keys `keys`,
 * each once, or null: no other key, no repeat, no fragment, nothing past MAX_QUERY.
 */
function exactQuery<K extends string>(target: string, keys: readonly K[]): Record<K, string> | null {
  const q = target.indexOf('?');
  const search = q < 0 ? '' : target.slice(q + 1);
  if (search.length > MAX_QUERY || search.includes('#')) return null;
  const params = new URLSearchParams(search);
  const seen = [...params.keys()];
  if (seen.length !== keys.length || keys.some((k) => params.getAll(k).length !== 1)) return null;
  return Object.fromEntries(keys.map((k) => [k, params.get(k)!])) as Record<K, string>;
}

/** `GET /api/diff` parameters (#75): a file id and the head the view shows. Null for anything else. */
export function parseDiffQuery(target: string): DiffQuery | null {
  const q = exactQuery(target, ['fileId', 'at']);
  return q && FILE_ID.test(q.fileId) && isSha(q.at) ? { fileId: q.fileId as FileId, at: q.at } : null;
}

/** `GET /api/unseen` parameters (#75): a planet's DirId or `star`, and the head the view shows. */
export function parseUnseenQuery(target: string): UnseenQuery | null {
  const q = exactQuery(target, ['home', 'at']);
  if (!q || !isSha(q.at)) return null;
  if (q.home === STAR_HOME) return { home: null, at: q.at };
  return DIR_ID.test(q.home) ? { home: q.home as DirId, at: q.at } : null;
}

/** `GET /api/drone-detail` parameters (#148): a session key and the head the view shows. Null for anything else. */
export function parseDroneDetailQuery(target: string): DroneDetailQuery | null {
  const q = exactQuery(target, ['key', 'at']);
  return q && SESSION_KEY.test(q.key) && isSha(q.at) ? { key: q.key as SessionKey, at: q.at } : null;
}

/** `GET /api/crew-detail` parameters (#207): a person id and the head the view shows. Null for anything else. */
export function parseCrewDetailQuery(target: string): CrewDetailQuery | null {
  const q = exactQuery(target, ['person', 'at']);
  return q && PERSON_ID.test(q.person) && isSha(q.at) ? { person: q.person as PersonId, at: q.at } : null;
}

/** `GET /api/debris-detail` parameters (R13): a debris id and the head the view shows. Null for anything else. */
export function parseDebrisDetailQuery(target: string): DebrisDetailQuery | null {
  const q = exactQuery(target, ['id', 'at']);
  return q && DEBRIS_ID.test(q.id) && isSha(q.at) ? { id: q.id as DebrisId, at: q.at } : null;
}

/**
 * A `ChartAction` with exactly the contract's keys, or null. Anything else is refused, not coerced.
 * Every kind carries `at`, the head the view was showing (#58).
 */
export function parseChartAction(value: unknown): ChartAction | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  const keys = Object.keys(o).sort().join(',');
  const at = o['at'];
  if (!isSha(at)) return null;
  if (o['kind'] === 'chart') {
    const fileId = o['fileId'];
    return keys === 'at,fileId,kind' && typeof fileId === 'string' && FILE_ID.test(fileId)
      ? { kind: 'chart', fileId: fileId as FileId, at } : null;
  }
  if (o['kind'] === 'baseline' || o['kind'] === 'baseline-undo') return keys === 'at,kind' ? { kind: o['kind'], at } : null;
  return null;
}

/**
 * A `BeaconAction` (#79) with exactly the contract's keys, or null: a file id, the head the view
 * shows and a string note. The note's own rule (length, one plain line) is beaconTextProblem's.
 */
export function parseBeaconAction(value: unknown): BeaconAction | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  if (Object.keys(o).sort().join(',') !== 'at,fileId,text') return null;
  const { at, fileId, text } = o;
  return isSha(at) && typeof fileId === 'string' && FILE_ID.test(fileId) && typeof text === 'string'
    ? { fileId: fileId as FileId, at, text } : null;
}

/** `POST /api/agent/consent` (#202): exactly `{ consent: 'granted' | 'declined' }`, or null. */
export function parseAgentConsent(value: unknown): AgentConsent | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  if (Object.keys(o).join() !== 'consent') return null;
  return o['consent'] === 'granted' || o['consent'] === 'declined' ? o['consent'] : null;
}

/** A `TourSeenAction` (onboarding O5): exactly `{ "seen": true }`, or null. Nothing else is taken, not even `false`. */
export function parseTourSeenAction(value: unknown): TourSeenAction | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  return Object.keys(o).join(',') === 'seen' && o['seen'] === true ? { seen: true } : null;
}

/** The keys of a JSON body object, sorted and joined, or null when it isn't a plain object. */
const bodyKeys = (value: unknown): string | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.keys(value).sort().join(',') : null;
/** A quiz id as quizRoutes mints them (16 random bytes, base64url). */
const QUIZ_ID = /^[A-Za-z0-9_-]{22}$/;
const smallInt = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;
/** A question's id within its quiz: its place, as decimal digits. */
const QUESTION_ID = /^(?:0|[1-9][0-9]{0,3})$/;
const questionId = (v: unknown): v is string => typeof v === 'string' && QUESTION_ID.test(v);

/** POST /api/quiz/start (#203): exactly `{mode, at, fileId}` for a file or change quiz, `{mode, at, session}` for a debrief. */
export function parseQuizStart(value: unknown): QuizStartBody | null {
  const keys = bodyKeys(value);
  const o = value as Record<string, unknown>;
  if (typeof o?.['at'] !== 'string' || !isSha(o['at'])) return null;
  const at = o['at'];
  if (keys === 'at,fileId,mode' && (o['mode'] === 'file' || o['mode'] === 'change') && typeof o['fileId'] === 'string' && FILE_ID.test(o['fileId'])) {
    return { mode: o['mode'], at, fileId: o['fileId'] as FileId };
  }
  if (keys === 'at,mode,session' && o['mode'] === 'debrief' && typeof o['session'] === 'string' && SESSION_KEY.test(o['session'])) {
    return { mode: 'debrief', at, session: o['session'] as SessionKey };
  }
  return null;
}

/** POST /api/quiz/answer (#203): exactly `{quizId, questionId, choice}` (0–3) or `{quizId, questionId, line}` (1-based). */
export function parseQuizAnswer(value: unknown): QuizAnswerBody | null {
  const keys = bodyKeys(value);
  const o = value as Record<string, unknown>;
  if (typeof o?.['quizId'] !== 'string' || !QUIZ_ID.test(o['quizId']) || !questionId(o['questionId'])) return null;
  const head = { quizId: o['quizId'], questionId: o['questionId'] };
  if (keys === 'choice,questionId,quizId' && smallInt(o['choice'], 3)) return { ...head, choice: o['choice'] };
  if (keys === 'line,questionId,quizId' && smallInt(o['line'], 1_000_000) && o['line'] >= 1) return { ...head, line: o['line'] };
  return null;
}

/** POST /api/chain/start (#204): exactly `{at, fileId}`. */
export function parseChainStart(value: unknown): ChainStartBody | null {
  const o = value as Record<string, unknown>;
  return bodyKeys(value) === 'at,fileId' && typeof o['at'] === 'string' && isSha(o['at']) && typeof o['fileId'] === 'string' && FILE_ID.test(o['fileId'])
    ? { at: o['at'], fileId: o['fileId'] as FileId } : null;
}

/** POST /api/chain/answer (#204): exactly `{chainId, hop, target}`, the target exactly `{fileId}`, `{dirId}` or `{star: true}`. */
export function parseChainAnswer(value: unknown): ChainAnswerBody | null {
  const o = value as Record<string, unknown>;
  if (bodyKeys(value) !== 'chainId,hop,target' || typeof o['chainId'] !== 'string' || !QUIZ_ID.test(o['chainId']) || !smallInt(o['hop'], 64) || o['hop'] < 1) return null;
  const t = o['target'] as Record<string, unknown>;
  const keys = bodyKeys(t);
  const target = keys === 'fileId' && typeof t['fileId'] === 'string' && FILE_ID.test(t['fileId']) ? { fileId: t['fileId'] as FileId }
    : keys === 'dirId' && typeof t['dirId'] === 'string' && DIR_ID.test(t['dirId']) ? { dirId: t['dirId'] as DirId }
      : keys === 'star' && t['star'] === true ? { star: true as const } : null;
  return target && { chainId: o['chainId'], hop: o['hop'], target };
}

/** POST /api/quiz/flag (#203): exactly `{quizId, questionId}`. */
export function parseQuizFlag(value: unknown): QuizFlagBody | null {
  const o = value as Record<string, unknown>;
  return bodyKeys(value) === 'questionId,quizId' && typeof o['quizId'] === 'string' && QUIZ_ID.test(o['quizId']) && questionId(o['questionId'])
    ? { quizId: o['quizId'], questionId: o['questionId'] } : null;
}

/**
 * A `SummaryBody` (#208) with exactly the contract's keys, or null: a person id and the head the view
 * shows. Anything else is refused, not coerced.
 */
export function parseSummaryBody(value: unknown): SummaryBody | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  if (Object.keys(o).sort().join(',') !== 'at,person') return null;
  const { at, person } = o;
  return isSha(at) && typeof person === 'string' && PERSON_ID.test(person)
    ? { person: person as PersonId, at } : null;
}

/** A drill id as drillRoutes mints them (16 random bytes, base64url). */
const DRILL_ID = /^[A-Za-z0-9_-]{22}$/;
const drillId = (v: unknown): v is string => typeof v === 'string' && DRILL_ID.test(v);

/** POST /api/drill/start (#206): exactly `{at}`. */
export function parseDrillStart(value: unknown): DrillStartBody | null {
  const o = value as Record<string, unknown>;
  return bodyKeys(value) === 'at' && typeof o['at'] === 'string' && isSha(o['at']) ? { at: o['at'] } : null;
}

/** POST /api/drill/answer (#206): `{drillId, step}` plus the step's one answer: `home` (a planet id or `star`), `fileId` or `line`; `reveal` alone. */
export function parseDrillAnswer(value: unknown): DrillAnswerBody | null {
  const keys = bodyKeys(value);
  const o = value as Record<string, unknown>;
  if (!drillId(o?.['drillId'])) return null;
  const id = o['drillId'] as string;
  if (keys === 'drillId,home,step' && o['step'] === 'planet' && typeof o['home'] === 'string' && (o['home'] === STAR_HOME || DIR_ID.test(o['home']))) {
    return { drillId: id, step: 'planet', home: o['home'] as DirId | 'star' };
  }
  if (keys === 'drillId,fileId,step' && o['step'] === 'file' && typeof o['fileId'] === 'string' && FILE_ID.test(o['fileId'])) return { drillId: id, step: 'file', fileId: o['fileId'] as FileId };
  if (keys === 'drillId,line,step' && o['step'] === 'line' && smallInt(o['line'], 1_000_000) && o['line'] >= 1) return { drillId: id, step: 'line', line: o['line'] };
  if (keys === 'drillId,step' && o['step'] === 'reveal') return { drillId: id, step: 'reveal' };
  return null;
}

/** POST /api/drill/hint (#206): exactly `{drillId}`. */
export function parseDrillHint(value: unknown): DrillHintBody | null {
  const o = value as Record<string, unknown>;
  return bodyKeys(value) === 'drillId' && drillId(o['drillId']) ? { drillId: o['drillId'] as string } : null;
}

/** GET /api/drill/file (#206): exactly `drillId=<id>`. */
export function parseDrillFileQuery(target: string): string | null {
  const q = exactQuery(target, ['drillId']);
  return q && DRILL_ID.test(q.drillId) ? q.drillId : null;
}
