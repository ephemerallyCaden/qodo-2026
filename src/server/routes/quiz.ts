// #203: missions (src/server/quiz.ts): `POST /api/quiz/start|answer|flag` and `GET /api/quiz/file`. Questions
// come from the bridge over the file at HEAD as it may be sent (§9); quizzes live in server memory.
import { chainHops, debriefQuestions, quizQuestions } from '../../agent/bridge.js';
import { headBlob } from '../../agent/send.js';
import { AGENT_API } from '../../core/contract/agent.js';
import type { QuizAnswerBody, QuizFlagBody, QuizStartBody } from '../../core/contract/quiz.js';
import { isSha } from '../../core/sha.js';
import type { FileId, SessionKey } from '../../core/snapshot/types.js';
import { bodyKeys, FILE_ID, QUIZ_ID, SESSION_KEY, smallInt } from '../guard.js';
import { notWired, sendJson } from '../http.js';
import { quizRoutes, type QuizRoutes } from '../quiz.js';
import { parseDiffQuery } from './diff.js';
import { route, type Feature } from './route.js';

export interface QuizOptions {
  /**
   * #203: the quiz (src/server/quiz.ts). Without it, the /api/quiz/* routes answer 501. Bodies and queries are
   * checked here before it sees them; its answers map to 200, 409 (unknown head), 404 (`not-found`: no such file, session,
   * quiz or pending question) or 400 (any other refusal).
   */
  quiz?: QuizRoutes;
}

/** A question's id within its quiz: its place, as decimal digits. */
const QUESTION_ID = /^(?:0|[1-9][0-9]{0,3})$/;
const questionId = (v: unknown): v is string => typeof v === 'string' && QUESTION_ID.test(v);

/** POST /api/quiz/start (#203): exactly `{mode, at, fileId}` for a file or change quiz, `{mode, at, session}` for a debrief. */
export function parseQuizStart(value: unknown): QuizStartBody | null {
  const keys = bodyKeys(value);
  const o = value as Record<string, unknown>;
  if (typeof o?.['at'] !== 'string' || !isSha(o['at'])) return null;
  const at = o['at'];
  if (keys === 'at,fileId,mode' && (o['mode'] === 'file' || o['mode'] === 'change') && typeof o['fileId'] === 'string' && FILE_ID.test(o['fileId'])) {
    return { mode: o['mode'], at, fileId: o['fileId'] as FileId };
  }
  if (keys === 'at,mode,session' && o['mode'] === 'debrief' && typeof o['session'] === 'string' && SESSION_KEY.test(o['session'])) {
    return { mode: 'debrief', at, session: o['session'] as SessionKey };
  }
  return null;
}

/** POST /api/quiz/answer (#203): exactly `{quizId, questionId, choice}` (0–3) or `{quizId, questionId, line}` (1-based). */
export function parseQuizAnswer(value: unknown): QuizAnswerBody | null {
  const keys = bodyKeys(value);
  const o = value as Record<string, unknown>;
  if (typeof o?.['quizId'] !== 'string' || !QUIZ_ID.test(o['quizId']) || !questionId(o['questionId'])) return null;
  const head = { quizId: o['quizId'], questionId: o['questionId'] };
  if (keys === 'choice,questionId,quizId' && smallInt(o['choice'], 3)) return { ...head, choice: o['choice'] };
  if (keys === 'line,questionId,quizId' && smallInt(o['line'], 1_000_000) && o['line'] >= 1) return { ...head, line: o['line'] };
  return null;
}

/** POST /api/quiz/flag (#203): exactly `{quizId, questionId}`. */
export function parseQuizFlag(value: unknown): QuizFlagBody | null {
  const o = value as Record<string, unknown>;
  return bodyKeys(value) === 'questionId,quizId' && typeof o['quizId'] === 'string' && QUIZ_ID.test(o['quizId']) && questionId(o['questionId'])
    ? { quizId: o['quizId'], questionId: o['questionId'] } : null;
}

/** #203: a quiz (or drill) answer's status (see QuizOptions.quiz). */
export const quizStatus = (r: { ok: boolean; error?: string; head?: string | undefined }) => (r.ok ? 200 : r.head !== undefined ? 409 : r.error === 'not-found' ? 404 : 400);

type Answer = Promise<{ ok: boolean; error?: string; head?: string | undefined }>;

/**
 * #203: one write to the quiz module (a quiz's, or a call chain's, #204). The body is checked exactly before the
 * quiz module sees it; refusals are fixed text.
 */
export const quizPost = <B>(o: QuizOptions, path: string, parse: (v: unknown) => B | null, run: (q: QuizRoutes, body: B) => Answer) => route({
  method: 'POST', path,
  body: { what: 'quiz requests', parse, refused: 'not a quiz request' },
  handle: async (_req, res, body) => {
    if (!o.quiz) return notWired(res, { ok: false, error: 'the quiz is not available' });
    const r = await run(o.quiz, body);
    sendJson(res, quizStatus(r), r);
  },
});

export const quiz: Feature<QuizOptions> = {
  routes: (o) => [
    quizPost(o, AGENT_API.quizStart, parseQuizStart, (q, b) => q.start(b)),
    quizPost(o, AGENT_API.quizAnswer, parseQuizAnswer, (q, b) => q.answer(b)),
    quizPost(o, AGENT_API.quizFlag, parseQuizFlag, (q, b) => q.flag(b)),
    // #203: a file's lines at HEAD for pointing at a line, under what may be sent to the agent.
    route({
      method: 'GET', path: AGENT_API.quizFile,
      query: { parse: parseDiffQuery, refused: 'expected exactly fileId=<file id> and at=<full commit id>' },
      handle: async (_req, res, q) => {
        if (!o.quiz) return notWired(res, { ok: false, error: 'the quiz is not available' });
        const r = await o.quiz.file(q);
        sendJson(res, quizStatus(r), r);
      },
    }),
  ],
  wire: ({ repoDir, stateDir }) => ({
    quiz: quizRoutes({ repoDir, stateDir, readFile: (path, at) => headBlob(repoDir, path, at),
      bridge: { quizQuestions: (input) => quizQuestions({ repoDir, stateDir }, input), debriefQuestions: (input) => debriefQuestions({ repoDir, stateDir }, input),
        chainHops: (input) => chainHops({ repoDir, stateDir }, input) } }), // #204: call chains (their routes: ./chain.ts)
  }),
};
