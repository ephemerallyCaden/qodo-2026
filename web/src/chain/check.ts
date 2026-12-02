// The call-chain routes' answers (#204) arrive as untrusted JSON (the local server, or the demo's page), and the
// agent wrote their text (symbols, whys), so every field the chain panel reads is checked here; text is bounded
// and only ever shown through textContent.
import { AGENT_REASONS } from '../../../src/core/contract/agent.js';
import { CHAIN, type ChainAnswerResult, type ChainStartResult } from '../../../src/core/contract/chain.js';
import { SEND_LIMITS } from '../../../src/core/send-rules.js';
import type { Checked } from '../model/validate.js';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const FILE_ID = /^f_[0-9a-f]{12,64}$/;
const DIR_ID = /^d_[0-9a-f]{12,64}$/;
const CHAIN_ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_PATH = 4096;
const str = (v: unknown, max: number, empty = false): v is string => typeof v === 'string' && v.length <= max && (empty || v.length > 0);
const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const home = (v: unknown) => v === 'star' || (typeof v === 'string' && DIR_ID.test(v));
const done = <T>(errors: string[], v: unknown): Checked<T> => (errors.length === 0 ? { ok: true, value: v as T } : { ok: false, errors: errors.slice(0, 8) });

function stepProblems(v: unknown): string[] {
  if (!isObj(v)) return ['a step must be an object'];
  const c = v['cite'];
  const cite = isObj(c) && int(c['startLine'], 1, SEND_LIMITS.lines) && int(c['endLine'], c['startLine'] as number, SEND_LIMITS.lines)
    && Array.isArray(c['lines']) && c['lines'].length === (c['endLine'] as number) - (c['startLine'] as number) + 1 && c['lines'].every((l) => str(l, SEND_LIMITS.bytes, true));
  const ok = typeof v['fileId'] === 'string' && FILE_ID.test(v['fileId']) && str(v['path'], MAX_PATH) && home(v['home'])
    && str(v['symbol'], 80) && str(v['why'], 300, true) && typeof v['imported'] === 'boolean' && cite;
  return ok ? [] : ['a step is a file, its body, a symbol, why, whether an import leads there, and its cited lines'];
}

function hopProblems(v: unknown): string[] {
  if (!isObj(v)) return ['the hop must be an object'];
  const f = v['from'];
  const ok = int(v['hops'], CHAIN.minHops, CHAIN.maxHops) && int(v['hop'], 1, v['hops'] as number) && int(v['misses'], 0, CHAIN.misses) && str(v['prompt'], 600)
    && isObj(f) && typeof f['fileId'] === 'string' && FILE_ID.test(f['fileId']) && str(f['path'], MAX_PATH) && home(f['home']) && str(f['symbol'], 80);
  return ok ? [] : ['the hop is its place in the chain, a prompt and where the flow is now'];
}

const unknownHead = (v: Obj) => v['error'] === 'unknown-head' && typeof v['head'] === 'string' && SHA.test(v['head']);

export function checkChainStart(v: unknown): Checked<ChainStartResult> {
  if (!isObj(v)) return { ok: false, errors: ['the chain start must be an object'] };
  if (v['ok'] === true) {
    const e = [...stepProblems(v['start']), ...hopProblems(v['hop'])];
    if (typeof v['chainId'] !== 'string' || !CHAIN_ID.test(v['chainId'])) e.push('chainId must be an id');
    if (typeof v['at'] !== 'string' || !SHA.test(v['at'])) e.push('at must be a commit SHA');
    if (v['recorded'] !== undefined && v['recorded'] !== true) e.push('recorded is true or absent');
    return done(e, v);
  }
  const ok = unknownHead(v) || v['error'] === 'no-chain' || v['error'] === 'not-found'
    || (v['error'] === 'unavailable' && (AGENT_REASONS as readonly string[]).includes(v['reason'] as string))
    || (v['error'] === 'not-sendable' && ['secret', 'excluded', 'too-large', 'empty'].includes(v['why'] as string));
  return done(ok ? [] : ['an unknown refusal'], v);
}

export function checkChainAnswer(v: unknown): Checked<ChainAnswerResult> {
  if (!isObj(v)) return { ok: false, errors: ['the chain answer must be an object'] };
  if (v['ok'] !== true) return done(unknownHead(v) || v['error'] === 'not-found' ? [] : ['an unknown refusal'], v);
  const e: string[] = [];
  if (typeof v['correct'] !== 'boolean') e.push('correct must be true or false');
  if (v['hint'] !== undefined && !str(v['hint'], 600)) e.push('hint must be text');
  if (v['step'] !== undefined) e.push(...stepProblems(v['step']));
  if (v['revealed'] !== undefined && v['revealed'] !== true) e.push('revealed is true or absent');
  if (v['next'] !== undefined) e.push(...hopProblems(v['next']));
  const d = v['done'];
  if (d !== undefined && !(isObj(d) && typeof d['passed'] === 'boolean' && Array.isArray(d['cleared']) && d['cleared'].every((x) => typeof x === 'string' && FILE_ID.test(x))
    && (d['passed'] || d['cleared'].length === 0) && int(d['hops'], CHAIN.minHops, CHAIN.maxHops) && int(d['found'], 0, d['hops'] as number))) e.push('done must say passed, the files it cleared, and how many hops were found');
  if ((v['next'] === undefined) === (d === undefined)) e.push('an answer has a next hop or is done, never both');
  return done(e, v);
}
