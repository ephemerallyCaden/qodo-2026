// #203: the mission's pure parts in the view: which file a planet's mission starts on, and the checks
// every quiz answer passes before the panel reads it (untrusted JSON, agent-written text).
import { describe, expect, it } from 'vitest';
import type { FogView } from '../../src/core/contract/fog.js';
import type { DirId, FileId } from '../../src/core/snapshot/types.js';
import { checkQuizAnswer, checkQuizFile, checkQuizFlag, checkQuizStart } from '../../web/src/mission/check.js';
import { missionFile } from '../../web/src/mission/target.js';

const id = (n: number) => `f_${String(n).padStart(12, '0')}` as FileId;
const body = (start: { n: number; path: string; state: 'fogged' | 'haze' }[]) => ({ weight: 10, clearWeight: 0, start: start.map((x) => ({ fileId: id(x.n), path: x.path, state: x.state, weight: 5 })) });
const fog = (aa: Parameters<typeof body>[0], star: Parameters<typeof body>[0] = []): FogView => ({
  schemaVersion: 'fog.2', head: 'a'.repeat(40), baseline: null, charted: false, files: [],
  planets: [{ dirId: 'd_aa' as DirId, total: 4, fogged: 2, haze: 1, clear: 1 }], star: { total: 1, fogged: 1, haze: 0, clear: 0 },
  mastery: { files: [], planets: [{ dirId: 'd_aa' as DirId, ...body(aa) }], star: body(star) },
});

describe('missionFile (#203 AC1)', () => {
  it('takes the top of the body\'s "start here" order (#210)', () => {
    expect(missionFile(fog([{ n: 2, path: 'aa/b.ts', state: 'haze' }, { n: 1, path: 'aa/a.ts', state: 'fogged' }]), 'd_aa')).toEqual({ fileId: id(2), path: 'aa/b.ts' });
    expect(missionFile(fog([], [{ n: 9, path: 'README.md', state: 'fogged' }]), null)).toEqual({ fileId: id(9), path: 'README.md' });
  });
  it('is none when nothing is left to learn there, the planet is unknown, or there is no fog view', () => {
    expect(missionFile(fog([]), 'd_aa')).toBeNull();
    expect(missionFile(fog([{ n: 1, path: 'aa/a.ts', state: 'fogged' }]), 'd_zz')).toBeNull();
    expect(missionFile(null, 'd_aa')).toBeNull();
  });
});

describe('the quiz answers\' checks', () => {
  const q = { questionId: '0', kind: 'choice', difficulty: 1, prompt: 'p', choices: ['a', 'b', 'c', 'd'], index: 1, max: 5 };
  const start = { ok: true, quizId: 'abc', mode: 'file', at: 'a'.repeat(40), files: [{ fileId: id(1), path: 'aa/z.ts' }], question: q };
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
