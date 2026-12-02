// The quiz routes' answers arrive as untrusted JSON (the local server, or the demo's page), and the agent
// wrote their text, so every field the mission panel reads is checked here and a bad answer is refused with
// a reason, as every other route's is. Text is bounded and only ever shown through textContent.
import { QUIZ_MAX, type QuizAnswerResult, type QuizFileResult, type QuizFlagResult, type QuizStartResult } from '../../../src/core/contract/quiz.js';
import type { Checked } from '../model/validate.js';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const FILE_ID = /^f_[0-9a-f]{12,64}$/;
const QUIZ_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** The longest path, line and agent text shown (the bridge's own limits are tighter, §5). */
const MAX_PATH = 4096;
const MAX_LINE = 4096;
const MAX_LINES = 1500;
const str = (v: unknown, max: number, empty = false): v is string => typeof v === 'string' && v.length <= max && (empty || v.length > 0);
const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

const REASONS = ['unasked', 'declined', 'not-installed', 'not-logged-in', 'too-old', 'cap-reached', 'timeout', 'invalid-output', 'agent-error', 'not-sendable'];
const WHY = ['secret', 'excluded', 'too-large'];

function questionProblems(v: unknown): string[] {
  if (!isObj(v)) return ['the question must be an object'];
  const e: string[] = [];
  const keys = Object.keys(v).sort().join(',');
  if (!int(v['questionId'], 0, 1000)) e.push('questionId must be a small integer');
  if (!int(v['answered'], 0, QUIZ_MAX)) e.push(`answered must be 0–${QUIZ_MAX}`);
  if (!int(v['difficulty'], 1, 3)) e.push('difficulty must be 1, 2 or 3');
  if (!str(v['prompt'], 300)) e.push('prompt must be text of at most 300 characters');
  if (v['kind'] === 'choice') {
    const c = v['choices'];
    if (!Array.isArray(c) || c.length !== 4 || !c.every((x) => str(x, 120)) || new Set(c).size !== 4) e.push('a choice question has four distinct choices');
    if (keys !== 'answered,choices,difficulty,kind,prompt,questionId') e.push('a choice question carries no other fields');
  } else if (v['kind'] === 'point') {
    if (typeof v['fileId'] !== 'string' || !FILE_ID.test(v['fileId'])) e.push('a point question names its file');
    if (keys !== 'answered,difficulty,fileId,kind,prompt,questionId') e.push('a point question carries no other fields');
  } else e.push('kind must be choice or point');
  return e;
}

const citeProblems = (v: unknown): string[] => {
  if (!isObj(v)) return ['cite must be an object'];
  const ok = str(v['path'], MAX_PATH) && int(v['startLine'], 1, MAX_LINES) && int(v['endLine'], v['startLine'] as number, MAX_LINES)
    && Array.isArray(v['lines']) && v['lines'].length === (v['endLine'] as number) - (v['startLine'] as number) + 1 && v['lines'].every((l) => str(l, MAX_LINE, true));
  return ok ? [] : ['cite must be a path, a line range and exactly its lines'];
};

const doneProblems = (v: unknown): string[] =>
  isObj(v) && typeof v['passed'] === 'boolean' && Array.isArray(v['cleared']) && v['cleared'].every((x) => typeof x === 'string' && FILE_ID.test(x))
    && (v['passed'] || v['cleared'].length === 0) ? [] : ['done must say passed and the files it cleared (none when not passed)'];

const done = <T>(errors: string[], v: unknown): Checked<T> => (errors.length === 0 ? { ok: true, value: v as T } : { ok: false, errors: errors.slice(0, 8) });

/** A refusal every quiz route can give: the head moved (409), with the current head. */
const unknownHead = (v: Obj) => v['error'] === 'unknown-head' && typeof v['head'] === 'string' && SHA.test(v['head']);

export function checkQuizStart(v: unknown): Checked<QuizStartResult> {
  if (!isObj(v)) return { ok: false, errors: ['the quiz answer must be an object'] };
  if (v['ok'] !== true) {
    const e = v['error'];
    const fine = unknownHead(v)
      || (e === 'unavailable' && typeof v['reason'] === 'string' && REASONS.includes(v['reason']) && (v['detail'] === undefined || str(v['detail'], 300, true)))
      || (e === 'not-sendable' && typeof v['why'] === 'string' && WHY.includes(v['why']))
      || ['no-such-file', 'no-such-session', 'no-change', 'no-questions'].includes(e as string);
    return done(fine ? [] : ['an unknown refusal'], v);
  }
  const e: string[] = [];
  if (typeof v['quizId'] !== 'string' || !QUIZ_ID.test(v['quizId'])) e.push('quizId must be an id');
  if (!['file', 'change', 'debrief'].includes(v['mode'] as string)) e.push('mode must be file, change or debrief');
  const files = v['files'];
  if (!Array.isArray(files) || files.length === 0 || files.length > 16 || !files.every((f) => isObj(f) && typeof f['fileId'] === 'string' && FILE_ID.test(f['fileId']) && str(f['path'], MAX_PATH))) {
    e.push('files must list the quiz\'s files');
  }
  e.push(...questionProblems(v['question']));
  const q = v['question'] as Obj | undefined;
  if (q?.['kind'] === 'point' && Array.isArray(files) && !files.some((f) => isObj(f) && f['fileId'] === q['fileId'])) e.push('a point question names one of the quiz\'s files');
  if (v['recorded'] !== undefined && typeof v['recorded'] !== 'boolean') e.push('recorded must be a boolean');
  return done(e, v);
}

export function checkQuizAnswer(v: unknown): Checked<QuizAnswerResult> {
  if (!isObj(v)) return { ok: false, errors: ['the quiz answer must be an object'] };
  if (v['ok'] !== true) return done(unknownHead(v) || ['no-such-quiz', 'not-this-question', 'bad-answer'].includes(v['error'] as string) ? [] : ['an unknown refusal'], v);
  const e: string[] = [];
  if (typeof v['correct'] !== 'boolean') e.push('correct must be a boolean');
  if (!str(v['explanation'], 400, true)) e.push('explanation must be text of at most 400 characters');
  e.push(...citeProblems(v['cite']));
  if (v['answer'] !== undefined && !int(v['answer'], 0, 3)) e.push('answer must be a choice index');
  if ((v['next'] === undefined) === (v['done'] === undefined)) e.push('an answer has a next question or an end, never both');
  if (v['next'] !== undefined) e.push(...questionProblems(v['next']));
  if (v['done'] !== undefined) e.push(...doneProblems(v['done']));
  return done(e, v);
}

export function checkQuizFlag(v: unknown): Checked<QuizFlagResult> {
  if (!isObj(v)) return { ok: false, errors: ['the quiz answer must be an object'] };
  if (v['ok'] !== true) return done(['no-such-quiz', 'not-this-question'].includes(v['error'] as string) ? [] : ['an unknown refusal'], v);
  if ((v['next'] === undefined) === (v['done'] === undefined)) return { ok: false, errors: ['a flag has a next question or an end, never both'] };
  return done(v['next'] !== undefined ? questionProblems(v['next']) : doneProblems(v['done']), v);
}

export function checkQuizFile(v: unknown): Checked<QuizFileResult> {
  if (!isObj(v)) return { ok: false, errors: ['the file must be an object'] };
  if (v['ok'] !== true) {
    const fine = unknownHead(v) || (v['error'] === 'not-sendable' && WHY.includes(v['why'] as string)) || v['error'] === 'no-such-file';
    return done(fine ? [] : ['an unknown refusal'], v);
  }
  const ok = typeof v['fileId'] === 'string' && FILE_ID.test(v['fileId']) && typeof v['at'] === 'string' && SHA.test(v['at']) && str(v['path'], MAX_PATH)
    && Array.isArray(v['lines']) && v['lines'].length <= MAX_LINES && v['lines'].every((l) => str(l, MAX_LINE, true));
  return done(ok ? [] : ['a file is its id, head, path and at most 1,500 lines'], v);
}

