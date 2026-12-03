// The agent bridge's state (docs/contracts/agent-bridge.md §3), all under `.git/commet/`: the opt-in
// (`agent.json`), today's call count (`agent-usage.json`, under `agent.lock`), the validated-output
// cache (`agent-cache/<kind>/<key>.json`) and the flagged questions (`quiz-flags.json`). Canonical JSON,
// mode 0600, written atomically, read through the one state reader. A damaged or symlinked file is
// refused (exit 5, HTTP 500), never reset. None of it feeds snapshot.json or layout.json.
import { chmodSync, lstatSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { canonicalJson } from '../core/canonical-json.js';
import {
  AGENT_CACHE_DIR, AGENT_FILE, AGENT_LOCK, AGENT_USAGE_FILE, DEFAULT_DAILY_CAP, DEFAULT_MODEL, MAX_DAILY_CAP, MODEL_PATTERN, QUIZ_FLAGS_FILE,
  type AgentConfig, type AgentConsent, type AgentKind, type AgentUsage, type QuizFlags,
} from '../core/contract/agent.js';
import { CommetError, EXIT } from '../core/errors.js';
import { isSha } from '../core/sha.js';
import { readStateBytes, writeAtomic } from './io.js';
import { withLock } from './lock.js';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const keysAre = (o: Record<string, unknown>, required: string[], optional: string[] = []) =>
  required.every((k) => k in o) && Object.keys(o).every((k) => required.includes(k) || optional.includes(k));

const damaged = (name: string, why: string) =>
  new CommetError(`state error: .git/commet/${name} is unreadable (${why}); fix or delete it (\`commet agent on|off\` writes a new one)`, EXIT.state);

async function readJson(dir: string, name: string): Promise<unknown | undefined> {
  const text = (await readStateBytes(dir, name))?.toString('utf8');
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    throw damaged(name, 'not JSON');
  }
}

export const isDailyCap = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 1 && n <= MAX_DAILY_CAP;
export const isModel = (m: unknown): m is string => typeof m === 'string' && MODEL_PATTERN.test(m);
const isAbsolutePath = (p: unknown): p is string => typeof p === 'string' && p.startsWith('/') && !p.includes('\0') && p.length <= 4096;

/** `agent.json` as stored, or null when the user hasn't been asked. */
export async function readAgentConfig(dir: string): Promise<AgentConfig | null> {
  const v = await readJson(dir, AGENT_FILE);
  if (v === undefined) return null;
  if (!isObject(v) || v['schemaVersion'] !== 'agent.1' || !keysAre(v, ['schemaVersion', 'consent', 'dailyCap', 'model'], ['cli'])) {
    throw damaged(AGENT_FILE, 'expected an agent.1 object');
  }
  if (v['consent'] !== 'granted' && v['consent'] !== 'declined') throw damaged(AGENT_FILE, 'consent');
  if (!isDailyCap(v['dailyCap'])) throw damaged(AGENT_FILE, `dailyCap must be 1–${MAX_DAILY_CAP}`);
  if (!isModel(v['model'])) throw damaged(AGENT_FILE, 'model');
  if (v['cli'] !== undefined && !isAbsolutePath(v['cli'])) throw damaged(AGENT_FILE, 'cli must be an absolute path');
  return v as unknown as AgentConfig;
}

export interface AgentSettings { dailyCap?: number; model?: string; cli?: string | null }

/**
 * Records the answer (and any settings), keeping the rest of `agent.json` or the defaults. Under
 * `agent.lock`, so two writers can't lose each other's settings. Throws on a damaged file.
 */
export async function writeAgentConfig(dir: string, consent: AgentConsent, settings: AgentSettings = {}): Promise<AgentConfig> {
  const r = await withLock(join(dir, AGENT_LOCK), async () => {
    const prev = await readAgentConfig(dir);
    const next: AgentConfig = {
      schemaVersion: 'agent.1', consent,
      dailyCap: settings.dailyCap ?? prev?.dailyCap ?? DEFAULT_DAILY_CAP,
      model: settings.model ?? prev?.model ?? DEFAULT_MODEL,
    };
    const cli = settings.cli === undefined ? prev?.cli : settings.cli ?? undefined;
    if (cli !== undefined) next.cli = cli;
    if (!isDailyCap(next.dailyCap) || !isModel(next.model) || (next.cli !== undefined && !isAbsolutePath(next.cli))) {
      throw new CommetError('agent settings out of range', EXIT.usage);
    }
    writeAtomic(join(dir, AGENT_FILE), canonicalJson(next));
    return next;
  });
  if (!r) throw lockBusy();
  return r.value;
}

const lockBusy = () => new CommetError('state error: another commet holds .git/commet/agent.lock (if none is running, delete its agent.lock.* files)', EXIT.state);

/** Today's usage; another day's file counts as none. */
async function readUsage(dir: string, day: string): Promise<AgentUsage> {
  const v = await readJson(dir, AGENT_USAGE_FILE);
  if (v === undefined) return { schemaVersion: 'agent-usage.1', day, calls: 0 };
  if (!isObject(v) || v['schemaVersion'] !== 'agent-usage.1' || !keysAre(v, ['schemaVersion', 'day', 'calls'])
    || typeof v['day'] !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v['day']) || !Number.isSafeInteger(v['calls']) || (v['calls'] as number) < 0) {
    throw damaged(AGENT_USAGE_FILE, 'expected an agent-usage.1 object');
  }
  return v['day'] === day ? v as unknown as AgentUsage : { schemaVersion: 'agent-usage.1', day, calls: 0 };
}

/** Calls made today. */
export const callsToday = async (dir: string, day: string): Promise<number> => (await readUsage(dir, day)).calls;

/**
 * Takes one call from today's cap, under `agent.lock`: false (nothing taken) when the cap is used up.
 * A call that turns out never to have reached the model gives it back (`releaseCall`).
 */
export async function reserveCall(dir: string, day: string, cap: number): Promise<boolean> {
  const r = await withLock(join(dir, AGENT_LOCK), async () => {
    const u = await readUsage(dir, day);
    if (u.calls >= cap) return false;
    writeAtomic(join(dir, AGENT_USAGE_FILE), canonicalJson({ ...u, calls: u.calls + 1 }));
    return true;
  });
  if (!r) throw lockBusy();
  return r.value;
}

/** Gives back a reserved call (an infra failure: not counted, §3). */
export async function releaseCall(dir: string, day: string): Promise<void> {
  const r = await withLock(join(dir, AGENT_LOCK), async () => {
    const u = await readUsage(dir, day);
    if (u.calls > 0) writeAtomic(join(dir, AGENT_USAGE_FILE), canonicalJson({ ...u, calls: u.calls - 1 }));
  });
  if (!r) throw lockBusy();
}

// ---- The cache ----

/**
 * One cached answer: only the validated output, the model(s) that ran and what it cost, in millionths
 * of a dollar (canonical JSON holds integers only).
 */
export interface CacheEntry { schemaVersion: 'agent-cache.1'; output: unknown; model: string; costMicroUsd: number }

// Not isSha (#270): a cache key is a sha256Hex digest of the request (bridge.ts `keyFor`), never a commit id.
const KEY = /^[0-9a-f]{64}$/;
const cacheName = (kind: AgentKind, key: string) => `${AGENT_CACHE_DIR}/${kind}/${key}.json`;

/** A cached answer, or null. The caller re-checks `output` before using it. */
export async function readCache(dir: string, kind: AgentKind, key: string): Promise<CacheEntry | null> {
  if (!KEY.test(key)) throw new Error('bad cache key');
  const name = cacheName(kind, key);
  const v = await readJson(dir, name);
  if (v === undefined) return null;
  if (!isObject(v) || v['schemaVersion'] !== 'agent-cache.1' || !keysAre(v, ['schemaVersion', 'output', 'model', 'costMicroUsd'])
    || typeof v['model'] !== 'string' || !Number.isSafeInteger(v['costMicroUsd']) || (v['costMicroUsd'] as number) < 0) {
    throw damaged(name, 'expected an agent-cache.1 object');
  }
  return v as unknown as CacheEntry;
}

/** A folder under the state dir, 0700; a symlink or non-folder there is refused. */
function ensureDir(path: string, name: string): void {
  try {
    mkdirSync(path, { mode: 0o700 });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
  }
  const st = lstatSync(path);
  if (st.isSymbolicLink() || !st.isDirectory()) throw new CommetError(`state error: .git/commet/${name} is not a folder; refusing to write through it`, EXIT.state);
  chmodSync(path, 0o700);
}

export function writeCache(dir: string, kind: AgentKind, key: string, entry: Omit<CacheEntry, 'schemaVersion'>): void {
  if (!KEY.test(key)) throw new Error('bad cache key');
  ensureDir(join(dir, AGENT_CACHE_DIR), AGENT_CACHE_DIR);
  ensureDir(join(dir, AGENT_CACHE_DIR, kind), `${AGENT_CACHE_DIR}/${kind}`);
  writeAtomic(join(dir, cacheName(kind, key)), canonicalJson({ schemaVersion: 'agent-cache.1', ...entry }));
}

// ---- Flagged questions ----

const HASH = /^[0-9a-f]{16}$/;

export async function readQuizFlags(dir: string): Promise<QuizFlags> {
  const v = await readJson(dir, QUIZ_FLAGS_FILE);
  if (v === undefined) return {};
  if (!isObject(v) || !Object.entries(v).every(([k, hs]) => isSha(k) && Array.isArray(hs) && hs.every((h) => typeof h === 'string' && HASH.test(h)))) {
    throw damaged(QUIZ_FLAGS_FILE, 'expected { blob: [question hash] }');
  }
  return v as QuizFlags;
}

/** Adds one flagged question (src/core/agent-check.ts `questionHash`), under `agent.lock`. */
export async function addQuizFlag(dir: string, blobSha: string, hash: string): Promise<void> {
  if (!isSha(blobSha) || !HASH.test(hash)) throw new Error('bad quiz flag');
  const r = await withLock(join(dir, AGENT_LOCK), async () => {
    const flags = await readQuizFlags(dir);
    const list = flags[blobSha] ?? [];
    if (list.includes(hash)) return;
    writeAtomic(join(dir, QUIZ_FLAGS_FILE), canonicalJson({ ...flags, [blobSha]: [...list, hash].sort() }));
  });
  if (!r) throw lockBusy();
}
