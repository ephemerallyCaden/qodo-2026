// #203: the quiz routes end to end on a real repo and a real 127.0.0.1 socket, with a fake bridge that
// serves recorded-shape pools (test/fixtures/quiz.ts). The gates hold for the new routes; a question goes
// out without its answer or cite; a pass is written once per file at the quiz's own head, and never
// otherwise; a change quiz asks only about the change; a flagged question isn't asked again.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_HEADER } from '../../src/core/contract/api.js';
import type { QuestionView, QuizAnswerResult, QuizFileResult, QuizFlagResult, QuizStartResult } from '../../src/core/contract/quiz.js';
import { fileIdOf } from '../../src/core/fog/index.js';
import { newToken } from '../../src/server/guard.js';
import { headBlob, type HeadBlob } from '../../src/agent/send.js';
import { AGENT_API, QUIZ_FLAGS_FILE } from '../../src/core/contract/agent.js';
import { quizRoutes, type QuizBridge } from '../../src/server/quiz.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { readQuizFlags } from '../../src/state/agent.js';
import * as scanDiff from '../../src/scan/diff.js';
import * as chart from '../../src/state/chart.js';
import { sessionKey } from '../../src/core/hash.js';
import type { SnapshotV02 } from '../../src/core/snapshot/types.js';
import { writeAtomic } from '../../src/state/io.js';
import { cli } from '../fixtures/cli.js';
import { createResult, miniClaude, miniRepo, session } from '../fixtures/mini.js';
import { req } from '../fixtures/http.js';
import { fakeBridge, poolFor, RIGHT_CHOICE } from '../fixtures/quiz.js';
import { realTempDir } from '../fixtures/tmp.js';

// Every pass goes through the real writeQuizPass; the spy only counts the calls.
vi.mock('../../src/state/chart.js', async (orig) => {
  const real = await orig<typeof import('../../src/state/chart.js')>();
  return { ...real, writeQuizPass: vi.fn(real.writeQuizPass) };
});
const passes = vi.mocked(chart.writeQuizPass);
// fileDiff passes through; a test can make one answer come back cut off (Qodo 42de74e7).
vi.mock('../../src/scan/diff.js', async (orig) => {
  const real = await orig<typeof import('../../src/scan/diff.js')>();
  return { ...real, fileDiff: vi.fn(real.fileDiff) };
});
const diffs = vi.mocked(scanDiff.fileDiff);
/** The next fileDiff answers as git would past DIFF_LIMITS: cut off. */
const cutNextDiff = () => diffs.mockImplementationOnce(async (...a) => ({ ...(await vi.importActual<typeof import('../../src/scan/diff.js')>('../../src/scan/diff.js')).fileDiff(...a), truncated: true }));

const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude-203') };
const LINES = ['export function main() {', '  const a = 1;', '', '  return a + 1;', '}', '// tail', 'export const b = 2;', 'export const c = 3;'];

function repo() {
  const dir = realTempDir('commet-quiz203-');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) git('config', k!, v!);
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  let n = 0;
  const commit = (amend = false) => {
    git('add', '-A');
    const at = `2026-10-10T${String(9 + n++).padStart(2, '0')}:00:00Z`;
    execFileSync('git', ['commit', '-q', ...(amend ? ['--amend'] : []), '-m', `c${n}`], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at } });
    return git('rev-parse', 'HEAD');
  };
  /** The file at HEAD as the bridge's reader gives it. */
  const readFile = async (path: string): Promise<HeadBlob> => {
    if (path.endsWith('.env')) return { ok: false, error: 'not-sendable', why: 'secret' };
    const lines = execFileSync('git', ['cat-file', 'blob', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).split('\n');
    if (lines.at(-1) === '') lines.pop();
    return { ok: true, blobSha: git('rev-parse', `HEAD:${path}`), lines };
  };
  return { dir, git, write, commit, readFile };
}

const scan = async (dir: string) => expect((await cli(['scan', '--no-ingest', '--no-root'], dir, env)).code).toBe(0);

describe('#203 the quiz routes', () => {
  const r = repo();
  let server: CommetServer;
  let bridge: ReturnType<typeof fakeBridge>;
  let head = '';
  const A = fileIdOf('src/a.ts');
  const api = (path: string, method = 'GET', body?: unknown, headers: Record<string, string> = { [TOKEN_HEADER]: '' }) =>
    req(server.port, { method, path, headers: { 'content-type': 'application/json', ...headers }, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) });
  let token = '';
  const post = async <T>(path: string, body: unknown) => {
    const res = await api(path, 'POST', body, { [TOKEN_HEADER]: token });
    return { status: res.status, body: JSON.parse(res.body) as T, raw: res.body };
  };
  const get = async <T>(path: string) => {
    const res = await api(path, 'GET', undefined, { [TOKEN_HEADER]: token });
    return { status: res.status, body: JSON.parse(res.body) as T };
  };
  const fog = async () => chart.readFog(r.dir);
  const level = async (fileId: string) => (await fog()).files.find((f) => f.fileId === fileId)?.state;

  /** Answers the pending question right or wrong, from the pool the fake bridge served. */
  const reply = (q: QuestionView, right: boolean, pool = poolFor('src/a.ts', LINES)) => {
    const p = pool.find((x) => x.prompt === q.prompt)!;
    return q.kind === 'choice' ? { choice: right ? RIGHT_CHOICE : (RIGHT_CHOICE + 1) % 4 } : { line: right ? p.cite.startLine : p.cite.endLine === 1 ? 2 : 1 };
  };
  /** Plays a quiz to its end, every answer right or wrong; returns the last answer. */
  const play = async (start: QuizStartResult & { ok: true }, right: (q: QuestionView) => boolean, pool?: ReturnType<typeof poolFor>) => {
    let q: QuestionView | undefined = start.question;
    let last: QuizAnswerResult | null = null;
    while (q) {
      const a: { body: QuizAnswerResult } = await post<QuizAnswerResult>(AGENT_API.quizAnswer, { quizId: start.quizId, questionId: q.questionId, ...reply(q, right(q), pool) });
      last = a.body;
      q = a.body.ok ? a.body.next : undefined;
    }
    return last!;
  };

  beforeAll(async () => {
    r.write('src/a.ts', `${LINES.join('\n')}\n`);
    r.write('src/b.ts', 'bee\n');
    r.write('README.md', '# readme\n');
    head = r.commit();
    await scan(r.dir);
  });
  beforeEach(async () => {
    passes.mockClear();
    bridge = fakeBridge();
    token = newToken();
    server = await startServer({
      stateDir: join(r.dir, '.git', 'commet'), webRoot: join(r.dir, 'no-web'), port: 0, token, pollMs: 100,
      fog: () => chart.readFog(r.dir),
      quiz: quizRoutes({ repoDir: r.dir, stateDir: join(r.dir, '.git', 'commet'), bridge, readFile: r.readFile }),
    });
    return () => server.close();
  });
  afterAll(() => undefined);

  it('keeps the gates: token, origin, method, exact bodies, JSON only', async () => {
    const start = { mode: 'file', at: head, fileId: A };
    expect((await api(AGENT_API.quizStart, 'POST', start, {})).status).toBe(401);
    expect((await api(AGENT_API.quizStart, 'POST', start, { [TOKEN_HEADER]: token, origin: 'http://evil.example' })).status).toBe(403);
    expect((await api(AGENT_API.quizStart, 'GET', undefined, { [TOKEN_HEADER]: token })).status).toBe(405);
    expect((await api(AGENT_API.quizFile, 'POST', {}, { [TOKEN_HEADER]: token })).status).toBe(405);
    expect((await api(AGENT_API.quizStart, 'POST', start, { [TOKEN_HEADER]: token, 'content-type': 'text/plain' })).status).toBe(415);
    for (const bad of [{ ...start, extra: 1 }, { ...start, mode: 'all' }, { ...start, at: 'HEAD' }, { ...start, fileId: '../x' }, { mode: 'debrief', at: head, fileId: A },
      { mode: 'file', at: head, session: 's_0123456789ab' }, [start], 'x']) {
      expect((await post(AGENT_API.quizStart, bad)).status, JSON.stringify(bad)).toBe(400);
    }
    const Q = 'A'.repeat(22);
    for (const bad of [{ quizId: 'short', questionId: '0', choice: 1 }, { quizId: Q, questionId: '0', choice: 4 }, { quizId: Q, questionId: '0', line: 0 },
      { quizId: Q, questionId: '0', choice: 1, line: 2 }, { quizId: Q, questionId: '-1', choice: 1 }, { quizId: Q, questionId: 0, choice: 1 }, { quizId: Q, questionId: '0', choice: '1' },
      { quizId: Q, questionId: '01', choice: 1 }]) {
      expect((await post(AGENT_API.quizAnswer, bad)).status, JSON.stringify(bad)).toBe(400);
    }
    expect((await post(AGENT_API.quizFlag, { quizId: 'A'.repeat(22), questionId: '0', extra: true })).status).toBe(400);
    expect((await get(`${AGENT_API.quizFile}?fileId=${A}`)).status).toBe(400);
    expect(bridge.quiz).toHaveLength(0);
  });

  it('answers 501 without a quiz module, and 409 for another head', async () => {
    await server.close();
    server = await startServer({ stateDir: join(r.dir, '.git', 'commet'), webRoot: join(r.dir, 'no-web'), port: 0, token, pollMs: 100 });
    expect((await post(AGENT_API.quizStart, { mode: 'file', at: head, fileId: A })).status).toBe(501);
    await server.close();
    server = await startServer({ stateDir: join(r.dir, '.git', 'commet'), webRoot: join(r.dir, 'no-web'), port: 0, token, pollMs: 100,
      quiz: quizRoutes({ repoDir: r.dir, stateDir: join(r.dir, '.git', 'commet'), bridge, readFile: r.readFile }) });
    const other = 'f'.repeat(40);
    const s = await post<QuizStartResult>(AGENT_API.quizStart, { mode: 'file', at: other, fileId: A });
    expect(s.status).toBe(409);
    expect(s.body).toEqual({ ok: false, error: 'unknown-head', head });
    expect((await get<QuizFileResult>(`${AGENT_API.quizFile}?fileId=${A}&at=${other}`)).status).toBe(409);
    expect((await post(AGENT_API.quizStart, { mode: 'file', at: head, fileId: 'f_000000000000' })).status).toBe(404);
    expect((await post(AGENT_API.quizAnswer, { quizId: 'A'.repeat(22), questionId: '0', choice: 1 })).status).toBe(404);
  });

  it('serves questions without their answers or cites, and never writes a failed quiz', async () => {
    const s = await post<QuizStartResult>(AGENT_API.quizStart, { mode: 'file', at: head, fileId: A });
    expect(s.status).toBe(200);
    if (!s.body.ok) throw new Error('no quiz');
    expect(s.body.files).toEqual([{ fileId: A, path: 'src/a.ts' }]);
    expect(s.body.mode).toBe('file');
    // The bridge got the file at HEAD, round 0, nothing to avoid.
    expect(bridge.quiz).toEqual([expect.objectContaining({ fileId: A, path: 'src/a.ts', lines: LINES, round: 0, avoid: [] })]);
    const leaks = (raw: string) => /"answer"|"cite"|startLine|explanation|Line \d+ says|It is line/.test(raw);
    expect(leaks(s.raw)).toBe(false);
    // A wrong answer gets the explanation and the cited lines, and the next question, still without its answer.
    const a = await post<QuizAnswerResult>(AGENT_API.quizAnswer, { quizId: s.body.quizId, questionId: s.body.question.questionId, ...reply(s.body.question, false) });
    if (!a.body.ok) throw new Error('refused');
    expect(a.body.correct).toBe(false);
    expect(a.body.explanation).toMatch(/line/i);
    expect(a.body.cite.lines).toEqual(LINES.slice(a.body.cite.startLine - 1, a.body.cite.endLine));
    expect(leaks(JSON.stringify(a.body.next))).toBe(false);
    // The same question again is refused, never graded twice.
    expect((await post(AGENT_API.quizAnswer, { quizId: s.body.quizId, questionId: s.body.question.questionId, choice: 1 })).status).toBe(404);
    const last = await play({ ...s.body, question: a.body.next! }, () => false);
    expect(last).toMatchObject({ ok: true, done: { passed: false, cleared: [] } });
    expect(passes).not.toHaveBeenCalled();
    expect(await level(A)).not.toBe('clear');
  });

  it('clears the file once, at the quiz\'s head, when it passes; a retry asks round 1 avoiding round 0', async () => {
    const s = await post<QuizStartResult>(AGENT_API.quizStart, { mode: 'file', at: head, fileId: A });
    if (!s.body.ok) throw new Error('no quiz');
    const first = await play(s.body, () => false);
    expect(first).toMatchObject({ done: { passed: false } });
    const again = await post<QuizStartResult>(AGENT_API.quizStart, { mode: 'file', at: head, fileId: A });
    if (!again.body.ok) throw new Error('no quiz');
    expect(bridge.quiz[1]).toMatchObject({ round: 1 });
    expect(bridge.quiz[1]!.avoid.length).toBeGreaterThan(0);
    expect(again.body.question.prompt.startsWith('r1 ')).toBe(true);
    const done = await play(again.body, () => true, poolFor('src/a.ts', LINES, undefined, 'r1 '));
    expect(done).toMatchObject({ ok: true, correct: true, done: { passed: true, cleared: [A] } });
    expect(passes).toHaveBeenCalledTimes(1);
    expect(passes.mock.calls[0]![1]).toEqual([{ fileId: A, at: head }]);
    expect(await level(A)).toBe('clear');
  });

  it('serves the file\'s lines for pointing, and refuses what may not be sent', async () => {
    const f = await get<QuizFileResult>(`${AGENT_API.quizFile}?fileId=${A}&at=${head}`);
    expect(f.body).toEqual({ ok: true, fileId: A, path: 'src/a.ts', lines: LINES });
    const reader = vi.fn(async (): Promise<HeadBlob> => ({ ok: false, error: 'not-sendable', why: 'secret' }));
    await server.close();
    server = await startServer({ stateDir: join(r.dir, '.git', 'commet'), webRoot: join(r.dir, 'no-web'), port: 0, token, pollMs: 100,
      quiz: quizRoutes({ repoDir: r.dir, stateDir: join(r.dir, '.git', 'commet'), bridge, readFile: reader }) });
    expect((await get(`${AGENT_API.quizFile}?fileId=${A}&at=${head}`)).body).toEqual({ ok: false, error: 'not-sendable', why: 'secret' });
    expect((await post(AGENT_API.quizStart, { mode: 'file', at: head, fileId: A })).body).toEqual({ ok: false, error: 'not-sendable', why: 'secret' });
    expect(bridge.quiz).toHaveLength(0);
  });

  it('says why the agent is unavailable', async () => {
    await server.close();
    const down: QuizBridge = fakeBridge(() => ({ ok: false, reason: 'not-logged-in', detail: 'Not logged in' }));
    server = await startServer({ stateDir: join(r.dir, '.git', 'commet'), webRoot: join(r.dir, 'no-web'), port: 0, token, pollMs: 100,
      quiz: quizRoutes({ repoDir: r.dir, stateDir: join(r.dir, '.git', 'commet'), bridge: down, readFile: r.readFile }) });
    const s = await post(AGENT_API.quizStart, { mode: 'file', at: head, fileId: A });
    expect(s.status).toBe(400);
    expect(s.body).toEqual({ ok: false, error: 'unavailable', reason: 'not-logged-in', detail: 'Not logged in' });
  });

  it('takes "this question is wrong" after the answer was shown, and un-counts it (Qodo de48a994)', async () => {
    const s = await post<QuizStartResult>(AGENT_API.quizStart, { mode: 'file', at: head, fileId: A });
    if (!s.body.ok) throw new Error('no quiz');
    const q = s.body.question;
    const a = await post<QuizAnswerResult>(AGENT_API.quizAnswer, { quizId: s.body.quizId, questionId: q.questionId, ...reply(q, false) });
    if (!a.body.ok || !a.body.next) throw new Error('no next');
    expect(a.body.next.index).toBe(2);
    const f = await post<QuizFlagResult>(AGENT_API.quizFlag, { quizId: s.body.quizId, questionId: q.questionId });
    expect(f.status).toBe(200);
    if (!f.body.ok) throw new Error('refused');
    expect(f.body.next).toEqual({ ...a.body.next, index: 1 }); // the same next question, the flagged answer un-counted
    const blob = r.git('rev-parse', 'HEAD:src/a.ts');
    expect((await readQuizFlags(join(r.dir, '.git', 'commet')))[blob]).toHaveLength(1);
    // Twice is once: the flagged one is no longer an answer.
    expect((await post(AGENT_API.quizFlag, { quizId: s.body.quizId, questionId: q.questionId })).status).toBe(404);
  });

  it('drops a question whose cite doesn\'t hold, and a flagged one, and never counts a flag', async () => {
    const bad = poolFor('src/a.ts', LINES);
    // An out-of-bounds cite and a blank-line cite: both thrown away, never shown.
    bad.unshift({ ...bad[0]!, prompt: 'out of bounds', cite: { path: 'src/a.ts', startLine: 50, endLine: 51 } },
      { ...bad[1]!, prompt: 'blank', difficulty: 1, cite: { path: 'src/a.ts', startLine: 3, endLine: 3 } },
      { ...bad[0]!, prompt: 'other file', cite: { path: 'src/b.ts', startLine: 1, endLine: 1 } });
    await server.close();
    const flagsDir = join(r.dir, '.git', 'commet');
    server = await startServer({ stateDir: flagsDir, webRoot: join(r.dir, 'no-web'), port: 0, token, pollMs: 100,
      quiz: quizRoutes({ repoDir: r.dir, stateDir: flagsDir, bridge: fakeBridge(() => ({ ok: true, cached: true, model: 'haiku', questions: bad })), readFile: r.readFile }) });
    const s = await post<QuizStartResult>(AGENT_API.quizStart, { mode: 'file', at: head, fileId: A });
    if (!s.body.ok) throw new Error('no quiz');
    expect(['out of bounds', 'blank', 'other file']).not.toContain(s.body.question.prompt);
    const flagged = s.body.question.prompt;
    const f = await post<QuizFlagResult>(AGENT_API.quizFlag, { quizId: s.body.quizId, questionId: s.body.question.questionId });
    if (!f.body.ok) throw new Error('refused');
    expect(f.body.next!.prompt).not.toBe(flagged);
    expect(f.body.next!.index).toBe(1);
    expect(f.body.next!.questionId).toBe('1');
    expect(Object.keys(JSON.parse(readFileSync(join(flagsDir, QUIZ_FLAGS_FILE), 'utf8')) as object)).toEqual([r.git('rev-parse', 'HEAD:src/a.ts')]);
    expect(readFileSync(join(flagsDir, QUIZ_FLAGS_FILE), 'utf8')).not.toContain(flagged); // hashes only
    // A new quiz from the same (cached) pool never asks the flagged question.
    const asked: string[] = [];
    for (let i = 0; i < 3; i++) {
      const n = await post<QuizStartResult>(AGENT_API.quizStart, { mode: 'file', at: head, fileId: A });
      if (!n.body.ok) break;
      let q: QuestionView | undefined = n.body.question;
      while (q) {
        asked.push(q.prompt);
        const a: { body: QuizAnswerResult } = await post<QuizAnswerResult>(AGENT_API.quizAnswer, { quizId: n.body.quizId, questionId: q.questionId, ...reply(q, false, bad) });
        q = a.body.ok ? a.body.next : undefined;
      }
    }
    expect(asked.length).toBeGreaterThan(0);
    expect(asked).not.toContain(flagged);
  });
});

describe('#203 change quizzes and the head moving during a quiz', () => {
  const r = repo();
  let server: CommetServer;
  let token = '';
  let bridge: ReturnType<typeof fakeBridge>;
  const A = fileIdOf('src/a.ts');
  const post = async <T>(path: string, body: unknown) => {
    const res = await req(server.port, { method: 'POST', path, headers: { 'content-type': 'application/json', [TOKEN_HEADER]: token }, body: JSON.stringify(body) });
    return { status: res.status, body: JSON.parse(res.body) as T };
  };
  const serve = async () => {
    token = newToken();
    bridge = fakeBridge();
    server = await startServer({ stateDir: join(r.dir, '.git', 'commet'), webRoot: join(r.dir, 'no-web'), port: 0, token, pollMs: 100,
      quiz: quizRoutes({ repoDir: r.dir, stateDir: join(r.dir, '.git', 'commet'), bridge, readFile: r.readFile }) });
  };
  const passQuiz = async (s: QuizStartResult & { ok: true }) => {
    const pool = bridge.quiz.at(-1)!;
    const questions = poolFor(pool.path, pool.lines, pool.change?.ranges);
    let q: QuestionView | undefined = s.question;
    let last: QuizAnswerResult | null = null;
    while (q) {
      const p = questions.find((x) => x.prompt === q!.prompt)!;
      last = (await post<QuizAnswerResult>(AGENT_API.quizAnswer, { quizId: s.quizId, questionId: q.questionId, ...(q.kind === 'choice' ? { choice: RIGHT_CHOICE } : { line: p.cite.startLine }) })).body;
      q = last.ok ? last.next : undefined;
    }
    return last!;
  };

  beforeAll(async () => {
    r.write('src/a.ts', `${LINES.join('\n')}\n`);
    r.commit();
    await scan(r.dir);
  });
  afterAll(async () => server?.close());

  it('quizzes a cleared file that changed on the change only, its cites inside the new hunks', async () => {
    await serve();
    const head = (await chart.readFog(r.dir)).head;
    const s = await post<QuizStartResult>(AGENT_API.quizStart, { mode: 'file', at: head, fileId: A });
    if (!s.body.ok) throw new Error('no quiz');
    expect(await passQuiz(s.body)).toMatchObject({ done: { passed: true } });
    // A teammate changes line 8: the file drops back to haze.
    const changed = [...LINES.slice(0, 7), 'export const c = 4;', '', '', '', '', '', '', '', '', '', '', '', '', 'export const z = 9;'];
    r.write('src/a.ts', `${changed.join('\n')}\n`);
    const next = r.commit();
    await scan(r.dir);
    expect((await chart.readFog(r.dir)).files.find((f) => f.fileId === A)?.state).toBe('haze');
    // mode 'file' turns into the change quiz; the bridge is told the hunks.
    const c = await post<QuizStartResult>(AGENT_API.quizStart, { mode: 'file', at: next, fileId: A });
    if (!c.body.ok) throw new Error(`no change quiz: ${JSON.stringify(c.body)}`);
    expect(c.body.mode).toBe('change');
    const sent = bridge.quiz.at(-1)!;
    expect(sent.change?.base).toBe(head);
    expect(sent.change?.ranges.length).toBeGreaterThan(0);
    for (const [a, b] of sent.change!.ranges) expect(a >= 5 && b <= 21, `${a}-${b}`).toBe(true);
    await server.close();
    // A pool with a cite outside the change: that question is dropped, never shown.
    const outside = poolFor('src/a.ts', changed, [[1, 2]]).map((q) => ({ ...q, prompt: `outside ${q.prompt}` }));
    const inside = poolFor('src/a.ts', changed, sent.change!.ranges);
    token = newToken();
    server = await startServer({ stateDir: join(r.dir, '.git', 'commet'), webRoot: join(r.dir, 'no-web'), port: 0, token, pollMs: 100,
      quiz: quizRoutes({ repoDir: r.dir, stateDir: join(r.dir, '.git', 'commet'), bridge: fakeBridge(() => ({ ok: true, cached: false, model: 'haiku', questions: [...outside, ...inside] })), readFile: r.readFile }) });
    const d = await post<QuizStartResult>(AGENT_API.quizStart, { mode: 'change', at: next, fileId: A });
    if (!d.body.ok) throw new Error('no quiz');
    let q: QuestionView | undefined = d.body.question;
    while (q) {
      expect(q.prompt.startsWith('outside')).toBe(false);
      const p = inside.find((x) => x.prompt === q!.prompt)!;
      const a: { body: QuizAnswerResult } = await post<QuizAnswerResult>(AGENT_API.quizAnswer, { quizId: d.body.quizId, questionId: q.questionId, ...(q.kind === 'choice' ? { choice: RIGHT_CHOICE } : { line: p.cite.startLine }) });
      q = a.body.ok ? a.body.next : undefined;
    }
    expect((await chart.readFog(r.dir)).files.find((f) => f.fileId === A)?.state).toBe('clear');
    // Clear again: there's no change to quiz on.
    expect((await post(AGENT_API.quizStart, { mode: 'change', at: next, fileId: A })).body).toEqual({ ok: false, error: 'no-change' });
    await server.close();
  });

  it('answers unknown-head and clears nothing when the quiz\'s head left the window', async () => {
    await serve();
    passes.mockClear();
    const head = (await chart.readFog(r.dir)).head;
    r.write('src/b.ts', 'bee\n');
    r.commit();
    await scan(r.dir);
    const now = (await chart.readFog(r.dir)).head;
    const s = await post<QuizStartResult>(AGENT_API.quizStart, { mode: 'file', at: now, fileId: fileIdOf('src/b.ts') });
    if (!s.body.ok) throw new Error('no quiz');
    // The commit the quiz started at is rewritten away mid-quiz.
    r.write('src/b.ts', 'bee two\n');
    r.commit(true);
    await scan(r.dir);
    const last = await passQuiz(s.body);
    expect(last).toEqual({ ok: false, error: 'unknown-head', head: (await chart.readFog(r.dir)).head });
    expect(passes).toHaveBeenCalledTimes(1);
    expect((await chart.readFog(r.dir)).files.find((f) => f.fileId === fileIdOf('src/b.ts'))?.state).not.toBe('clear');
    expect(head).not.toBe(now);
  });
});

describe('#203 only the quiz module records a pass', () => {
  it('imports writeQuizPass in src/ and web/ only from src/server/quiz.ts', () => {
    const root = join(import.meta.dirname, '../..');
    const files = ['src', 'web'].flatMap((d) => readdirSync(join(root, d), { recursive: true, encoding: 'utf8' }).map((f) => `${d}/${f}`)).filter((f) => /\.ts$/.test(f));
    const users = files.filter((f) => /\bwriteQuizPass\b/.test(readFileSync(join(root, f), 'utf8')))
      .filter((f) => f !== 'src/state/chart.ts' && f !== 'src/core/contract/fog.ts');
    expect(users).toEqual(['src/server/quiz.ts']);
  });
});

describe('#203 the debrief (U15): a quiz on what one agent session changed', () => {
  const SID = '78787878-7878-4878-8878-787878787878';
  const at = (t: string) => `2026-10-10T${t}.000Z`;
  const L = (tag: string) => [1, 2, 3].map((i) => `export const ${tag}${i} = ${i};`);
  const files = { 'src/a.ts': L('a'), 'src/b.ts': L('b'), 'README.md': ['# Readme', 'A root file.', 'Third line.'] };
  let dir = '';
  let head = '';

  beforeAll(async () => {
    const repo = miniRepo(Object.entries(files).map(([path, lines], i) => ({ id: `c${i}`, at: at(`09:0${i}:00`).replace('.000Z', 'Z'), path, lines })));
    dir = repo.dir;
    const s = session(SID, dir);
    const edit = (n: number, t: string, path: keyof typeof files) => [
      s.call(`a${n}`, at(t), 'Write', { file_path: join(dir, path) }),
      s.result(`r${n}`, `a${n}`, at(t.replace(/:(\d\d)$/, (_, x: string) => `:${String(Number(x) + 1).padStart(2, '0')}`)), createResult(join(dir, path), files[path])),
    ];
    const projects = miniClaude({ [SID]: [s.user('u1', at('08:00:00')), ...edit(1, '08:10:10', 'src/a.ts'), ...edit(2, '08:20:10', 'src/b.ts'), s.user('u9', at('08:30:00'))] });
    expect((await cli(['scan'], dir, { ...process.env, CLAUDE_CONFIG_DIR: dirname(projects) })).code).toBe(0);
    // The session owns the commits that made src/a.ts and src/b.ts (its own git record, as the scan would match it).
    const state = join(dir, '.git', 'commet');
    const snap = JSON.parse(readFileSync(join(state, 'snapshot.json'), 'utf8')) as SnapshotV02;
    head = snap.repo.head;
    const owned = snap.commits.filter((c) => c.files.some((f) => f[0] === 'src/a.ts' || f[0] === 'src/b.ts')).map((c) => c.sha);
    snap.sessions.find((x) => x.key === sessionKey('claude-code', SID))!.commits = owned;
    writeAtomic(join(state, 'snapshot.json'), JSON.stringify(snap));
  });

  it('sends the session\'s files with their changed ranges, and clears the files its right answers cited', async () => {
    const state = join(dir, '.git', 'commet');
    const bridge = fakeBridge();
    const lines = (path: string) => execFileSync('git', ['cat-file', 'blob', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).replace(/\n$/, '').split('\n');
    const quiz = quizRoutes({ repoDir: dir, stateDir: state, bridge,
      readFile: async (path) => ({ ok: true, blobSha: execFileSync('git', ['rev-parse', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).trim(), lines: lines(path) }) });
    passes.mockClear();
    const key = sessionKey('claude-code', SID);
    const s = await quiz.start({ mode: 'debrief', at: head, session: key });
    if (!s.ok) throw new Error(`no debrief: ${JSON.stringify(s)}`);
    expect(s.mode).toBe('debrief');
    expect(s.files.map((f) => f.path).sort()).toEqual(['src/a.ts', 'src/b.ts']);
    expect(bridge.debrief[0]!.files.map((f) => [f.path, f.ranges])).toEqual([['src/a.ts', [[1, 3]]], ['src/b.ts', [[1, 3]]]]);
    const pool = bridge.debrief[0]!.files.flatMap((f) => poolFor(f.path, f.lines, f.ranges));
    let q: QuestionView | undefined = s.question;
    let last: QuizAnswerResult | null = null;
    while (q) {
      const p = pool.find((x) => x.prompt === q!.prompt)!;
      if (p.kind === 'point') expect(q.fileId).toBe(fileIdOf(p.cite.path));
      last = await quiz.answer({ quizId: s.quizId, questionId: q.questionId, ...(q.kind === 'choice' ? { choice: RIGHT_CHOICE } : { line: p.cite.startLine }) });
      q = last.ok ? last.next : undefined;
    }
    expect(last).toMatchObject({ ok: true, done: { passed: true } });
    const cleared = last!.ok ? last!.done!.cleared : [];
    expect(cleared.length).toBeGreaterThan(0);
    expect(passes).toHaveBeenCalledTimes(1); // one all-or-nothing write for every cleared file (Qodo 3f60a407)
    expect(passes.mock.calls[0]![1]).toEqual(cleared.map((fileId) => ({ fileId, at: s.at }))); // at the session's newest commit (Qodo e85f8d07)
    const fog = await chart.readFog(dir);
    for (const id of cleared) expect(fog.files.find((f) => f.fileId === id)?.state).toBe('clear');
    expect(await quiz.start({ mode: 'debrief', at: head, session: 's_00000000000000' })).toEqual({ ok: false, error: 'not-found' });
  });
});

describe('#203 Qodo ab1a9bc7: questions and the pass describe the same version', () => {
  it('reads the file at the quiz\'s own head, not at a HEAD that moved before the scan caught up', async () => {
    const r = repo();
    r.write('src/a.ts', `${LINES.join('\n')}\n`);
    const at = r.commit();
    await scan(r.dir);
    // A commit lands, the rescan hasn't run: the snapshot (and the quiz) are still at `at`.
    r.write('src/a.ts', 'export const moved = true;\n');
    r.commit();
    const bridge = fakeBridge();
    const quiz = quizRoutes({ repoDir: r.dir, stateDir: join(r.dir, '.git', 'commet'), bridge, readFile: (path, rev) => headBlob(r.dir, path, rev) });
    const s = await quiz.start({ mode: 'file', at, fileId: fileIdOf('src/a.ts') });
    expect(s.ok).toBe(true);
    expect(bridge.quiz[0]!.lines).toEqual(LINES);
    expect(bridge.quiz[0]!.blobSha).toBe(r.git('rev-parse', `${at}:src/a.ts`));
    expect(await quiz.file({ fileId: fileIdOf('src/a.ts'), at })).toEqual({ ok: true, fileId: fileIdOf('src/a.ts'), path: 'src/a.ts', lines: LINES });
  });
});

describe('#203 Qodo 3f60a407: a debrief\'s passes are all or nothing', () => {
  it('clears none of its files when one of them can no longer be placed', async () => {
    const SID = '79797979-7979-4979-8979-797979797979';
    const at = (t: string) => `2026-10-10T${t}.000Z`;
    const L = (tag: string) => [1, 2, 3].map((i) => `export const ${tag}${i} = ${i};`);
    const files = { 'src/a.ts': L('a'), 'src/b.ts': L('b') };
    const repo = miniRepo(Object.entries(files).map(([path, lines], i) => ({ id: `c${i}`, at: at(`09:0${i}:00`).replace('.000Z', 'Z'), path, lines })));
    const dir = repo.dir;
    const s = session(SID, dir);
    const edit = (n: number, t: string, path: keyof typeof files) => [
      s.call(`a${n}`, at(t), 'Write', { file_path: join(dir, path) }),
      s.result(`r${n}`, `a${n}`, at(t.replace(/:(\d\d)$/, (_, x: string) => `:${String(Number(x) + 1).padStart(2, '0')}`)), createResult(join(dir, path), files[path])),
    ];
    const projects = miniClaude({ [SID]: [s.user('u1', at('08:00:00')), ...edit(1, '08:10:10', 'src/a.ts'), ...edit(2, '08:20:10', 'src/b.ts'), s.user('u9', at('08:30:00'))] });
    const claude = { ...process.env, CLAUDE_CONFIG_DIR: dirname(projects) };
    expect((await cli(['scan'], dir, claude)).code).toBe(0);
    const state = join(dir, '.git', 'commet');
    const snap = JSON.parse(readFileSync(join(state, 'snapshot.json'), 'utf8')) as SnapshotV02;
    const head = snap.repo.head;
    snap.sessions.find((x) => x.key === sessionKey('claude-code', SID))!.commits = snap.commits.map((c) => c.sha);
    writeAtomic(join(state, 'snapshot.json'), JSON.stringify(snap));
    // A pool whose easy-first order cites both files: b's point (1), a's medium (2), b's hard (3).
    const cite = (path: string) => ({ path, startLine: 1, endLine: 1 });
    const pool = [
      { kind: 'point' as const, difficulty: 1 as const, prompt: 'Find b1.', cite: cite('src/b.ts'), explanation: 'Line 1.' },
      { kind: 'choice' as const, difficulty: 2 as const, prompt: 'What is a1?', choices: ['1', '2', '3', '4'] as [string, string, string, string], answer: 0 as const, cite: cite('src/a.ts'), explanation: 'One.' },
      { kind: 'choice' as const, difficulty: 3 as const, prompt: 'What is b1?', choices: ['1', '2', '3', '4'] as [string, string, string, string], answer: 0 as const, cite: cite('src/b.ts'), explanation: 'One.' },
    ];
    const lines = (path: string) => execFileSync('git', ['cat-file', 'blob', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).replace(/\n$/, '').split('\n');
    const quiz = quizRoutes({ repoDir: dir, stateDir: state, bridge: fakeBridge(() => ({ ok: true, cached: false, model: 'haiku', questions: pool })),
      readFile: async (path) => ({ ok: true, blobSha: execFileSync('git', ['rev-parse', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).trim(), lines: lines(path) }) });
    const st = await quiz.start({ mode: 'debrief', at: head, session: sessionKey('claude-code', SID) });
    if (!st.ok) throw new Error(JSON.stringify(st));
    // Mid-quiz, src/b.ts is deleted and the scan catches up: the quiz's head is still in the window, b isn't at HEAD.
    execFileSync('git', ['rm', '-q', 'src/b.ts'], { cwd: dir });
    execFileSync('git', ['commit', '-q', '-m', 'rm b'], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-10T10:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T10:00:00Z' } });
    expect((await cli(['scan'], dir, claude)).code).toBe(0);
    passes.mockClear();
    let q: QuestionView | undefined = st.question;
    let last: QuizAnswerResult | null = null;
    while (q) {
      const p = pool.find((x) => x.prompt === q!.prompt)!;
      last = await quiz.answer({ quizId: st.quizId, questionId: q.questionId, ...(p.kind === 'choice' ? { choice: 0 } : { line: 1 }) });
      q = last.ok ? last.next : undefined;
    }
    expect(last).toMatchObject({ ok: false, error: 'unknown-head' });
    const fog = await chart.readFog(dir);
    expect(fog.files.find((f) => f.fileId === fileIdOf('src/a.ts'))?.state).not.toBe('clear');
    const chartFile = join(state, 'chart.json');
    expect(existsSync(chartFile) ? (JSON.parse(readFileSync(chartFile, 'utf8')) as { clears: unknown[] }).clears : []).toEqual([]);
  });
});

describe('#203 round 2: change quizzes and debriefs on partial or later input', () => {
  const SID = '7a7a7a7a-7a7a-4a7a-8a7a-7a7a7a7a7a7a';
  const at = (t: string) => `2026-10-10T${t}.000Z`;
  const L = (tag: string) => [1, 2, 3, 4, 5].map((i) => `export const ${tag}${i} = ${i};`);
  const files = { 'src/a.ts': L('a'), 'src/b.ts': L('b') };
  let dir = '';
  let sessionNewest = '';
  let head = '';
  let state = '';
  let sessionLinesA: string[] = [];

  beforeAll(async () => {
    const repo = miniRepo(Object.entries(files).map(([path, lines], i) => ({ id: `c${i}`, at: at(`09:0${i}:00`).replace('.000Z', 'Z'), path, lines })));
    dir = repo.dir;
    const s = session(SID, dir);
    const edit = (n: number, t: string, path: keyof typeof files) => [
      s.call(`a${n}`, at(t), 'Write', { file_path: join(dir, path) }),
      s.result(`r${n}`, `a${n}`, at(t.replace(/:(\d\d)$/, (_, x: string) => `:${String(Number(x) + 1).padStart(2, '0')}`)), createResult(join(dir, path), files[path])),
    ];
    const projects = miniClaude({ [SID]: [s.user('u1', at('08:00:00')), ...edit(1, '08:10:10', 'src/a.ts'), ...edit(2, '08:20:10', 'src/b.ts'), s.user('u9', at('08:30:00'))] });
    const g = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
    sessionNewest = g('rev-parse', 'HEAD');
    sessionLinesA = files['src/a.ts'];
    // A teammate edits a.ts after the session: not the session's change.
    writeFileSync(join(dir, 'src/a.ts'), `${['// teammate', ...files['src/a.ts']].join('\n')}\n`);
    execFileSync('git', ['commit', '-qam', 'teammate'], { cwd: dir, env: { ...process.env, GIT_AUTHOR_NAME: 'Other', GIT_AUTHOR_EMAIL: 'other@example.com', GIT_AUTHOR_DATE: '2026-10-10T11:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T11:00:00Z' } });
    expect((await cli(['scan'], dir, { ...process.env, CLAUDE_CONFIG_DIR: dirname(projects) })).code).toBe(0);
    state = join(dir, '.git', 'commet');
    const snap = JSON.parse(readFileSync(join(state, 'snapshot.json'), 'utf8')) as SnapshotV02;
    head = snap.repo.head;
    snap.sessions.find((x) => x.key === sessionKey('claude-code', SID))!.commits = snap.commits.filter((c) => c.sha !== head).map((c) => c.sha);
    writeAtomic(join(state, 'snapshot.json'), JSON.stringify(snap));
  });

  const routes = (bridge = fakeBridge()) => ({ bridge, quiz: quizRoutes({ repoDir: dir, stateDir: state, bridge, readFile: (path, rev) => headBlob(dir, path, rev) }) });

  it('a debrief diffs and reads the session\'s own commits, not the HEAD others moved since (Qodo e85f8d07)', async () => {
    const { bridge, quiz } = routes();
    const s = await quiz.start({ mode: 'debrief', at: head, session: sessionKey('claude-code', SID) });
    if (!s.ok) throw new Error(JSON.stringify(s));
    expect(s.at).toBe(sessionNewest);
    const a = bridge.debrief[0]!.files.find((f) => f.path === 'src/a.ts')!;
    expect(a.lines).toEqual(sessionLinesA); // the session's version, without the teammate's line
    expect(a.ranges).toEqual([[1, 5]]);
    // The file view of the quiz is at its own commit.
    expect(await quiz.file({ fileId: fileIdOf('src/a.ts'), at: s.at })).toMatchObject({ ok: true, lines: sessionLinesA });
  });

  it('never quizzes a cut-off diff: a debrief is refused (Qodo 42de74e7)', async () => {
    const { bridge, quiz } = routes();
    cutNextDiff();
    expect(await quiz.start({ mode: 'debrief', at: head, session: sessionKey('claude-code', SID) })).toEqual({ ok: false, error: 'not-sendable', why: 'too-large' });
    expect(bridge.debrief).toHaveLength(0);
  });

  it('a change quiz on a cut-off diff is refused, and a file start quizzes the whole file (Qodo 42de74e7)', async () => {
    const { bridge, quiz } = routes();
    // Clear a.ts at the commit before the teammate's, so it has a change since its pass.
    const older = execFileSync('git', ['rev-parse', 'HEAD~1'], { cwd: dir, encoding: 'utf8' }).trim();
    expect((await chart.writeQuizPass(await chart.openFogSource(dir), { fileId: fileIdOf('src/a.ts'), at: older })).ok).toBe(true);
    cutNextDiff();
    expect(await quiz.start({ mode: 'change', at: head, fileId: fileIdOf('src/a.ts') })).toEqual({ ok: false, error: 'not-sendable', why: 'too-large' });
    cutNextDiff();
    const f = await quiz.start({ mode: 'file', at: head, fileId: fileIdOf('src/a.ts') });
    expect(f).toMatchObject({ ok: true, mode: 'file' });
    expect(bridge.quiz.at(-1)!.change).toBeUndefined();
    // Without the cut, the same start is the change quiz.
    const c = await quiz.start({ mode: 'file', at: head, fileId: fileIdOf('src/a.ts') });
    expect(c).toMatchObject({ ok: true, mode: 'change' });
  });
});

describe('#288 follow-up: passes, flags and reasons', () => {
  const r = repo();
  let head = '';
  const A = fileIdOf('src/a.ts');
  const state = () => join(r.dir, '.git', 'commet');
  beforeAll(async () => {
    r.write('src/a.ts', `${LINES.join('\n')}\n`);
    head = r.commit();
    await scan(r.dir);
  });
  const routes = (bridge = fakeBridge()) => ({ bridge, quiz: quizRoutes({ repoDir: r.dir, stateDir: state(), bridge, readFile: (path, rev) => headBlob(r.dir, path, rev) }) });
  /** Answers every question right, from the pool the fake bridge served for `input`. */
  const passAll = async (quiz: ReturnType<typeof quizRoutes>, s: QuizStartResult & { ok: true }, pool: ReturnType<typeof poolFor>) => {
    let q: QuestionView | undefined = s.question;
    let last: QuizAnswerResult | null = null;
    while (q) {
      const p = pool.find((x) => x.prompt === q!.prompt)!;
      last = await quiz.answer({ quizId: s.quizId, questionId: q.questionId, ...(q.kind === 'choice' ? { choice: RIGHT_CHOICE } : { line: p.cite.startLine }) });
      q = last.ok ? last.next : undefined;
    }
    return last!;
  };

  it('a pass that can\'t be written keeps the round, so the next start reuses the same pool (Qodo 7e53fe89)', async () => {
    const { bridge, quiz } = routes();
    const s = await quiz.start({ mode: 'file', at: head, fileId: A });
    if (!s.ok) throw new Error('no quiz');
    // The quiz's commit leaves the window (rewritten, same content), and the scan catches up.
    execFileSync('git', ['commit', '-q', '--amend', '-m', 'reworded'], { cwd: r.dir, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-10T09:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T09:30:00Z' } });
    await scan(r.dir);
    expect(await passAll(quiz, s, poolFor('src/a.ts', LINES))).toMatchObject({ ok: false, error: 'unknown-head' });
    head = r.git('rev-parse', 'HEAD');
    const again = await quiz.start({ mode: 'file', at: head, fileId: A });
    expect(again.ok).toBe(true);
    expect(bridge.quiz.map((i) => i.round)).toEqual([0, 0]);
  });

  it('a flag that can\'t be stored leaves the question where it was (Qodo e336da52)', async () => {
    const { quiz } = routes();
    const s = await quiz.start({ mode: 'file', at: head, fileId: A });
    if (!s.ok) throw new Error('no quiz');
    writeFileSync(join(state(), 'quiz-flags.json'), 'not json');
    await expect(quiz.flag({ quizId: s.quizId, questionId: s.question.questionId })).rejects.toThrow();
    // Still the same pending question: answering it works.
    const a = await quiz.answer({ quizId: s.quizId, questionId: s.question.questionId, ...(s.question.kind === 'choice' ? { choice: 0 } : { line: 1 }) });
    expect(a.ok).toBe(true);
    rmSync(join(state(), 'quiz-flags.json'));
  });

  it('a revealed answer is withdrawn once a quiz at most (Qodo 54377128)', async () => {
    const { quiz } = routes();
    const s = await quiz.start({ mode: 'file', at: head, fileId: A });
    if (!s.ok) throw new Error('no quiz');
    const wrong = (q: QuestionView) => (q.kind === 'choice' ? { choice: (RIGHT_CHOICE + 1) % 4 } : { line: 99 });
    const a1 = await quiz.answer({ quizId: s.quizId, questionId: s.question.questionId, ...wrong(s.question) });
    if (!a1.ok || !a1.next) throw new Error('no next');
    expect((await quiz.flag({ quizId: s.quizId, questionId: s.question.questionId })).ok).toBe(true);
    const a2 = await quiz.answer({ quizId: s.quizId, questionId: a1.next.questionId, ...wrong(a1.next) });
    if (!a2.ok) throw new Error('refused');
    expect(await quiz.flag({ quizId: s.quizId, questionId: a1.next.questionId })).toEqual({ ok: false, error: 'not-found' });
  });

  it('passes the bridge\'s own not-sendable reason on (Qodo dad521d7)', async () => {
    const { quiz } = routes(fakeBridge(() => ({ ok: false, reason: 'not-sendable', detail: 'too-large' })));
    expect(await quiz.start({ mode: 'file', at: head, fileId: A })).toEqual({ ok: false, error: 'not-sendable', why: 'too-large' });
  });
});

describe('#288 follow-up: a debrief on a file renamed since its session (Qodo 47750bb7)', () => {
  it('quizzes and clears it under the path and id it had at the session\'s newest commit', async () => {
    const SID = '7b7b7b7b-7b7b-4b7b-8b7b-7b7b7b7b7b7b';
    const at = (t: string) => `2026-10-10T${t}.000Z`;
    const lines = [1, 2, 3].map((i) => `export const a${i} = ${i};`);
    const repo = miniRepo([{ id: 'c0', at: at('09:00:00').replace('.000Z', 'Z'), path: 'src/a.ts', lines }]);
    const dir = repo.dir;
    const s = session(SID, dir);
    const projects = miniClaude({ [SID]: [s.user('u1', at('08:00:00')), s.call('a1', at('08:10:10'), 'Write', { file_path: join(dir, 'src/a.ts') }),
      s.result('r1', 'a1', at('08:10:11'), createResult(join(dir, 'src/a.ts'), lines)), s.user('u9', at('08:30:00'))] });
    const sessionCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
    execFileSync('git', ['mv', 'src/a.ts', 'src/moved.ts'], { cwd: dir });
    execFileSync('git', ['commit', '-q', '-m', 'rename'], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-10T11:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T11:00:00Z' } });
    expect((await cli(['scan'], dir, { ...process.env, CLAUDE_CONFIG_DIR: dirname(projects) })).code).toBe(0);
    const stateDir = join(dir, '.git', 'commet');
    const snap = JSON.parse(readFileSync(join(stateDir, 'snapshot.json'), 'utf8')) as SnapshotV02;
    const sess = snap.sessions.find((x) => x.key === sessionKey('claude-code', SID))!;
    sess.commits = [sessionCommit];
    sess.files = [fileIdOf('src/moved.ts')];
    writeAtomic(join(stateDir, 'snapshot.json'), JSON.stringify(snap));
    const bridge = fakeBridge();
    const quiz = quizRoutes({ repoDir: dir, stateDir, bridge, readFile: (path, rev) => headBlob(dir, path, rev) });
    const st = await quiz.start({ mode: 'debrief', at: snap.repo.head, session: sessionKey('claude-code', SID) });
    if (!st.ok) throw new Error(JSON.stringify(st));
    expect(bridge.debrief[0]!.files.map((f) => [f.path, f.lines])).toEqual([['src/a.ts', lines]]);
    // the file to point at, by the id the quiz names it with, is read at the debrief's commit under the path it had
    // there, not HEAD's (Qodo 5f64753c, #304)
    const moved = fileIdOf('src/moved.ts');
    expect(st.files).toEqual([{ fileId: moved, path: 'src/a.ts' }]);
    expect(await quiz.file({ fileId: moved, at: st.at })).toEqual({ ok: true, fileId: moved, path: 'src/a.ts', lines });
    expect(await quiz.file({ fileId: moved, at: snap.repo.head })).toEqual({ ok: true, fileId: moved, path: 'src/moved.ts', lines }); // at HEAD, HEAD's
    const pool = poolFor('src/a.ts', lines, [[1, 3]]);
    let q: QuestionView | undefined = st.question;
    let last: QuizAnswerResult | null = null;
    while (q) {
      const p = pool.find((x) => x.prompt === q!.prompt)!;
      last = await quiz.answer({ quizId: st.quizId, questionId: q.questionId, ...(q.kind === 'choice' ? { choice: RIGHT_CHOICE } : { line: p.cite.startLine }) });
      q = last.ok ? last.next : undefined;
    }
    expect(last).toMatchObject({ ok: true, done: { passed: true, cleared: [fileIdOf('src/moved.ts')] } });
    expect((await chart.readFog(dir)).files.find((f) => f.fileId === fileIdOf('src/moved.ts'))?.state).toBe('clear');
  });
});
