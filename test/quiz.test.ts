// #203: the quiz engine (src/core/quiz.ts, docs/contracts/agent-bridge.md §6). Unit cases for the clear
// rule, the order and flagging, then properties over seeded random pools and answer sequences: never more
// than QUIZ_MAX answers, never a pass without both halves of the rule, and the same inputs give the same quiz.
import { describe, expect, it } from 'vitest';
import { QUIZ_MAX, QUIZ_MIN } from '../src/core/contract/quiz.js';
import { questionProblem } from '../src/core/agent-check.js';
import { answer, askedPrompts, current, flag, flagAnswered, grade, newSideRanges, progress, questionView, startQuiz, type PoolQuestion, type QuizResponse, type QuizState } from '../src/core/quiz.js';

const usable = (q: PoolQuestion, files: { path: string; lines: string[]; ranges?: [number, number][] }[], change: boolean) => questionProblem(q, files, { change }) === null;
import { mulberry32 } from '../web/src/model/prng.js';

const cite = { path: 'src/a.ts', startLine: 10, endLine: 12 };
const choice = (difficulty: 1 | 2 | 3, n: number): PoolQuestion => ({ kind: 'choice', difficulty, prompt: `c${difficulty}-${n}`, choices: ['a', 'b', 'c', 'd'], answer: 1, cite, explanation: 'e' });
/** Lines for cite's file: 10–12 non-blank. */
const LINES = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`);
const point = (difficulty: 1 | 2 | 3, n: number): PoolQuestion => ({ kind: 'point', difficulty, prompt: `p${difficulty}-${n}`, cite, explanation: 'e' });

/** The right response to the pending question (or the wrong one). */
const respond = (s: QuizState, right: boolean): QuizResponse => {
  const q = s.pool[current(s)!.q]!;
  if (q.kind === 'choice') return { choice: right ? q.answer! : (q.answer! + 1) % 4 };
  return { line: right ? q.cite.startLine : q.cite.endLine + 1 };
};
const step = (s: QuizState, right: boolean) => answer(s, respond(s, right))!.state;
const pendingQ = (s: QuizState) => s.pool[current(s)!.q]!;

describe('the change rule', () => {
  it('takes only the added and changed new-side lines, never the context, and a pure deletion as the line it follows (Qodo 8f20d433)', () => {
    const hunk = (header: string, lines: string[]) => ({ header, lines });
    expect(newSideRanges([
      hunk('@@ -1,7 +1,8 @@', [' a', ' b', ' c', '-d', '+D', '+E', ' f', ' g', ' h']), // context 1-3 and 6-8: only 4-5 changed
      hunk('@@ -20,3 +21,3 @@ fn()', [' x', '+y', ' z']),
      hunk('@@ -30,4 +31,3 @@', [' p', '-q', ' r', ' s']), // only a deletion: after line 31
      hunk('@@ -0,0 +1,2 @@', ['+one', '+two']),
      hunk('@@ -5,3 +5,3 @@', ['+top', '-old', ' m', '+bot', '-old2']), // two separate runs
      hunk('not a hunk', ['+x']),
    ])).toEqual([[4, 5], [22, 22], [31, 31], [1, 2], [5, 5], [7, 7]]);
  });
  it('serves a change quiz only questions that cite a changed hunk', () => {
    const file = { path: cite.path, lines: LINES, ranges: [[11, 11], [15, 18]] as [number, number][] };
    const at = (startLine: number, endLine: number): PoolQuestion => ({ ...point(2, 0), cite: { path: cite.path, startLine, endLine } });
    expect(usable(at(10, 12), [file], true)).toBe(true); // meets 11
    expect(usable(at(12, 14), [file], true)).toBe(false); // between the hunks
    expect(usable(at(18, 19), [file], true)).toBe(true);
    expect(usable(at(12, 14), [file], false)).toBe(true); // a file quiz asks about the whole file
    expect(usable(at(20, 21), [file], false)).toBe(false); // past the end
    expect(usable({ ...at(1, 1), cite: { path: 'other.ts', startLine: 1, endLine: 1 } }, [file], false)).toBe(false);
  });
});

describe('grade', () => {
  it('takes the right choice only', () => {
    expect(grade(choice(1, 0), { choice: 1 })).toBe(true);
    expect(grade(choice(1, 0), { choice: 0 })).toBe(false);
    expect(grade(choice(1, 0), { line: 10 })).toBe(false);
  });
  it('takes a line inside the cite, inclusive', () => {
    for (const [line, ok] of [[9, false], [10, true], [11, true], [12, true], [13, false], [10.5, false]] as const) expect(grade(point(1, 0), { line })).toBe(ok);
    expect(grade(point(1, 0), { choice: 1 })).toBe(false);
  });
});

describe('the quiz', () => {
  const pool = [choice(3, 0), point(3, 1), choice(1, 2), point(1, 3), choice(2, 4), point(2, 5), choice(3, 6)];

  it('starts easy and gets harder after each right answer', () => {
    let s = startQuiz(pool);
    const seen: number[] = [];
    while (!s.done) {
      seen.push(pendingQ(s).difficulty);
      s = step(s, true);
    }
    expect(seen).toEqual([1, 2, 3]);
    expect(s.done).toEqual({ passed: true });
  });

  it('passes only once a hard answer and a point answer are right, after at least QUIZ_MIN answers', () => {
    // Hard and point both right in the first two: still a third question.
    let s = startQuiz([point(3, 0), choice(3, 1), point(3, 2)]);
    expect(pendingQ(s).prompt).toBe('p3-0'); // all hard: the one that meets both halves first
    s = step(s, true);
    expect(s.done).toBeNull();
    s = step(s, true);
    expect(s.done).toBeNull();
    expect(progress(s)).toMatchObject({ answered: 2, hard: true, point: true });
    s = step(s, false);
    expect(s.done).toEqual({ passed: true });
  });

  it('never passes on choice answers alone (U4a)', () => {
    let s = startQuiz([choice(1, 0), choice(2, 1), choice(3, 2), choice(3, 3), point(1, 4)]);
    while (!s.done) {
      // every choice right, every point wrong
      s = step(s, pendingQ(s).kind === 'choice');
    }
    expect(s.done).toEqual({ passed: false });
  });

  it('ends not passed after QUIZ_MAX answers', () => {
    let s = startQuiz([...pool, choice(1, 7), choice(1, 8)]);
    let n = 0;
    while (!s.done) { s = step(s, false); n++; }
    expect(n).toBeLessThanOrEqual(QUIZ_MAX);
    expect(s.done).toEqual({ passed: false });
  });

  it('ends early once the rule can no longer hold', () => {
    // One point question: answering it wrong leaves no way to pass.
    let s = startQuiz([point(1, 0), choice(1, 1), choice(2, 2), choice(3, 3), choice(3, 4)]);
    while (!s.done && pendingQ(s).kind !== 'point') s = step(s, true);
    s = step(s, false);
    expect(s.done).toEqual({ passed: false });
  });

  it('asks the question the rule still needs when the answers left are only just enough', () => {
    let s = startQuiz([choice(1, 0), choice(1, 1), choice(1, 2), choice(1, 3), point(3, 4)]);
    const asked: string[] = [];
    while (!s.done) {
      asked.push(pendingQ(s).prompt);
      s = step(s, false);
    }
    // Wrong answers keep the target at 1, yet the hard point question comes before the fifth answer.
    expect(asked.slice(0, QUIZ_MAX)).toContain('p3-4');
  });

  it('can\'t start a quiz from a pool that can\'t pass', () => {
    expect(startQuiz([]).done).toEqual({ passed: false });
    expect(startQuiz([choice(3, 0), choice(3, 1), choice(1, 2)]).done).toEqual({ passed: false });
    expect(startQuiz([point(3, 0), choice(1, 1)]).done).toEqual({ passed: false }); // fewer than QUIZ_MIN
  });

  it('replaces a flagged question and never counts it', () => {
    let s = startQuiz(pool);
    const first = pendingQ(s).prompt;
    const f = flag(s)!;
    expect(f.question.prompt).toBe(first);
    s = f.state;
    expect(pendingQ(s).prompt).not.toBe(first);
    expect(progress(s).answered).toBe(0);
    expect(current(s)!.questionId).toBe(1);
    expect(askedPrompts(s)[0]).toBe(first);
  });

  it('un-counts the question just answered when it is flagged after its explanation (Qodo de48a994)', () => {
    let s = startQuiz(pool);
    s = step(s, false);
    const pending = current(s)!;
    const f = flagAnswered(s, pending.questionId - 1)!;
    expect(f).not.toBeNull();
    expect(progress(f.state).answered).toBe(0);
    expect(current(f.state)).toEqual(pending); // the next question stays
    expect(flagAnswered(s, pending.questionId)).toBeNull(); // the pending one is flagged with flag()
    expect(flagAnswered(f.state, pending.questionId - 1)).toBeNull(); // only once
    let done = startQuiz(pool);
    while (!done.done) done = step(done, true);
    expect(flagAnswered(done, done.asked.length - 1)).toBeNull(); // a verdict stands
  });

  it('withdraws a revealed answer at most once a quiz (Qodo 54377128)', () => {
    let s = startQuiz(pool);
    s = step(s, false);
    s = flagAnswered(s, current(s)!.questionId - 1)!.state;
    s = step(s, false);
    expect(flagAnswered(s, current(s)!.questionId - 1)).toBeNull(); // a second wrong answer stays counted
    expect(progress(s).answered).toBe(1);
  });

  it('ends the quiz when withdrawing an answer leaves the rule out of reach (Qodo 49ab5dcf)', () => {
    // The one hard question was answered right; a point question is pending; nothing hard is left to ask.
    const s: QuizState = { pool: [choice(3, 0), point(1, 1), choice(1, 2)], asked: [{ q: 0, outcome: 'right' }, { q: 1, outcome: 'pending' }], done: null };
    const w = flagAnswered(s, 0)!;
    expect(w.state.done).toEqual({ passed: false });
    expect(current(w.state)).toBeNull();
    // the pending question was shown: it stays asked, so a retry's `avoid` keeps it out (Qodo cc5bf4eb, #304)
    expect(askedPrompts(w.state)).toEqual([s.pool[0]!.prompt, s.pool[1]!.prompt]);
    // With a hard question still to ask, the quiz goes on.
    const goesOn = flagAnswered({ ...s, pool: [...s.pool, choice(3, 3)] }, 0)!;
    expect(goesOn.state.done).toBeNull();
    expect(current(goesOn.state)?.q).toBe(1);
  });

  it('ends when flags use up the pool', () => {
    let s = startQuiz([point(3, 0), choice(1, 1), choice(2, 2)]);
    s = flag(s)!.state;
    expect(s.done).toEqual({ passed: false });
  });

  it('never shows the answer or the cite', () => {
    const s = startQuiz(pool);
    const v = questionView(s, (p) => (p === cite.path ? 'f_000000000001' : undefined))!;
    // Of the two easy ones, the point question meets a missing half of the rule, so it comes first.
    expect(v).toEqual({ questionId: '0', index: 1, max: QUIZ_MAX, kind: 'point', difficulty: 1, prompt: 'p1-3', fileId: 'f_000000000001' });
    const c = questionView(step(s, true))!;
    expect(c).toEqual({ questionId: '1', index: 2, max: QUIZ_MAX, kind: 'choice', difficulty: 2, prompt: 'c2-4', choices: ['a', 'b', 'c', 'd'] });
    const p = questionView(step(s, true), () => 'f_000000000001')!;
    expect(p).not.toHaveProperty('cite');
    expect(p).not.toHaveProperty('answer');
    expect(JSON.stringify(p)).not.toMatch(/startLine|explanation/);
  });

  it('answers nothing once done', () => {
    let s = startQuiz(pool);
    while (!s.done) s = step(s, true);
    expect(answer(s, { choice: 1 })).toBeNull();
    expect(flag(s)).toBeNull();
    expect(questionView(s)).toBeNull();
  });
});

describe('properties over random pools and answers', () => {
  const randomPool = (r: () => number): PoolQuestion[] => {
    const n = Math.floor(r() * 9); // 0–8 questions, some too few to quiz on
    return Array.from({ length: n }, (_, i) => {
      const d = (1 + Math.floor(r() * 3)) as 1 | 2 | 3;
      return r() < 0.5 ? choice(d, i) : point(d, i);
    });
  };
  /** Plays a quiz with a seeded user who answers right, wrong or flags. */
  const play = (pool: PoolQuestion[], seed: number) => {
    const r = mulberry32(seed);
    let s = startQuiz(pool);
    const log: string[] = [];
    for (let guard = 0; !s.done && guard < 50; guard++) {
      const x = r();
      if (x < 0.1) { log.push(`flag ${pendingQ(s).prompt}`); s = flag(s)!.state; continue; }
      const right = x < 0.6;
      log.push(`${right ? 'right' : 'wrong'} ${pendingQ(s).prompt}`);
      s = step(s, right);
    }
    return { s, log };
  };

  it('holds for 2,000 seeded quizzes', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const pool = randomPool(mulberry32(seed * 7919));
      const { s, log } = play(pool, seed);
      expect(s.done, `seed ${seed} ended`).not.toBeNull();
      const p = progress(s);
      expect(p.answered, `seed ${seed}`).toBeLessThanOrEqual(QUIZ_MAX);
      if (s.done!.passed) {
        expect(p.hard && p.point, `seed ${seed}: passed without both halves`).toBe(true);
        expect(p.answered).toBeGreaterThanOrEqual(QUIZ_MIN);
      }
      // No question asked twice; flagged ones never counted.
      const qs = s.asked.map((a) => a.q);
      expect(new Set(qs).size).toBe(qs.length);
      expect(s.asked.filter((a) => a.outcome === 'right' || a.outcome === 'wrong').length).toBe(p.answered);
      // Deterministic: the same pool and the same user give the same quiz.
      const again = play(pool, seed);
      expect(again.log).toEqual(log);
      expect(again.s).toEqual(s);
    }
  });

  it('always passes a user who answers everything right, when the pool allows it', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const pool = randomPool(mulberry32(seed));
      const hasHard = pool.some((q) => q.difficulty === 3);
      const hasPoint = pool.some((q) => q.kind === 'point');
      let s = startQuiz(pool);
      while (!s.done) s = step(s, true);
      expect(s.done!.passed, `seed ${seed}`).toBe(pool.length >= QUIZ_MIN && hasHard && hasPoint);
    }
  });
});
