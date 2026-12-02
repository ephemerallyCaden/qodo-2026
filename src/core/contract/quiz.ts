// The quiz routes (#203, docs/contracts/agent-bridge.md §6–§8). The shapes are the bridge contract's
// (./agent.ts); this adds what the quiz itself needs on top: its length, which kind of quiz a start became,
// its two own refusals, and the right choice once a choice question is answered. A question goes out as a
// QuestionView, with no answer and no cite; both come back only in the answer to it. The pool, the answers
// and the session live in the server's memory (src/server/quiz.ts), or in the demo's page, never in a file.
import type { QuizAnswerResult as BridgeAnswer, QuizMode, QuizStartResult as BridgeStart } from './agent.js';

export type {
  NotSendableWhy, QuestionView, QuizAnswerBody, QuizDone, QuizFileQuery, QuizFileResult, QuizFlagBody, QuizFlagResult, QuizMode, QuizStartBody,
} from './agent.js';

/** The fewest and the most questions one quiz asks (§6). A flagged question isn't counted. */
export const QUIZ_MIN = 3;
export const QUIZ_MAX = 5;

/**
 * `POST /api/quiz/start`'s answer. `mode` says which quiz it became: a file quiz on a file that was cleared
 * and has changed since is asked about the change only (U2). `no-change`: a change quiz on a file with no
 * change since its last pass. `no-questions`: the pool left nothing to ask (flags used it up); the next
 * start asks the agent for a fresh one.
 */
export type QuizStartResult =
  | (Extract<BridgeStart, { ok: true }> & { mode: QuizMode })
  | Exclude<BridgeStart, { ok: true }>
  | { ok: false; error: 'no-change' | 'no-questions'; head?: undefined };

/** `POST /api/quiz/answer`'s answer; `answer` is a choice question's right choice, once it's been answered. */
export type QuizAnswerResult =
  | (Extract<BridgeAnswer, { ok: true }> & { answer?: 0 | 1 | 2 | 3 })
  | Exclude<BridgeAnswer, { ok: true }>;
