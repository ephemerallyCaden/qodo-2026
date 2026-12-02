// #203: the mission's pure parts in the view: which file a planet's mission starts on, and the checks
// every quiz answer passes before the panel reads it (untrusted JSON, agent-written text).
import { describe, expect, it } from 'vitest';
import type { FogView } from '../../src/core/contract/fog.js';
import type { FileId } from '../../src/core/snapshot/types.js';
import { checkQuizAnswer, checkQuizFile, checkQuizFlag, checkQuizStart } from '../../web/src/mission/check.js';
import { missionFile } from '../../web/src/mission/target.js';
import type { SystemModel } from '../../web/src/model/system.js';

const id = (n: number) => `f_${String(n).padStart(12, '0')}` as FileId;
const model = {
  star: { moonlets: [{ fileId: id(9) }] },
  planets: [{ dirId: 'd_aa', surface: { settlements: [{ fileId: id(1) }, { fileId: id(2) }, { fileId: id(3) }] }, moons: [{ fileId: id(4) }] }],
} as unknown as SystemModel;
const fog = (states: Record<number, 'fogged' | 'haze' | 'clear'>): FogView => ({
  schemaVersion: 'fog.2', head: 'a'.repeat(40), baseline: null, charted: false,
  files: Object.entries(states).map(([n, state]) => ({ fileId: id(Number(n)), state, reasons: [], since: null })), planets: [], star: { total: 0, fogged: 0, haze: 0, clear: 0 },
});
const paths = new Map([[id(1), 'aa/z.ts'], [id(2), 'aa/b.ts'], [id(3), 'aa/a.ts'], [id(4), 'aa/a.test.ts'], [id(9), 'README.md']]);

describe('missionFile (#203 AC1)', () => {
  it('takes the foggiest file, fogged before misted, then by path; never a clear one', () => {
    expect(missionFile(model, fog({ 1: 'fogged', 2: 'haze', 3: 'clear', 4: 'fogged' }), 'd_aa', paths)).toEqual({ fileId: id(4), path: 'aa/a.test.ts' });
    expect(missionFile(model, fog({ 1: 'haze', 2: 'haze', 3: 'clear', 4: 'clear' }), 'd_aa', paths)).toEqual({ fileId: id(2), path: 'aa/b.ts' });
    expect(missionFile(model, fog({ 1: 'clear', 2: 'clear', 3: 'clear', 4: 'clear' }), 'd_aa', paths)).toBeNull();
    expect(missionFile(model, fog({ 9: 'fogged' }), null, paths)).toEqual({ fileId: id(9), path: 'README.md' });
    expect(missionFile(model, null, 'd_aa', paths)).toBeNull();
    expect(missionFile(model, fog({ 1: 'fogged' }), 'd_zz', paths)).toBeNull();
  });
  it('takes the top of the "start here" order when the fog carries it (#210)', () => {
    const f = { ...fog({ 1: 'fogged', 2: 'fogged' }), planets: [{ dirId: 'd_aa', total: 2, fogged: 2, haze: 0, clear: 0 }],
      mastery: { star: { start: [] }, planets: [{ start: [{ fileId: id(2), path: 'aa/b.ts' }] }] } } as FogView;
    expect(missionFile(model, f, 'd_aa', paths)).toEqual({ fileId: id(2), path: 'aa/b.ts' });
  });
});

describe('the quiz answers\' checks', () => {
  const q = { questionId: '0', kind: 'choice', difficulty: 1, prompt: 'p', choices: ['a', 'b', 'c', 'd'], index: 1, max: 5 };
  const start = { ok: true, quizId: 'abc', mode: 'file', files: [{ fileId: id(1), path: 'aa/z.ts' }], question: q };
  it('takes a well-formed start and every known refusal', () => {
    expect(checkQuizStart(start).ok).toBe(true);
    for (const r of [{ ok: false, error: 'unknown-head', head: 'b'.repeat(40) }, { ok: false, error: 'unavailable', reason: 'timeout' }, { ok: false, error: 'not-sendable', why: 'secret' },
      { ok: false, error: 'not-found' }, { ok: false, error: 'no-change' }, { ok: false, error: 'no-questions' }]) expect(checkQuizStart(r).ok, JSON.stringify(r)).toBe(true);
  });
  it('refuses a question that carries its answer or cite, or a point question naming another file', () => {
    expect(checkQuizStart({ ...start, question: { ...q, answer: 1 } }).ok).toBe(false);
    expect(checkQuizStart({ ...start, question: { ...q, cite: { path: 'x', startLine: 1, endLine: 1 } } }).ok).toBe(false);
    expect(checkQuizStart({ ...start, question: { questionId: '0', kind: 'point', difficulty: 3, prompt: 'p', fileId: id(7), index: 1, max: 5 } }).ok).toBe(false);
    expect(checkQuizStart({ ...start, question: { ...q, choices: ['a', 'a', 'b', 'c'] } }).ok).toBe(false);
    expect(checkQuizStart({ ok: false, error: 'unavailable', reason: 'rm -rf' }).ok).toBe(false);
  });
  it('checks an answer: its cite\'s lines match its range, and it has a next question or an end, never both', () => {
    const a = { ok: true, correct: true, explanation: 'e', cite: { path: 'aa/z.ts', startLine: 2, endLine: 3, lines: ['x', 'y'] }, next: { ...q, questionId: '1', index: 2 } };
    expect(checkQuizAnswer(a).ok).toBe(true);
    expect(checkQuizAnswer({ ...a, cite: { ...a.cite, lines: ['x'] } }).ok).toBe(false);
    expect(checkQuizAnswer({ ...a, done: { passed: true, cleared: [id(1)] } }).ok).toBe(false);
    expect(checkQuizAnswer({ ...a, next: undefined, done: { passed: false, cleared: [id(1)] } }).ok).toBe(false);
    expect(checkQuizAnswer({ ok: false, error: 'not-found' }).ok).toBe(true);
    expect(checkQuizFlag({ ok: true, done: { passed: false, cleared: [] } }).ok).toBe(true);
    expect(checkQuizFile({ ok: true, fileId: id(1), path: 'aa/z.ts', lines: ['a', ''] }).ok).toBe(true);
    expect(checkQuizFile({ ok: true, fileId: id(1), path: 'aa/z.ts', lines: Array.from({ length: 1501 }, () => '') }).ok).toBe(false);
  });
});
