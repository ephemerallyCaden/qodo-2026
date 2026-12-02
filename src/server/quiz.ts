// The quiz module (#203, docs/contracts/agent-bridge.md §6–§8): POST /api/quiz/start, /answer and /flag,
// and GET /api/quiz/file. Quizzes live in this server's memory only: the pool, its answers and cites never
// leave it before the user has answered (a QuestionView carries neither). The questions come from the
// agent bridge (§4, injected), are checked again here (the bridge's own rule, `questionProblem`), and are served by
// the pure engine (src/core/quiz.ts). When the engine says passed, this module, and only this one, records
// the pass with writeQuizPass once per cleared file at the quiz's own head (AGENTS.md Rule 6: fog clears
// only when a question is answered). No route takes a file to clear.
import { randomBytes } from 'node:crypto';
import { questionHash, questionProblem, type CheckFile } from '../core/agent-check.js';
import { byCodepoint } from '../core/canonical-json.js';
import type { DebriefInput, LineRange, QuestionsResult, QuizInput } from '../core/contract/agent.js';
import type { QuizPass } from '../core/contract/fog.js';
import type { NotSendableWhy, QuestionView, QuizAnswerBody, QuizAnswerResult, QuizFileQuery, QuizFileResult, QuizFlagBody, QuizFlagResult, QuizMode, QuizStartBody, QuizStartResult } from '../core/contract/quiz.js';
import { changeSinceClear, fileIdOf } from '../core/fog/index.js';
import { answer, askedPrompts, current, flag, flagAnswered, newSideRanges, questionView, startQuiz, type QuizState } from '../core/quiz.js';
import type { FileId, SessionKey, Sha } from '../core/snapshot/types.js';
import type { HeadBlob } from '../agent/send.js';
import { emptyTreeFor } from '../scan/repo.js';
import { fileDiff, firstParent } from '../scan/diff.js';
import { gitRunner } from '../scan/git.js';
import { addQuizFlag, readQuizFlags } from '../state/agent.js';
import { openFogSource, readChart, writeQuizPass, type FogSource } from '../state/chart.js';

/** The bridge's two question calls (§4), bound to the state dir: src/agent/bridge.ts in `commet open`, recorded pools in tests. */
export interface QuizBridge {
  quizQuestions(input: QuizInput): Promise<QuestionsResult>;
  debriefQuestions(input: DebriefInput): Promise<QuestionsResult>;
}

export interface QuizDeps {
  /** The worktree `commet open` serves. */
  repoDir: string;
  /** Its `.git/commet`, for quiz-flags.json. */
  stateDir: string;
  bridge: QuizBridge;
  /**
   * A file at commit `at` under §9's rules (src/agent/send.ts headBlob): committed blobs only, no symlinks,
   * secrets and exclusions refused. Always the quiz's own `at`, never the moving HEAD (Qodo ab1a9bc7), so the
   * questions and the pass describe the same version.
   */
  readFile(path: string, at: Sha): Promise<HeadBlob>;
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
  /** Each file by its id at HEAD; `atId` is the id it had at `at` when a later rename changed it (a debrief, Qodo 47750bb7). */
  files: (CheckFile & { fileId: FileId; blobSha: string; atId?: FileId })[];
  /** A change quiz or a debrief: every cite must meet a changed hunk. */
  change: boolean;
  state: QuizState;
  /** The retry key: the next quiz on the same thing is round + 1, avoiding these prompts (§6). */
  key: string;
}

export interface QuizRoutes {
  start(body: QuizStartBody): Promise<QuizStartResult>;
  answer(body: QuizAnswerBody): Promise<QuizAnswerResult>;
  flag(body: QuizFlagBody): Promise<QuizFlagResult>;
  file(q: QuizFileQuery): Promise<QuizFileResult>;
}

const WHYS: readonly string[] = ['secret', 'excluded', 'too-large', 'empty'];
const isWhy = (v: unknown): v is NotSendableWhy => typeof v === 'string' && WHYS.includes(v);

const sorted = <T>(xs: Iterable<T>, by: (x: T) => string) => [...xs].sort((a, b) => byCodepoint(by(a), by(b)));

/**
 * Records a passed quiz or a found drill (#206): each pass a file id at the head it was asked at. The one
 * place a quiz pass is written (AGENTS.md Rule 6). All or nothing (Qodo 3f60a407): one write for every
 * file, and when a head (or a file) left the window meanwhile, `unknown-head` with the current head, so
 * nothing is cleared that wasn't asked about at that version.
 */
export async function recordPasses(repoDir: string, passes: readonly QuizPass[]): Promise<{ ok: true } | { ok: false; error: 'unknown-head'; head: Sha }> {
  const w = await writeQuizPass(await openFogSource(repoDir), passes);
  return w.ok ? { ok: true } : { ok: false, error: 'unknown-head', head: w.head ?? (await openFogSource(repoDir)).base.snapshot.repo.head };
}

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
  /** `at`: the commit the quiz is on (HEAD for a file or change quiz; a debrief's session's newest commit). */
  async function begin(src: FogSource, mode: QuizMode, files: Quiz['files'], key: string, got: QuestionsResult, at: Sha = src.base.snapshot.repo.head): Promise<QuizStartResult> {
    if (!got.ok) {
      // The bridge's own reason (too-large, secret, empty …) is passed on, never flattened to excluded (Qodo dad521d7).
      if (got.reason === 'not-sendable') return { ok: false, error: 'not-sendable', why: isWhy(got.detail) ? got.detail : 'excluded' };
      // The bridge's own refusal of an empty change (no call made): this module checks first, so only a race reaches it.
      if (got.reason === 'agent-error' && got.detail === 'nothing changed') return { ok: false, error: 'no-change' };
      return { ok: false, error: 'unavailable', reason: got.reason, ...(got.detail ? { detail: got.detail } : {}) };
    }
    const flags = await readQuizFlags(deps.stateDir);
    const flagged = new Set(files.flatMap((f) => flags[f.blobSha] ?? []));
    const change = mode !== 'file';
    // Checked again by the bridge's own rule (§5): a cite in a sent file, in bounds, and in a change quiz or debrief inside its hunks.
    const pool = got.questions.filter((q) => !flagged.has(questionHash(q)) && questionProblem(q, files, { change }) === null);
    const state = startQuiz(pool);
    const quiz: Quiz = { mode, at, files, change, state, key };
    if (state.done) {
      // Nothing left to ask from this pool (flags used it up): the next start asks for a fresh one.
      finish('', quiz);
      return { ok: false, error: 'no-questions' };
    }
    const id = newId();
    quizzes.set(id, quiz);
    while (quizzes.size > MAX_QUIZZES) quizzes.delete(quizzes.keys().next().value!);
    return { ok: true, quizId: id, mode, at, files: files.map((f) => ({ fileId: f.fileId, path: f.path })), question: view(quiz)! };
  }

  async function startFile(src: FogSource, fileId: FileId, mode: 'file' | 'change'): Promise<QuizStartResult> {
    const head = src.base.snapshot.repo.head;
    const entry = src.base.files.find((f) => f.id === fileId);
    if (!entry) return { ok: false, error: 'not-found' };
    // U2: a file cleared before and changed since is asked about the change only; `mode: 'file'` turns into it.
    const since = changeSinceClear(src.base, await readChart(src.dir), fileId);
    if (mode === 'change' && !since) return { ok: false, error: 'no-change' };
    const sent = await deps.readFile(entry.path, head);
    if (!sent.ok) return sent;
    let ranges: LineRange[] = [];
    if (since) {
      const diff = await fileDiff(git(), since.base, head, since.oldPath ? [entry.path, since.oldPath] : [entry.path]);
      // A cut-off diff is partial input (Qodo 42de74e7): never a change quiz. A `change` start is refused; a `file`
      // start quizzes the whole file, which a pass then clears as a whole.
      if (diff.truncated) {
        if (mode === 'change') return { ok: false, error: 'not-sendable', why: 'too-large' };
      } else ranges = newSideRanges(diff.sections.find((s) => s.path === entry.path)?.hunks ?? []);
    }
    // A change with no new-side hunk (a rename, a deletion of the whole content) is quizzed as the whole file.
    if (mode === 'change' && ranges.length === 0) return { ok: false, error: 'no-change' };
    const asChange = ranges.length > 0 ? { base: since!.base, ranges } : null;
    const key = `${asChange ? 'change' : 'file'}\0${fileId}\0${sent.blobSha}`;
    const r = rounds.get(key) ?? { round: 0, avoid: [] };
    const got = await deps.bridge.quizQuestions({ fileId, path: entry.path, blobSha: sent.blobSha, lines: sent.lines, ...(asChange ? { change: asChange } : {}), round: r.round, avoid: r.avoid });
    const files = [{ fileId, path: entry.path, lines: sent.lines, blobSha: sent.blobSha, ...(asChange ? { ranges } : {}) }];
    return begin(src, asChange ? 'change' : 'file', files, key, got);
  }

  /** U15: a quiz on what one agent session changed, over its files at HEAD, cites inside its changes. */
  async function startDebrief(src: FogSource, sessionKey: SessionKey): Promise<QuizStartResult> {
    const head = src.base.snapshot.repo.head;
    const s = (src.base.snapshot.sessions ?? []).find((x) => x.key === sessionKey);
    if (!s || s.inferred !== false) return { ok: false, error: 'not-found' };
    // The session's own commits in the window: its changes lie between its oldest commit's parent and its newest
    // commit, never up to a HEAD others moved since (Qodo e85f8d07). The quiz is on that version: the files are
    // read there, and a pass clears them as of it, so a later change by someone else mists them again.
    const seqs = s.commits.map((c) => src.base.seqOf.get(c)).filter((n): n is number => n !== undefined);
    if (seqs.length === 0) return { ok: false, error: 'no-change' };
    const shaOf = (seq: number) => src.base.snapshot.commits.find((c) => c.seq === seq)!.sha;
    const oldest = shaOf(Math.min(...seqs));
    const newest = shaOf(Math.max(...seqs));
    const base = (await firstParent(git(), oldest)) ?? emptyTreeFor(head);
    const index = new Map(src.base.files.map((f, i) => [f.id, i]));
    // Each file as it was at the session's newest commit: renamed since, it is diffed, read and cited under the
    // path it had then, and its pass recorded under the id it had then (Qodo 47750bb7). Gone by then: left out.
    const newestSeq = Math.max(...seqs);
    const names = [...src.base.names.values()].flat();
    const entries = s.files.flatMap((id) => {
      const i = index.get(id);
      const then = i === undefined ? undefined : names.find((n) => n.file === i && n.from <= newestSeq && newestSeq <= n.to);
      return then ? [{ id, path: then.path, atId: fileIdOf(then.path) }] : [];
    }).slice(0, MAX_DEBRIEF_FILES);
    if (entries.length === 0) return { ok: false, error: 'no-change' };
    const diff = await fileDiff(git(), base, newest, entries.map((f) => f.path));
    // A cut-off diff is partial input (Qodo 42de74e7): no debrief on it.
    if (diff.truncated) return { ok: false, error: 'not-sendable', why: 'too-large' };
    const files: (Quiz['files'][number] & { ranges: LineRange[] })[] = [];
    let refused: NotSendableWhy | null = null;
    for (const f of entries) {
      const hunks = diff.sections.find((x) => x.path === f.path)?.hunks ?? [];
      const ranges = newSideRanges(hunks);
      if (ranges.length === 0) continue;
      const sent = await deps.readFile(f.path, newest);
      if (!sent.ok) { if (sent.error === 'not-sendable') refused ??= sent.why; continue; } // refused whole, never redacted (§9)
      files.push({ fileId: f.id, path: f.path, lines: sent.lines, blobSha: sent.blobSha, ranges, ...(f.atId !== f.id ? { atId: f.atId } : {}) });
    }
    if (files.length === 0) return refused ? { ok: false, error: 'not-sendable', why: refused } : { ok: false, error: 'no-change' };
    const key = `debrief\0${sessionKey}\0${sorted(files, (f) => f.fileId).map((f) => `${f.fileId}:${f.blobSha}`).join(',')}`;
    const got = await deps.bridge.debriefQuestions({ sessionKey, files: files.map((f) => ({ fileId: f.fileId, path: f.path, blobSha: f.blobSha, lines: [...f.lines], ranges: f.ranges })) });
    return begin(src, 'debrief', files, key, got, newest);
  }

  /** A passed quiz's passes: each cleared file under the id it had at the quiz's commit. */
  const passesOf = (quiz: Quiz, cleared: readonly FileId[]) =>
    cleared.map((fileId) => ({ fileId: quiz.files.find((f) => f.fileId === fileId)?.atId ?? fileId, at: quiz.at }));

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
      // An ended or unknown quiz, a question that isn't the pending one (answered already), or an answer of
      // the other kind: nothing to grade.
      const c = quiz && current(quiz.state);
      if (!quiz || !c || String(c.questionId) !== body.questionId) return { ok: false, error: 'not-found' };
      const q = quiz.state.pool[c.q]!;
      const file = quiz.files.find((f) => f.path === q.cite.path)!;
      if ((q.kind === 'choice') !== ('choice' in body)) return { ok: false, error: 'not-found' };
      // Settled before anything is awaited, so a second answer to the same question is refused, never graded twice.
      const r = answer(quiz.state, 'choice' in body ? { choice: body.choice } : { line: body.line })!;
      quiz.state = r.state;
      const out = {
        ok: true as const, correct: r.correct, explanation: q.explanation,
        cite: { ...q.cite, lines: file.lines.slice(q.cite.startLine - 1, q.cite.endLine) },
        ...(q.kind === 'choice' && q.answer !== undefined ? { answer: q.answer } : {}),
      };
      if (!r.state.done) return { ...out, next: view(quiz)! };
      if (!r.state.done.passed) {
        finish(body.quizId, quiz);
        return { ...out, done: { passed: false, cleared: [] } };
      }
      // Gone before the write is awaited, so the pass is never written twice; finished (the next round taken)
      // only once it is written (Qodo 7e53fe89): a failed write leaves the next start on the same round and pool.
      quizzes.delete(body.quizId);
      const cleared = clearedBy(quiz);
      const w = await recordPasses(deps.repoDir, passesOf(quiz, cleared));
      if (!w.ok) return w;
      finish(body.quizId, quiz);
      return { ...out, done: { passed: true, cleared } };
    },

    async flag(body) {
      const quiz = quizzes.get(body.quizId);
      const c = quiz && current(quiz.state);
      if (!quiz || !c) return { ok: false, error: 'not-found' };
      // The question just answered, flagged once its explanation showed: un-counted, the pending one stays (Qodo de48a994).
      const answered = String(c.questionId - 1) === body.questionId;
      if (!answered && String(c.questionId) !== body.questionId) return { ok: false, error: 'not-found' };
      const r = answered ? flagAnswered(quiz.state, c.questionId - 1) : flag(quiz.state);
      if (!r) return { ok: false, error: 'not-found' };
      // The flag is on disk before the quiz moves on (Qodo e336da52): a failed write leaves the question where it was.
      const before = quiz.state;
      const file = quiz.files.find((f) => f.path === r.question.cite.path)!;
      await addQuizFlag(deps.stateDir, file.blobSha, questionHash(r.question));
      // Settled once: a second flag of the same question while that write was out is refused.
      if (quiz.state !== before || quizzes.get(body.quizId) !== quiz) return { ok: false, error: 'not-found' };
      quiz.state = r.state;
      // A withdrawn answer can leave the rule out of reach: then the quiz is over (Qodo 49ab5dcf).
      if (r.state.done) {
        finish(body.quizId, quiz);
        return { ok: true, done: { passed: false, cleared: [] } };
      }
      return { ok: true, next: view(quiz)! };
    },

    async file(q) {
      const src = await openFogSource(deps.repoDir);
      const head = src.base.snapshot.repo.head;
      // HEAD, or the commit a debrief is on (its start's `at`): any commit of the window (Qodo e85f8d07).
      if (!src.base.seqOf.has(q.at)) return { ok: false, error: 'unknown-head', head };
      const entry = src.base.files.find((f) => f.id === q.fileId);
      if (!entry) return { ok: false, error: 'not-found' };
      const sent = await deps.readFile(entry.path, q.at);
      if (!sent.ok) return sent;
      return { ok: true, fileId: q.fileId, path: entry.path, lines: sent.lines };
    },
  };
}
