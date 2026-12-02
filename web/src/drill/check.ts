// The drill routes' answers (#206) arrive as untrusted JSON (the local server, or the demo's page), and the
// agent wrote their text, so every field the drill panel reads is checked here, bounded, and only ever shown
// through textContent.
import { AGENT_REASONS } from '../../../src/core/contract/agent.js';
import { DRILL_STEPS, type DrillAnswerResult, type DrillFileResult, type DrillHintResult, type DrillStartResult } from '../../../src/core/contract/drill.js';
import { SEND_LIMITS } from '../../../src/core/send-rules.js';
import type { Checked } from '../model/validate.js';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const FILE_ID = /^f_[0-9a-f]{12,64}$/;
const str = (v: unknown, max: number, empty = false): v is string => typeof v === 'string' && v.length <= max && (empty || v.length > 0);
const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
/** Lines as the server sends them: any length within the file's 64 KiB cap (§9), shortened on screen only. */
const lines = (v: unknown, max: number) => Array.isArray(v) && v.length <= max && v.every((l) => str(l, SEND_LIMITS.bytes, true));
const step = (v: unknown) => DRILL_STEPS.includes(v as never);
const done = <T>(e: string[], v: unknown): Checked<T> => (e.length === 0 ? { ok: true, value: v as T } : { ok: false, errors: e.slice(0, 8) });
/** The file step's choices at most: every file one body draws. */
const MAX_CHOICES = 10_000;
const unknownHead = (v: Obj) => v['error'] === 'unknown-head' && typeof v['head'] === 'string' && SHA.test(v['head']);

export function checkDrillStart(v: unknown): Checked<DrillStartResult> {
  if (!isObj(v)) return { ok: false, errors: ['the drill must be an object'] };
  if (v['ok'] !== true) {
    const fine = unknownHead(v) || v['error'] === 'no-target'
      || (v['error'] === 'unavailable' && AGENT_REASONS.includes(v['reason'] as never) && (v['detail'] === undefined || str(v['detail'], 300, true)))
      || (v['error'] === 'not-sendable' && ['secret', 'excluded', 'too-large', 'empty'].includes(v['why'] as string));
    return done(fine ? [] : ['an unknown refusal'], v);
  }
  const e: string[] = [];
  if (typeof v['drillId'] !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(v['drillId'])) e.push('drillId must be an id');
  if (!str(v['symptom'], 300) || !str(v['error'], 300)) e.push('symptom and error must be short text');
  if (v['step'] !== 'planet' || v['hintsUsed'] !== 0) e.push('a drill starts at the planet step with no hints');
  if (v['recorded'] !== undefined && v['recorded'] !== true) e.push('recorded is true or absent');
  if (Object.keys(v).some((k) => !['ok', 'drillId', 'symptom', 'error', 'step', 'hintsUsed', 'recorded'].includes(k))) e.push('a drill start names nothing else (never its file or line)');
  return done(e, v);
}

export function checkDrillAnswer(v: unknown): Checked<DrillAnswerResult> {
  if (!isObj(v)) return { ok: false, errors: ['the answer must be an object'] };
  if (v['ok'] !== true) return done(unknownHead(v) || v['error'] === 'not-found' ? [] : ['an unknown refusal'], v);
  const e: string[] = [];
  if (typeof v['correct'] !== 'boolean' || !step(v['step'])) e.push('an answer says whether it was right and the step it is on');
  // The file step's choices come with the right planet, and only then.
  const files = v['files'];
  if (v['correct'] === true && v['step'] === 'file') {
    if (!Array.isArray(files) || files.length > MAX_CHOICES || !files.every((f) => isObj(f) && Object.keys(f).length === 2 && typeof f['fileId'] === 'string' && FILE_ID.test(f['fileId']) && str(f['path'], 4096))) {
      e.push('the right planet comes with its files, each an id and a path');
    }
  } else if (files !== undefined) e.push('only the right planet comes with files');
  const d = v['done'];
  if (d !== undefined) {
    const c = isObj(d) ? d['change'] : null;
    const b = isObj(d) ? d['bug'] : null;
    const real = isObj(d) ? d['lines'] : null;
    const ok = isObj(d) && typeof d['found'] === 'boolean' && typeof d['fileId'] === 'string' && FILE_ID.test(d['fileId']) && str(d['path'], 4096) && str(d['explanation'], 400)
      && lines(real, 1500) && (real as unknown[]).length > 0
      && isObj(c) && int(c['startLine'], 1, 1500) && lines(c['before'], 8) && lines(c['after'], 8) && (c['after'] as unknown[]).length > 0
      // The change is a real range of the real file, and its `before` is what the file holds there.
      && (c['startLine'] as number) - 1 + (c['before'] as unknown[]).length <= (real as unknown[]).length
      && (c['before'] as string[]).every((l, i) => l === (real as string[])[(c['startLine'] as number) - 1 + i])
      && isObj(b) && int(b['startLine'], 1, 1500) && int(b['endLine'], b['startLine'] as number, 1500)
      && Array.isArray(d['cleared']) && d['cleared'].every((x) => typeof x === 'string' && FILE_ID.test(x)) && (d['found'] || d['cleared'].length === 0);
    if (!ok) e.push('the end of a drill is the real file, the change in it, the bug, why, and what it cleared');
  }
  return done(e, v);
}

export function checkDrillHint(v: unknown): Checked<DrillHintResult> {
  if (!isObj(v)) return { ok: false, errors: ['the hint must be an object'] };
  if (v['ok'] !== true) return done(v['error'] === 'not-found' ? [] : ['an unknown refusal'], v);
  // At most one hint a step is counted: 1 to 3.
  return done(step(v['step']) && str(v['hint'], 160) && int(v['hintsUsed'], 1, DRILL_STEPS.length) ? [] : ['a hint is its step, its text and the hints used'], v);
}

export function checkDrillFile(v: unknown): Checked<DrillFileResult> {
  if (!isObj(v)) return { ok: false, errors: ['the file must be an object'] };
  if (v['ok'] !== true) return done(v['error'] === 'not-found' ? [] : ['an unknown refusal'], v);
  return done(typeof v['fileId'] === 'string' && FILE_ID.test(v['fileId']) && str(v['path'], 4096) && lines(v['lines'], 1508) ? [] : ['a file is its id, path and lines'], v);
}
