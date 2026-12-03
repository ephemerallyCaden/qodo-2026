// The demo's quiz (#203, bridge §10): the quiz routes answered in the page, from recorded pools the real
// bridge wrote for a few showcase files (DemoQuiz), served by the same engine the server runs
// (src/core/quiz.ts) and labelled "recorded". Nothing is sent anywhere; a pass clears the file for this
// visit only (the demo client's fog), as every demo write does.
import { answer, askedPrompts, current, flag, flagAnswered, questionView, startQuiz, type QuizState } from '../../../src/core/quiz.js';
import type { DemoDebrief, DemoQuiz, QuizAnswerResult, QuizStartResult } from '../../../src/core/contract/quiz.js';
import type { FileId, SessionKey, Sha } from '../../../src/core/snapshot/types.js';
import type { QuizClient } from '../data/client.js';
import type { Checked } from '../model/validate.js';
import { isSha } from '../../../src/core/sha.js';

/**
 * A recorded pool as the engine runs it: one file's (DemoQuiz), or an agent session's (DemoDebrief, #213).
 * `key` keys what this visit asked and flagged; a retry asks the others first (§6).
 */
interface Pool { key: string; mode: 'file' | 'debrief'; files: { fileId: FileId; path: string; lines: readonly string[] }[]; questions: DemoQuiz['questions'] }
interface Running { pool: Pool; state: QuizState }

const filePool = (rec: DemoQuiz): Pool => ({ key: rec.fileId, mode: 'file', files: [{ fileId: rec.fileId, path: rec.path, lines: rec.lines }], questions: rec.questions });
const debriefPool = (rec: DemoDebrief): Pool => ({ key: rec.session, mode: 'debrief', files: rec.files, questions: rec.questions });

/**
 * A QuizClient over `recorded` (null: this file has none; `paths` are the files that have one, by path) and, for a
 * debrief, `debriefs` (null: no recording of that session). `head` is the dataset's head; `passed` records a
 * file's pass, after which the client's fog shows it clear.
 */
export function demoQuiz(recorded: (fileId: FileId) => Promise<DemoQuiz | null>, paths: () => Promise<{ fileId: FileId; path: string }[]>, head: () => Promise<Sha>, passed: (fileId: FileId) => Promise<void>,
  debriefs: (session: SessionKey) => Promise<DemoDebrief | null> = async () => null): QuizClient {
  const quizzes = new Map<string, Running>();
  /** Per pool: prompts already asked this visit, so a retry asks the others first (§6), and the flagged ones. */
  const asked = new Map<string, Set<string>>();
  const flagged = new Map<string, Set<string>>();
  /** Debriefs started this visit, by session: their files can be pointed at (`file`) like a recorded file's. */
  const opened = new Map<SessionKey, Pool>();
  let n = 0;
  const fileOf = (pool: Pool, path: string) => pool.files.find((f) => f.path === path);
  const view = (r: Running) => questionView(r.state, (path) => fileOf(r.pool, path)?.fileId)!;
  const finish = (r: Running) => { asked.set(r.pool.key, new Set([...(asked.get(r.pool.key) ?? []), ...askedPrompts(r.state)])); };
  /** What a pass clears: the file, or for a debrief each file a right answer cited (as the server's clearedBy). */
  const clearedBy = (r: Running): FileId[] => {
    if (r.pool.mode === 'file') return [r.pool.files[0]!.fileId];
    const right = new Set(r.state.asked.filter((a) => a.outcome === 'right').map((a) => r.state.pool[a.q]!.cite.path));
    return r.pool.files.filter((f) => right.has(f.path)).map((f) => f.fileId).sort();
  };

  return {
    async start(body): Promise<QuizStartResult> {
      const at = await head();
      if (body.at !== at) return { ok: false, error: 'unknown-head', head: at };
      let pool: Pool | null;
      if (body.mode === 'debrief') {
        const rec = await debriefs(body.session);
        pool = rec ? debriefPool(rec) : null;
        if (pool) opened.set(body.session, pool);
      } else {
        const rec = await recorded(body.fileId);
        pool = rec ? filePool(rec) : null;
      }
      if (!pool) {
        // the demo's dead end goes on: the files that have questions, with their ids, for the card's next-file action
        const has = await paths();
        return { ok: false, error: 'not-recorded', files: has.map((f) => f.path), fileIds: has.map((f) => f.fileId) };
      }
      // The site build checked every recorded question against its lines by the server's rule (web/demo/site.ts).
      const fresh = pool.questions.filter((q) => !flagged.get(pool.key)?.has(q.prompt));
      // A retry asks what it hasn't yet, while that can still make a quiz; past that, the whole pool again.
      const unasked = fresh.filter((q) => !asked.get(pool.key)?.has(q.prompt));
      let state = startQuiz(unasked);
      if (state.done) state = startQuiz(fresh);
      if (state.done) return { ok: false, error: 'no-questions' };
      const quizId = `demo${++n}`;
      const r = { pool, state };
      quizzes.set(quizId, r);
      return { ok: true, quizId, mode: pool.mode, at, files: pool.files.map((f) => ({ fileId: f.fileId, path: f.path })), question: view(r), recorded: true };
    },
    async answer(body): Promise<QuizAnswerResult> {
      const r = quizzes.get(body.quizId);
      const c = r && current(r.state);
      if (!r || !c || String(c.questionId) !== body.questionId) return { ok: false, error: 'not-found' };
      const q = r.state.pool[c.q]!;
      if ((q.kind === 'choice') !== ('choice' in body)) return { ok: false, error: 'not-found' };
      const a = answer(r.state, 'choice' in body ? { choice: body.choice } : { line: body.line })!;
      r.state = a.state;
      const lines = fileOf(r.pool, q.cite.path)?.lines ?? [];
      const out = { ok: true as const, correct: a.correct, explanation: q.explanation, cite: { ...q.cite, lines: lines.slice(q.cite.startLine - 1, q.cite.endLine) },
        ...(q.kind === 'choice' && q.answer !== undefined ? { answer: q.answer } : {}) };
      if (!a.state.done) return { ...out, next: view(r) };
      quizzes.delete(body.quizId);
      finish(r);
      if (!a.state.done.passed) return { ...out, done: { passed: false, cleared: [] } };
      const cleared = clearedBy(r);
      for (const fileId of cleared) await passed(fileId);
      return { ...out, done: { passed: true, cleared } };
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
        flagged.set(r.pool.key, new Set([...(flagged.get(r.pool.key) ?? []), back.question.prompt]));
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
      flagged.set(r.pool.key, new Set([...(flagged.get(r.pool.key) ?? []), f.question.prompt]));
      if (!f.state.done) return { ok: true, next: view(r) };
      quizzes.delete(body.quizId);
      finish(r);
      return { ok: true, done: { passed: false, cleared: [] } };
    },
    async file(fileId, at) {
      const h = await head();
      if (at !== h) return { ok: false, error: 'unknown-head', head: h };
      const rec = await recorded(fileId);
      if (rec) return { ok: true, fileId, path: rec.path, lines: rec.lines };
      // A debrief's file, once that debrief started (a point question is answered in its lines).
      for (const pool of opened.values()) {
        const f = pool.files.find((x) => x.fileId === fileId);
        if (f) return { ok: true, fileId, path: f.path, lines: [...f.lines] };
      }
      return { ok: false, error: 'not-found' };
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
  if (!isSha(v['blobSha'])) e.push('blobSha must be a blob id');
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

/**
 * #213: a recorded debrief's shape as the page reads it: a session key, 1–8 files each with its lines and
 * changed ranges, and 1–8 questions each citing lines of one of those files. Whether each cite meets a
 * changed range, by the server's own rule, the site build checks (web/demo/site.ts).
 */
export function checkDemoDebrief(v: unknown): Checked<DemoDebrief> {
  if (!isObj(v) || v['schemaVersion'] !== 'demo-debrief.1') return { ok: false, errors: ['a recorded debrief must be demo-debrief.1'] };
  const e: string[] = [];
  if (typeof v['session'] !== 'string' || !/^s_[0-9a-f]{12,64}$/.test(v['session'])) e.push('session must be a session key');
  if (typeof v['model'] !== 'string' || v['model'].length > 64) e.push('model must be a model name');
  const files = Array.isArray(v['files']) ? v['files'] : [];
  const fileOk = (f: unknown) => isObj(f) && typeof f['fileId'] === 'string' && /^f_[0-9a-f]{12,64}$/.test(f['fileId'])
    && typeof f['path'] === 'string' && f['path'].length > 0 && f['path'].length <= 4096
    && typeof f['blobSha'] === 'string' && isSha(f['blobSha'])
    && Array.isArray(f['lines']) && f['lines'].length > 0 && f['lines'].length <= 1500 && f['lines'].every((l) => typeof l === 'string' && l.length <= 4096)
    && Array.isArray(f['ranges']) && f['ranges'].length > 0 && f['ranges'].every((r) => Array.isArray(r) && r.length === 2 && r.every((x) => Number.isInteger(x) && x >= 1));
  if (files.length === 0 || files.length > 8 || !files.every(fileOk)) e.push('files must be 1–8 files, each with its lines and changed ranges');
  const lineCount = (path: unknown) => (files.find((f) => isObj(f) && f['path'] === path) as { lines?: unknown[] } | undefined)?.lines?.length ?? 0;
  const qs = v['questions'];
  const cites = (q: unknown) => isObj(q) && isObj(q['cite']) && lineCount(q['cite']['path']) > 0 && Number.isInteger(q['cite']['startLine']) && Number.isInteger(q['cite']['endLine'])
    && (q['cite']['startLine'] as number) >= 1 && (q['cite']['endLine'] as number) >= (q['cite']['startLine'] as number) && (q['cite']['endLine'] as number) <= lineCount(q['cite']['path'])
    && (q['kind'] === 'point' || (q['kind'] === 'choice' && Array.isArray(q['choices']) && q['choices'].length === 4 && Number.isInteger(q['answer'])))
    && [1, 2, 3].includes(q['difficulty'] as number) && typeof q['prompt'] === 'string' && typeof q['explanation'] === 'string';
  if (!Array.isArray(qs) || qs.length === 0 || qs.length > 8 || !qs.every(cites)) e.push("questions must be 1–8 questions citing lines of the debrief's files");
  return e.length === 0 ? { ok: true, value: v as unknown as DemoDebrief } : { ok: false, errors: e };
}
