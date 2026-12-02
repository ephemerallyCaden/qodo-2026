// #203: a recorded-shape question pool for the quiz tests, and a fake bridge that serves it. Every
// question is §5-valid for the file it's built on: one choice and one point question at each difficulty,
// each citing a non-blank line inside `ranges` when given (a change quiz or a debrief).
import type { AgentQuestion, DebriefInput, QuestionsResult, QuizInput } from '../../src/core/contract/agent.js';
import type { QuizBridge } from '../../src/server/quiz.js';

/** The right choice of every choice question in poolFor. */
export const RIGHT_CHOICE = 2 as const;

/** Six questions on `path` (choice and point at difficulties 1–3), cites on non-blank lines, inside `ranges` when given. */
export function poolFor(path: string, lines: readonly string[], ranges?: readonly (readonly [number, number])[], tag = ''): AgentQuestion[] {
  const ok = (n: number) => lines[n - 1]?.trim() && (!ranges || ranges.some(([a, b]) => a <= n && n <= b));
  const spots = lines.map((_, i) => i + 1).filter(ok);
  if (spots.length === 0) throw new Error(`no line to cite in ${path}`);
  const at = (k: number) => spots[k % spots.length]!;
  const out: AgentQuestion[] = [];
  for (const d of [1, 2, 3] as const) {
    const line = at(d);
    out.push({ kind: 'choice', difficulty: d, prompt: `${tag}What does ${path} do at level ${d}?`, choices: ['north', 'south', 'east', 'west'], answer: RIGHT_CHOICE,
      cite: { path, startLine: line, endLine: line }, explanation: `Line ${line} says so.` });
    const p = at(d + 3);
    out.push({ kind: 'point', difficulty: d, prompt: `${tag}Click the line in ${path} that matters at level ${d}.`, cite: { path, startLine: p, endLine: p }, explanation: `It is line ${p}.` });
  }
  return out;
}

/** A bridge that answers from poolFor (or `answer`), recording every request it gets. */
export function fakeBridge(answer?: (i: QuizInput | DebriefInput) => QuestionsResult): QuizBridge & { quiz: QuizInput[]; debrief: DebriefInput[] } {
  const quiz: QuizInput[] = [];
  const debrief: DebriefInput[] = [];
  return {
    quiz,
    debrief,
    async quizQuestions(i) {
      quiz.push(i);
      return answer?.(i) ?? { ok: true, cached: false, model: 'claude-haiku-4-5', questions: poolFor(i.path, i.lines, i.change?.ranges, i.round > 0 ? `r${i.round} ` : '') };
    },
    async debriefQuestions(i) {
      debrief.push(i);
      return answer?.(i) ?? { ok: true, cached: false, model: 'claude-haiku-4-5', questions: i.files.flatMap((f) => poolFor(f.path, f.lines, f.ranges)) };
    },
  };
}
