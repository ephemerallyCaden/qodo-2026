// The quiz routes (#203, docs/contracts/agent-bridge.md §6–§8): what the view sends and gets back. A
// question goes out as a QuestionView, with no answer and no cite; both come back only in the answer to
// it. The pool, the answers and the session live in the server's memory (src/server/quiz.ts), or in the
// demo's page (web/src/demo), never in a file the view can read.
import type { FileId, SessionKey, Sha } from '../snapshot/types.js';

/** The fewest and the most questions one quiz asks (§6). A flagged question isn't counted. */
export const QUIZ_MIN = 3;
export const QUIZ_MAX = 5;

/** Which quiz: one file, the change since a file was last cleared (U2), or an agent session's files (U15). */
export type QuizMode = 'file' | 'change' | 'debrief';

/** One question as the view sees it: never its answer or its cite. */
export interface QuestionView {
  /** The question's place in this quiz, from 0 (flagged ones included): what /answer and /flag name. */
  questionId: number;
  /** Answers given so far in this quiz (flagged questions don't count). */
  answered: number;
  kind: 'choice' | 'point';
  difficulty: 1 | 2 | 3;
  prompt: string;
  /** Choice questions only: four distinct answers. */
  choices?: string[];
  /** Point questions only: the file whose line answers it (one of the quiz's files). */
  fileId?: FileId;
}

/** POST /api/quiz/start. `at` is the head the view shows; a file quiz names its file, a debrief its session. */
export type QuizStart =
  | { mode: 'file' | 'change'; at: Sha; fileId: FileId }
  | { mode: 'debrief'; at: Sha; session: SessionKey };

/** Why a file can't be sent to the agent (§9): it's refused whole, never redacted. */
export type NotSendable = 'secret' | 'excluded' | 'too-large';

export type QuizStartResult =
  | { ok: true; quizId: string; mode: QuizMode; files: { fileId: FileId; path: string }[]; question: QuestionView; recorded?: boolean }
  | { ok: false; error: 'unknown-head'; head: Sha }
  | { ok: false; error: 'unavailable'; reason: string; detail?: string; head?: undefined }
  | { ok: false; error: 'not-sendable'; why: NotSendable; head?: undefined }
  | { ok: false; error: 'no-such-file' | 'no-such-session' | 'no-change' | 'no-questions'; head?: undefined };

/** POST /api/quiz/answer: a choice index for a choice question, a 1-based line of its file for a point one. */
export type QuizAnswerBody = { quizId: string; questionId: number; choice: number } | { quizId: string; questionId: number; line: number };

/** The lines a question cited, from the file at the quiz's head, shown with its explanation. */
export interface QuizCite { path: string; startLine: number; endLine: number; lines: string[] }

/** How a quiz ended: passed clears `cleared` (written at the quiz's own head, §8). */
export interface QuizDone { passed: boolean; cleared: FileId[] }

export type QuizAnswerResult =
  | { ok: true; correct: boolean; explanation: string; cite: QuizCite; answer?: number; next?: QuestionView; done?: QuizDone }
  | { ok: false; error: 'unknown-head'; head: Sha }
  | { ok: false; error: 'no-such-quiz' | 'not-this-question' | 'bad-answer'; head?: undefined };

/** POST /api/quiz/flag: "this question is wrong". The question is replaced and never counts. */
export interface QuizFlagBody { quizId: string; questionId: number }
export type QuizFlagResult =
  | { ok: true; next?: QuestionView; done?: QuizDone }
  | { ok: false; error: 'no-such-quiz' | 'not-this-question'; head?: undefined };

/** GET /api/quiz/file?fileId=&at=: the file's lines at HEAD, for pointing at a line, under the rules of what may be sent (§9). */
export type QuizFileResult =
  | { ok: true; fileId: FileId; at: Sha; path: string; lines: string[] }
  | { ok: false; error: 'unknown-head'; head: Sha }
  | { ok: false; error: 'not-sendable'; why: NotSendable; head?: undefined }
  | { ok: false; error: 'no-such-file'; head?: undefined };
