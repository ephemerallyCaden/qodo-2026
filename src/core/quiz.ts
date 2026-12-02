// The quiz engine (#203, docs/contracts/agent-bridge.md §6): which question comes next from a pool the
// agent wrote and Commet checked, whether an answer is right, and when the quiz is over. Pure and
// deterministic: the same pool and the same answers give the same questions in the same order. The server
// (src/server/quiz.ts) and the demo (web/src/demo) run this same code.
//
// The clear rule (U4, U4a): at least one difficulty-3 answer right and at least one point-at-a-line answer
// right, over at least QUIZ_MIN answers. The quiz stops as soon as that holds, after QUIZ_MAX answers
// without it, or once it can no longer hold with the questions left. A flagged question is replaced and
// never counts, either way.
import { QUIZ_MAX, QUIZ_MIN, type QuestionView } from './contract/quiz.js';
import { sha256Hex } from './hash.js';
import type { FileId } from './snapshot/types.js';

/** One checked question (the §5 shape; agent-check.ts has dropped any whose cite doesn't hold). */
export interface PoolQuestion {
  kind: 'choice' | 'point';
  difficulty: 1 | 2 | 3;
  prompt: string;
  choices?: string[];
  answer?: number;
  cite: { path: string; startLine: number; endLine: number };
  explanation: string;
}

export type Outcome = 'pending' | 'right' | 'wrong' | 'flagged';

/** A quiz in progress: its pool and what was asked, in order. Never sent to the view whole. */
export interface QuizState {
  readonly pool: readonly PoolQuestion[];
  /** Pool indexes in the order asked, with how each went; only the last can be pending. */
  readonly asked: readonly { q: number; outcome: Outcome }[];
  readonly done: { passed: boolean } | null;
}

export type QuizResponse = { choice: number } | { line: number };

/** Whether `r` answers `q`: its right choice, or a line inside its cite (1-based, inclusive). */
export function grade(q: PoolQuestion, r: QuizResponse): boolean {
  if (q.kind === 'choice') return 'choice' in r && r.choice === q.answer;
  return 'line' in r && Number.isInteger(r.line) && r.line >= q.cite.startLine && r.line <= q.cite.endLine;
}

/** Counted answers so far, and which halves of the clear rule hold. */
export function progress(s: QuizState): { answered: number; right: number; hard: boolean; point: boolean } {
  let answered = 0;
  let right = 0;
  let hard = false;
  let point = false;
  for (const a of s.asked) {
    if (a.outcome !== 'right' && a.outcome !== 'wrong') continue;
    answered++;
    if (a.outcome !== 'right') continue;
    right++;
    const q = s.pool[a.q]!;
    if (q.difficulty === 3) hard = true;
    if (q.kind === 'point') point = true;
  }
  return { answered, right, hard, point };
}

const unasked = (s: QuizState): number[] => {
  const seen = new Set(s.asked.map((a) => a.q));
  return s.pool.map((_, i) => i).filter((i) => !seen.has(i));
};

/**
 * Whether the clear rule can still hold with the questions left: enough of them for QUIZ_MIN answers,
 * and a hard one and a point one among them for whichever half is still missing, within the answers left.
 */
function canPass(s: QuizState, left: readonly number[]): boolean {
  const p = progress(s);
  const slots = QUIZ_MAX - p.answered;
  if (p.answered + Math.min(slots, left.length) < QUIZ_MIN) return false;
  const qs = left.map((i) => s.pool[i]!);
  const hard = qs.some((q) => q.difficulty === 3);
  const point = qs.some((q) => q.kind === 'point');
  if (!p.hard && !p.point) return slots >= 2 ? hard && point : qs.some((q) => q.difficulty === 3 && q.kind === 'point');
  if (!p.hard) return slots >= 1 && hard;
  if (!p.point) return slots >= 1 && point;
  return true;
}

/**
 * The next question: easy first, one step harder after each right answer (target = 1 + right answers,
 * at most 3), the closest to the target, preferring one that meets a missing half of the clear rule; when
 * the answers left are only just enough for what's missing, one that meets it. Ties go to pool order.
 */
function pick(s: QuizState, left: readonly number[]): number {
  const p = progress(s);
  const target = Math.min(3, 1 + p.right);
  const helps = (i: number) => {
    const q = s.pool[i]!;
    return (!p.hard && q.difficulty === 3 ? 1 : 0) + (!p.point && q.kind === 'point' ? 1 : 0);
  };
  const need = (p.hard ? 0 : 1) + (p.point ? 0 : 1);
  const urgent = QUIZ_MAX - p.answered <= need;
  let best = left[0]!;
  const key = (i: number) => [urgent ? -helps(i) : 0, Math.abs(s.pool[i]!.difficulty - target), -helps(i), i];
  for (const i of left.slice(1)) {
    const a = key(i);
    const b = key(best);
    for (let k = 0; k < a.length; k++) {
      if (a[k]! === b[k]!) continue;
      if (a[k]! < b[k]!) best = i;
      break;
    }
  }
  return best;
}

/** The state after the current question is settled: the next one asked, or the end. */
function advance(s: QuizState): QuizState {
  const p = progress(s);
  if (p.hard && p.point && p.answered >= QUIZ_MIN) return { ...s, done: { passed: true } };
  const left = unasked(s);
  if (p.answered >= QUIZ_MAX || left.length === 0 || !canPass(s, left)) return { ...s, done: { passed: false } };
  return { ...s, asked: [...s.asked, { q: pick(s, left), outcome: 'pending' }] };
}

/** A new quiz over `pool`, its first question asked; done at once (not passed) when the pool can't make a quiz. */
export const startQuiz = (pool: readonly PoolQuestion[]): QuizState => advance({ pool, asked: [], done: null });

/** The pending question's place in the quiz and its pool index, or null once the quiz is done. */
export function current(s: QuizState): { questionId: number; q: number } | null {
  if (s.done) return null;
  const last = s.asked.at(-1);
  return last && last.outcome === 'pending' ? { questionId: s.asked.length - 1, q: last.q } : null;
}

/** The pending question as the view may see it: no answer, no cite (§7). */
export function questionView(s: QuizState, fileOf: (path: string) => FileId | undefined = () => undefined): QuestionView | null {
  const c = current(s);
  if (!c) return null;
  const q = s.pool[c.q]!;
  const v: QuestionView = { questionId: c.questionId, answered: progress(s).answered, kind: q.kind, difficulty: q.difficulty, prompt: q.prompt };
  if (q.kind === 'choice' && q.choices) v.choices = [...q.choices];
  if (q.kind === 'point') {
    const f = fileOf(q.cite.path);
    if (f !== undefined) v.fileId = f;
  }
  return v;
}

const settle = (s: QuizState, outcome: Outcome): QuizState => ({ ...s, asked: [...s.asked.slice(0, -1), { q: s.asked.at(-1)!.q, outcome }] });

/** Answers the pending question: whether it was right, and the state after it. Null when nothing is pending. */
export function answer(s: QuizState, r: QuizResponse): { correct: boolean; question: PoolQuestion; state: QuizState } | null {
  const c = current(s);
  if (!c) return null;
  const question = s.pool[c.q]!;
  const correct = grade(question, r);
  return { correct, question, state: advance(settle(s, correct ? 'right' : 'wrong')) };
}

/** "This question is wrong": the pending question is dropped uncounted and another asked. Null when nothing is pending. */
export function flag(s: QuizState): { question: PoolQuestion; state: QuizState } | null {
  const c = current(s);
  if (!c) return null;
  return { question: s.pool[c.q]!, state: advance(settle(s, 'flagged')) };
}

/** The prompts this quiz asked, flagged ones too: a retry's `avoid` (§6). */
export const askedPrompts = (s: QuizState): string[] => s.asked.map((a) => s.pool[a.q]!.prompt);

/** A file a quiz is about, as sent: its path and its lines at the quiz's head. */
export interface QuizFile { path: string; lines: readonly string[] }

/**
 * The quiz's own check of a question before it is served, whatever wrote it (the bridge checks the same,
 * §5): its cite names one of `files`, its range is in bounds (1-based, inclusive, at most 40 lines) and
 * holds a non-blank line, a choice question has four distinct choices and an answer among them, and in a
 * change quiz or a debrief (`ranges` given) the cite meets a changed new-side hunk of its file.
 */
export function citeHolds(q: PoolQuestion, files: readonly QuizFile[], ranges?: ReadonlyMap<string, readonly (readonly [number, number])[]>): boolean {
  const f = files.find((x) => x.path === q.cite.path);
  if (!f) return false;
  const { startLine: a, endLine: b } = q.cite;
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < a || b > f.lines.length || b - a + 1 > 40) return false;
  if (!f.lines.slice(a - 1, b).some((l) => l.trim() !== '')) return false;
  if (q.kind === 'choice') {
    const c = q.choices;
    if (!c || c.length !== 4 || new Set(c).size !== 4 || !Number.isInteger(q.answer) || q.answer! < 0 || q.answer! > 3) return false;
  }
  if (!ranges) return true;
  return (ranges.get(f.path) ?? []).some(([s, e]) => a <= e && s <= b);
}

/**
 * The new-side line ranges of a diff's hunks (1-based, inclusive), from their `@@ -a,b +c,d @@` headers:
 * what a change quiz's cites must meet. A hunk that only deletes (`+c,0`) is the line it follows.
 */
export function newSideRanges(hunkHeaders: readonly string[]): [number, number][] {
  const out: [number, number][] = [];
  for (const h of hunkHeaders) {
    const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(h);
    if (!m) continue;
    const start = Number(m[1]);
    const count = m[2] === undefined ? 1 : Number(m[2]);
    const from = Math.max(1, start);
    out.push([from, Math.max(from, start + count - 1)]);
  }
  return out;
}

/** A question's id in quiz-flags.json (§3): the hash of its prompt, so a flag holds no question text. */
export const questionHash = (q: Pick<PoolQuestion, 'prompt'>): string => sha256Hex(q.prompt);
