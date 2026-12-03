// The quiz routes (#203, docs/contracts/agent-bridge.md §6–§8). The shapes are the bridge contract's
// (./agent.ts); this adds what the quiz itself needs on top: its length, which kind of quiz a start became,
// its two own refusals, and the right choice once a choice question is answered. A question goes out as a
// QuestionView, with no answer and no cite; both come back only in the answer to it. The pool, the answers
// and the session live in the server's memory (src/server/quiz.ts), or in the demo's page, never in a file.
import type { AgentQuestion, LineRange, QuizAnswerResult as BridgeAnswer, QuizMode, QuizStartResult as BridgeStart } from './agent.js';
import type { FileId, SessionKey, Sha } from '../snapshot/types.js';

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
 * start asks the agent for a fresh one. `not-recorded` (the demo only): no recorded pool for that file. `at`
 * is the commit the quiz is on, for `GET /api/quiz/file`: the head, or a debrief's session's newest commit.
 */
export type QuizStartResult =
  | (Extract<BridgeStart, { ok: true }> & { mode: QuizMode; at: Sha })
  | Exclude<BridgeStart, { ok: true }>
  | { ok: false; error: 'no-change' | 'no-questions'; head?: undefined }
  /** The demo only: no recorded questions for this file; `files` are the paths that have them, `fileIds` (when given) their ids, in the same order. */
  | { ok: false; error: 'not-recorded'; files: string[]; fileIds?: FileId[]; head?: undefined };

/** `POST /api/quiz/answer`'s answer; `answer` is a choice question's right choice, once it's been answered. */
export type QuizAnswerResult =
  | (Extract<BridgeAnswer, { ok: true }> & { answer?: 0 | 1 | 2 | 3 })
  | Exclude<BridgeAnswer, { ok: true }>;

/**
 * A recorded quiz pool for the public demo (#203, bridge §10): one file of the showcase at its head, and
 * the questions the real bridge wrote for it, as checked (`npm run demo:record-quiz`). The demo serves it
 * as `POST /api/quiz/start` would, and runs the same engine in the page, labelled "recorded".
 */
export interface DemoQuiz {
  schemaVersion: 'demo-quiz.1';
  fileId: FileId;
  path: string;
  /** The HEAD blob `lines` were read from: `git hash-object` of `lines.join('\n') + '\n'`. */
  blobSha: string;
  lines: string[];
  /** The model that wrote them (the bridge's modelUsage). */
  model: string;
  questions: AgentQuestion[];
}

/**
 * A recorded debrief for the public demo (#213, bridge §10): one showcase agent session, the files it changed
 * as the server sent them (at HEAD, with their new-side hunks), and the questions the real bridge wrote, as
 * checked (`npm run demo:record-debrief`). The demo serves it as `POST /api/quiz/start {mode:'debrief'}` would.
 */
export interface DemoDebrief {
  schemaVersion: 'demo-debrief.1';
  session: SessionKey;
  /** Each as the debrief sent it: its HEAD blob's lines (`blobSha`, as DemoQuiz's) and the changed ranges every cite meets. */
  files: { fileId: FileId; path: string; blobSha: string; lines: string[]; ranges: LineRange[] }[];
  model: string;
  questions: AgentQuestion[];
}
