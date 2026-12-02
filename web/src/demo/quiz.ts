// The demo's quiz (#203, bridge §10): the quiz routes answered in the page, from recorded pools the real
// bridge wrote for a few showcase files (DemoQuiz), served by the same engine the server runs
// (src/core/quiz.ts) and labelled "recorded". Nothing is sent anywhere; a pass clears the file for this
// visit only (the demo client's fog), as every demo write does.
import { answer, askedPrompts, current, flag, flagAnswered, questionView, startQuiz, type QuizState } from '../../../src/core/quiz.js';
import type { DemoQuiz, QuizAnswerResult, QuizStartResult } from '../../../src/core/contract/quiz.js';
import type { FileId, Sha } from '../../../src/core/snapshot/types.js';
import type { QuizClient } from '../data/client.js';
import type { Checked } from '../model/validate.js';

interface Running { rec: DemoQuiz; state: QuizState }

/**
 * A QuizClient over `recorded` (null: this file has none; `paths` are the files that have one). `head` is the
 * dataset's head; `passed` records a pass, after which the client's fog shows the file clear.
 */
export function demoQuiz(recorded: (fileId: FileId) => Promise<DemoQuiz | null>, paths: () => Promise<string[]>, head: () => Promise<Sha>, passed: (fileId: FileId) => Promise<void>): QuizClient {
  const quizzes = new Map<string, Running>();
  /** Per file: prompts already asked this visit, so a retry asks the others first (§6), and the flagged ones. */
  const asked = new Map<FileId, Set<string>>();
  const flagged = new Map<FileId, Set<string>>();
  let n = 0;
  const view = (r: Running) => questionView(r.state, () => r.rec.fileId)!;
  const finish = (r: Running) => { asked.set(r.rec.fileId, new Set([...(asked.get(r.rec.fileId) ?? []), ...askedPrompts(r.state)])); };

  return {
    async start(body): Promise<QuizStartResult> {
      const at = await head();
      if (body.at !== at) return { ok: false, error: 'unknown-head', head: at };
      const rec = body.mode === 'debrief' ? null : await recorded(body.fileId);
      if (!rec) return { ok: false, error: 'not-recorded', files: await paths() };
      // The site build checked every recorded question against its lines by the server's rule (web/demo/site.ts).
      const fresh = rec.questions.filter((q) => !flagged.get(rec.fileId)?.has(q.prompt));
      // A retry asks what it hasn't yet, while that can still make a quiz; past that, the whole pool again.
      const unasked = fresh.filter((q) => !asked.get(rec.fileId)?.has(q.prompt));
      let state = startQuiz(unasked);
      if (state.done) state = startQuiz(fresh);
      if (state.done) return { ok: false, error: 'no-questions' };
      const quizId = `demo${++n}`;
      const r = { rec, state };
      quizzes.set(quizId, r);
      return { ok: true, quizId, mode: 'file', at, files: [{ fileId: rec.fileId, path: rec.path }], question: view(r), recorded: true };
    },
    async answer(body): Promise<QuizAnswerResult> {
      const r = quizzes.get(body.quizId);
      const c = r && current(r.state);
      if (!r || !c || String(c.questionId) !== body.questionId) return { ok: false, error: 'not-found' };
      const q = r.state.pool[c.q]!;
      if ((q.kind === 'choice') !== ('choice' in body)) return { ok: false, error: 'not-found' };
      const a = answer(r.state, 'choice' in body ? { choice: body.choice } : { line: body.line })!;
      r.state = a.state;
      const out = { ok: true as const, correct: a.correct, explanation: q.explanation, cite: { ...q.cite, lines: r.rec.lines.slice(q.cite.startLine - 1, q.cite.endLine) },
        ...(q.kind === 'choice' && q.answer !== undefined ? { answer: q.answer } : {}) };
      if (!a.state.done) return { ...out, next: view(r) };
      quizzes.delete(body.quizId);
      finish(r);
      if (!a.state.done.passed) return { ...out, done: { passed: false, cleared: [] } };
      await passed(r.rec.fileId);
      return { ...out, done: { passed: true, cleared: [r.rec.fileId] } };
    },
    async flag(body) {
      const r = quizzes.get(body.quizId);
      const c = r && current(r.state);
      if (!r || !c) return { ok: false, error: 'not-found' };
      // The question just answered, flagged once its explanation showed: un-counted, as the server does (Qodo 25f52851).
      if (String(c.questionId - 1) === body.questionId) {
        const back = flagAnswered(r.state, c.questionId - 1);
        if (!back) return { ok: false, error: 'not-found' };
        r.state = back.state;
        flagged.set(r.rec.fileId, new Set([...(flagged.get(r.rec.fileId) ?? []), back.question.prompt]));
        // As the server: once a quiz, and when the rule is out of reach without it, the quiz is over (Qodo 54377128, 49ab5dcf).
        if (back.state.done) {
          quizzes.delete(body.quizId);
          finish(r);
          return { ok: true, done: { passed: false, cleared: [] } };
        }
        return { ok: true, next: view(r) };
      }
      if (String(c.questionId) !== body.questionId) return { ok: false, error: 'not-found' };
      const f = flag(r.state)!;
      r.state = f.state;
      flagged.set(r.rec.fileId, new Set([...(flagged.get(r.rec.fileId) ?? []), f.question.prompt]));
      if (!f.state.done) return { ok: true, next: view(r) };
      quizzes.delete(body.quizId);
      finish(r);
      return { ok: true, done: { passed: false, cleared: [] } };
    },
    async file(fileId, at) {
      const h = await head();
      if (at !== h) return { ok: false, error: 'unknown-head', head: h };
      const rec = await recorded(fileId);
      return rec ? { ok: true, fileId, path: rec.path, lines: rec.lines } : { ok: false, error: 'not-found' };
    },
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * A recorded pool's shape as the page reads it (untrusted JSON, like every answer). Whether each question
 * holds on its lines, by the server's own rule, the site build checks (web/demo/site.ts), so the page
 * needn't load that rule's hashing.
 */
export function checkDemoQuiz(v: unknown): Checked<DemoQuiz> {
  if (!isObj(v) || v['schemaVersion'] !== 'demo-quiz.1') return { ok: false, errors: ['a recorded quiz must be demo-quiz.1'] };
  const e: string[] = [];
  if (typeof v['fileId'] !== 'string' || !/^f_[0-9a-f]{12,64}$/.test(v['fileId'])) e.push('fileId must be a file id');
  if (typeof v['path'] !== 'string' || v['path'].length === 0 || v['path'].length > 4096) e.push('path must be a path');
  if (typeof v['blobSha'] !== 'string' || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(v['blobSha'])) e.push('blobSha must be a blob id');
  if (typeof v['model'] !== 'string' || v['model'].length > 64) e.push('model must be a model name');
  const lines = v['lines'];
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 1500 || !lines.every((l) => typeof l === 'string' && l.length <= 4096)) e.push('lines must be the file\'s lines');
  const qs = v['questions'];
  const cites = (q: unknown) => isObj(q) && isObj(q['cite']) && q['cite']['path'] === v['path'] && Number.isInteger(q['cite']['startLine']) && Number.isInteger(q['cite']['endLine'])
    && (q['cite']['startLine'] as number) >= 1 && (q['cite']['endLine'] as number) >= (q['cite']['startLine'] as number) && (q['cite']['endLine'] as number) <= (Array.isArray(lines) ? lines.length : 0)
    && (q['kind'] === 'point' || (q['kind'] === 'choice' && Array.isArray(q['choices']) && q['choices'].length === 4 && Number.isInteger(q['answer'])))
    && [1, 2, 3].includes(q['difficulty'] as number) && typeof q['prompt'] === 'string' && typeof q['explanation'] === 'string';
  if (!Array.isArray(qs) || qs.length === 0 || qs.length > 8 || !qs.every(cites)) e.push('questions must be 1–8 questions citing lines of this file');
  return e.length === 0 ? { ok: true, value: v as unknown as DemoQuiz } : { ok: false, errors: e };
}
