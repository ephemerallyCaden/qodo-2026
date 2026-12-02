// The quiz module (#203, docs/contracts/agent-bridge.md §6–§8): POST /api/quiz/start, /answer and /flag,
// and GET /api/quiz/file. Quizzes live in this server's memory only: the pool, its answers and cites never
// leave it before the user has answered (a QuestionView carries neither). The questions come from the
// agent bridge (§4, injected), are checked again here (citeHolds), and are served by the pure engine
// (src/core/quiz.ts). When the engine says passed, this module, and only this one, records the pass with
// writeQuizPass once per cleared file at the quiz's own head (AGENTS.md Rule 6: fog clears only when a
// question is answered). No route takes a file to clear.
import { randomBytes } from 'node:crypto';
import type { FileId, SessionKey, Sha } from '../core/snapshot/types.js';
import { changeSinceClear } from '../core/fog/index.js';
import type { NotSendable, QuestionView, QuizAnswerBody, QuizAnswerResult, QuizFileResult, QuizFlagBody, QuizFlagResult, QuizMode, QuizStart, QuizStartResult } from '../core/contract/quiz.js';
import { answer, askedPrompts, citeHolds, current, flag, newSideRanges, questionHash, questionView, startQuiz, type PoolQuestion, type QuizFile, type QuizState } from '../core/quiz.js';
import { emptyTreeFor } from '../scan/repo.js';
import { fileDiff, firstParent } from '../scan/diff.js';
import { gitRunner } from '../scan/git.js';
import { openFogSource, readChart, writeQuizPass, type FogSource } from '../state/chart.js';

/** A file at HEAD as the bridge may send it (§9), or why it may not be. */
export type SendableFile = { ok: true; blobSha: string; lines: string[] } | { ok: false; why: NotSendable };

/** What the bridge answers a question request with (§4). `reason` is an AgentReason. */
export type PoolAnswer = { ok: true; questions: PoolQuestion[]; cached: boolean; model: string } | { ok: false; reason: string; detail?: string };

export interface QuizInput {
  fileId: FileId; path: string; blobSha: string; lines: string[];
  change?: { base: Sha; ranges: [number, number][] };
  round: number; avoid: string[];
}
export interface DebriefInput { sessionKey: SessionKey; files: { fileId: FileId; path: string; blobSha: string; lines: string[]; ranges: [number, number][] }[] }

/** The bridge's two question calls (§4): src/agent/bridge.ts in `commet open`, recorded pools in tests. */
export interface QuizBridge {
  quizQuestions(input: QuizInput): Promise<PoolAnswer>;
  debriefQuestions(input: DebriefInput): Promise<PoolAnswer>;
}

export interface QuizDeps {
  /** The worktree `commet open` serves. */
  repoDir: string;
  bridge: QuizBridge;
  /** A file at HEAD under §9's rules (HEAD blobs only, no symlinks, secrets and exclusions refused, size limits). */
  readFile(path: string): Promise<SendableFile>;
  /** quiz-flags.json (src/state/quiz-flags.ts). */
  flags: { read(blobSha: string): Promise<string[]>; add(blobSha: string, hash: string): Promise<void> };
  /** Test seam: a new quiz id. */
  newId?: () => string;
}

/** Quizzes kept at once; past it the oldest is dropped (its id then answers no-such-quiz). */
export const MAX_QUIZZES = 32;
/** A debrief asks about at most this many of a session's files. */
export const MAX_DEBRIEF_FILES = 8;

interface Quiz {
  mode: QuizMode;
  at: Sha;
  files: (QuizFile & { fileId: FileId; blobSha: string })[];
  state: QuizState;
  /** The retry key: the next quiz on the same thing is round + 1, avoiding these prompts (§6). */
  key: string;
}

export interface QuizRoutes {
  start(body: QuizStart): Promise<QuizStartResult>;
  answer(body: QuizAnswerBody): Promise<QuizAnswerResult>;
  flag(body: QuizFlagBody): Promise<QuizFlagResult>;
  file(q: { fileId: FileId; at: Sha }): Promise<QuizFileResult>;
}

const sorted = <T>(xs: Iterable<T>, by: (x: T) => string) => [...xs].sort((a, b) => (by(a) < by(b) ? -1 : by(a) > by(b) ? 1 : 0));

export function quizRoutes(deps: QuizDeps): QuizRoutes {
  const quizzes = new Map<string, Quiz>();
  const rounds = new Map<string, { round: number; avoid: string[] }>();
  const newId = deps.newId ?? (() => randomBytes(16).toString('base64url'));
  const git = () => gitRunner(deps.repoDir);

  /** A finished quiz: the next one on the same thing is a fresh round that avoids what this one asked. */
  const finish = (id: string, quiz: Quiz) => {
    quizzes.delete(id);
    const r = rounds.get(quiz.key) ?? { round: 0, avoid: [] };
    rounds.set(quiz.key, { round: r.round + 1, avoid: [...new Set([...r.avoid, ...askedPrompts(quiz.state)])] });
  };

  const view = (quiz: Quiz): QuestionView | null => questionView(quiz.state, (path) => quiz.files.find((f) => f.path === path)?.fileId);

  /** A checked pool, served: the quiz, or why there isn't one. */
  async function begin(src: FogSource, mode: QuizMode, files: Quiz['files'], key: string, got: PoolAnswer,
    ranges?: Map<string, [number, number][]>): Promise<QuizStartResult> {
    if (!got.ok) return got.reason === 'not-sendable' ? { ok: false, error: 'not-sendable', why: 'excluded' } : { ok: false, error: 'unavailable', reason: got.reason, ...(got.detail ? { detail: got.detail } : {}) };
    const flagged = new Set((await Promise.all(files.map((f) => deps.flags.read(f.blobSha)))).flat());
    const pool = got.questions.filter((q) => !flagged.has(questionHash(q)) && citeHolds(q, files, ranges));
    const state = startQuiz(pool);
    const quiz: Quiz = { mode, at: src.base.snapshot.repo.head, files, state, key };
    if (state.done) {
      // Nothing left to ask from this pool (flags used it up): the next start asks for a fresh one.
      finish('', quiz);
      return { ok: false, error: 'no-questions' };
    }
    const id = newId();
    quizzes.set(id, quiz);
    while (quizzes.size > MAX_QUIZZES) quizzes.delete(quizzes.keys().next().value!);
    return { ok: true, quizId: id, mode, files: files.map((f) => ({ fileId: f.fileId, path: f.path })), question: view(quiz)! };
  }

  async function startFile(src: FogSource, fileId: FileId, mode: 'file' | 'change'): Promise<QuizStartResult> {
    const head = src.base.snapshot.repo.head;
    const entry = src.base.files.find((f) => f.id === fileId);
    if (!entry) return { ok: false, error: 'no-such-file' };
    // U2: a file cleared before and changed since is asked about the change only; `mode: 'file'` turns into it.
    const since = changeSinceClear(src.base, await readChart(src.dir), fileId);
    if (mode === 'change' && !since) return { ok: false, error: 'no-change' };
    const sent = await deps.readFile(entry.path);
    if (!sent.ok) return { ok: false, error: 'not-sendable', why: sent.why };
    let ranges: [number, number][] = [];
    if (since) {
      const diff = await fileDiff(git(), since.base, head, since.oldPath ? [entry.path, since.oldPath] : [entry.path]);
      ranges = newSideRanges(diff.sections.find((s) => s.path === entry.path)?.hunks.map((h) => h.header) ?? []);
    }
    // A change with no new-side hunk (a rename, a deletion of the whole content) is quizzed as the whole file.
    if (mode === 'change' && ranges.length === 0) return { ok: false, error: 'no-change' };
    const asChange = ranges.length > 0 ? { base: since!.base, ranges } : null;
    const key = `${asChange ? 'change' : 'file'}\0${fileId}\0${sent.blobSha}`;
    const r = rounds.get(key) ?? { round: 0, avoid: [] };
    const got = await deps.bridge.quizQuestions({ fileId, path: entry.path, blobSha: sent.blobSha, lines: sent.lines, ...(asChange ? { change: asChange } : {}), round: r.round, avoid: r.avoid });
    const files = [{ fileId, path: entry.path, lines: sent.lines, blobSha: sent.blobSha }];
    return begin(src, asChange ? 'change' : 'file', files, key, got, asChange ? new Map([[entry.path, ranges]]) : undefined);
  }

  /** U15: a quiz on what one agent session changed, over its files at HEAD, cites inside its changes. */
  async function startDebrief(src: FogSource, sessionKey: SessionKey): Promise<QuizStartResult> {
    const head = src.base.snapshot.repo.head;
    const s = (src.base.snapshot.sessions ?? []).find((x) => x.key === sessionKey);
    if (!s || s.inferred !== false) return { ok: false, error: 'no-such-session' };
    // The session's oldest commit in the window: its changes are what lies between that commit's parent and HEAD.
    const seqs = s.commits.map((c) => src.base.seqOf.get(c)).filter((n): n is number => n !== undefined);
    if (seqs.length === 0) return { ok: false, error: 'no-change' };
    const oldest = src.base.snapshot.commits.find((c) => c.seq === Math.min(...seqs))!.sha;
    const base = (await firstParent(git(), oldest)) ?? emptyTreeFor(head);
    const byId = new Map(src.base.files.map((f) => [f.id, f]));
    const entries = s.files.map((id) => byId.get(id)).filter((f) => f !== undefined).slice(0, MAX_DEBRIEF_FILES);
    if (entries.length === 0) return { ok: false, error: 'no-change' };
    const diff = await fileDiff(git(), base, head, entries.map((f) => f.path));
    const files: Quiz['files'] = [];
    const ranges = new Map<string, [number, number][]>();
    let refused: NotSendable | null = null;
    for (const f of entries) {
      const hunks = diff.sections.find((x) => x.path === f.path)?.hunks ?? [];
      const rs = newSideRanges(hunks.map((h) => h.header));
      if (rs.length === 0) continue;
      const sent = await deps.readFile(f.path);
      if (!sent.ok) { refused ??= sent.why; continue; } // refused whole, never redacted (§9)
      files.push({ fileId: f.id, path: f.path, lines: sent.lines, blobSha: sent.blobSha });
      ranges.set(f.path, rs);
    }
    if (files.length === 0) return refused ? { ok: false, error: 'not-sendable', why: refused } : { ok: false, error: 'no-change' };
    const key = `debrief\0${sessionKey}\0${sorted(files, (f) => f.fileId).map((f) => `${f.fileId}:${f.blobSha}`).join(',')}`;
    const got = await deps.bridge.debriefQuestions({ sessionKey, files: files.map((f) => ({ fileId: f.fileId, path: f.path, blobSha: f.blobSha, lines: [...f.lines], ranges: ranges.get(f.path)! })) });
    return begin(src, 'debrief', files, key, got, ranges);
  }

  /** The files a passed quiz clears: its one file, or, for a debrief, each file a right answer cited. */
  const clearedBy = (quiz: Quiz): FileId[] => {
    if (quiz.mode !== 'debrief') return [quiz.files[0]!.fileId];
    const right = quiz.state.asked.filter((a) => a.outcome === 'right').map((a) => quiz.state.pool[a.q]!.cite.path);
    return sorted(new Set(quiz.files.filter((f) => right.includes(f.path)).map((f) => f.fileId)), (x) => x);
  };

  return {
    async start(body) {
      const src = await openFogSource(deps.repoDir);
      const head = src.base.snapshot.repo.head;
      if (body.at !== head) return { ok: false, error: 'unknown-head', head };
      return body.mode === 'debrief' ? startDebrief(src, body.session) : startFile(src, body.fileId, body.mode);
    },

    async answer(body) {
      const quiz = quizzes.get(body.quizId);
      if (!quiz) return { ok: false, error: 'no-such-quiz' };
      const c = current(quiz.state);
      if (!c || c.questionId !== body.questionId) return { ok: false, error: 'not-this-question' };
      const q = quiz.state.pool[c.q]!;
      const file = quiz.files.find((f) => f.path === q.cite.path)!;
      const ok = q.kind === 'choice' ? 'choice' in body && body.choice >= 0 && body.choice <= 3 : 'line' in body && body.line >= 1 && body.line <= file.lines.length;
      if (!ok) return { ok: false, error: 'bad-answer' };
      // Settled before anything is awaited, so a second answer to the same question is refused, never graded twice.
      const r = answer(quiz.state, 'choice' in body ? { choice: body.choice } : { line: body.line })!;
      quiz.state = r.state;
      const out = {
        ok: true as const, correct: r.correct, explanation: q.explanation,
        cite: { ...q.cite, lines: file.lines.slice(q.cite.startLine - 1, q.cite.endLine) },
        ...(q.kind === 'choice' ? { answer: q.answer! } : {}),
      };
      if (!r.state.done) return { ...out, next: view(quiz)! };
      finish(body.quizId, quiz);
      if (!r.state.done.passed) return { ...out, done: { passed: false, cleared: [] } };
      const cleared = clearedBy(quiz);
      for (const fileId of cleared) {
        const w = await writeQuizPass(await openFogSource(deps.repoDir), { fileId, at: quiz.at });
        // The quiz's head left the window (or its file did) while it ran: nothing is cleared that wasn't asked about.
        if (!w.ok) return { ok: false, error: 'unknown-head', head: w.head ?? (await openFogSource(deps.repoDir)).base.snapshot.repo.head };
      }
      return { ...out, done: { passed: true, cleared } };
    },

    async flag(body) {
      const quiz = quizzes.get(body.quizId);
      if (!quiz) return { ok: false, error: 'no-such-quiz' };
      const c = current(quiz.state);
      if (!c || c.questionId !== body.questionId) return { ok: false, error: 'not-this-question' };
      const r = flag(quiz.state)!;
      quiz.state = r.state;
      if (r.state.done) finish(body.quizId, quiz);
      const file = quiz.files.find((f) => f.path === r.question.cite.path)!;
      await deps.flags.add(file.blobSha, questionHash(r.question));
      return r.state.done ? { ok: true, done: { passed: false, cleared: [] } } : { ok: true, next: view(quiz)! };
    },

    async file(q) {
      const src = await openFogSource(deps.repoDir);
      const head = src.base.snapshot.repo.head;
      if (q.at !== head) return { ok: false, error: 'unknown-head', head };
      const entry = src.base.files.find((f) => f.id === q.fileId);
      if (!entry) return { ok: false, error: 'no-such-file' };
      const sent = await deps.readFile(entry.path);
      if (!sent.ok) return { ok: false, error: 'not-sendable', why: sent.why };
      return { ok: true, fileId: q.fileId, at: head, path: entry.path, lines: sent.lines };
    },
  };
}
