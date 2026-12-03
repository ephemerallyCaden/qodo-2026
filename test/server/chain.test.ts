// #204: the call-chain routes end to end on a real repo (three planets whose files import each other, scanned
// so the snapshot has #212's edges) and a real 127.0.0.1 socket, with a fake bridge that writes chains over
// whatever it was sent. The neighbourhood sent is the import graph; a hop's file never goes out before it is
// found or revealed; a miss gets a hint, two reveal; a whole chain found clears every file on it in one
// writeQuizPass, a partial chain writes nothing; a chain naming a file it wasn't sent is refused.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_HEADER } from '../../src/core/contract/api.js';
import { AGENT_API, type AgentChain, type ChainInput, type ChainResult } from '../../src/core/contract/agent.js';
import type { ChainAnswerResult, ChainStartResult, HopTarget } from '../../src/core/contract/chain.js';
import { fileIdOf } from '../../src/core/fog/index.js';
import type { DirId } from '../../src/core/snapshot/types.js';
import { MAX_SEND_TOTAL, sendLength, type HeadBlob } from '../../src/agent/send.js';
import { MIN_HOPS } from '../../src/core/agent-check.js';
import { newToken } from '../../src/server/guard.js';
import { quizRoutes, type QuizBridge } from '../../src/server/quiz.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import * as chart from '../../src/state/chart.js';
import { cli } from '../fixtures/cli.js';
import { req } from '../fixtures/http.js';
import { realTempDir } from '../fixtures/tmp.js';

vi.mock('../../src/state/chart.js', async (orig) => {
  const real = await orig<typeof import('../../src/state/chart.js')>();
  return { ...real, writeQuizPass: vi.fn(real.writeQuizPass) };
});
const passes = vi.mocked(chart.writeQuizPass);

const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude-204') };
const FILES: Record<string, string> = {
  'api/app.ts': "import { route } from '../core/router.js';\nexport function handle(url: string) {\n  return route(url);\n}\n",
  'core/router.ts': "import { find } from '../db/store.js';\nexport function route(url: string) {\n  return find(url);\n}\n",
  'db/store.ts': "import { odd } from './odd\u202e.js';\nexport function find(id: string) {\n  return { id, odd };\n}\n",
  // a name with a bidi override: it could forge a line of the prompt, so it is never sent (Qodo PR #286 0901c2ab)
  'db/odd\u202e.ts': 'export const odd = 1;\n',
  'db/alone.ts': 'export const lonely = 1;\n',
  // a start with three neighbours of its own, for the send budget (api/app.ts's neighbourhood stays as it is)
  'tools/cli.ts': "import { a } from './a.js';\nimport { b } from './b.js';\nimport { c } from './c.js';\nexport const all = [a, b, c];\n",
  'tools/a.ts': 'export const a = 1;\n',
  'tools/b.ts': 'export const b = 2;\n',
  'tools/c.ts': 'export const c = 3;\n',
  'README.md': '# chain\n',
};

/** A chain over the files sent, in the order sent: the start's line 2, then each next file's line 1. */
const chainOver = (i: ChainInput): AgentChain => ({
  start: { path: i.files[0]!.path, symbol: 'handle', why: 'it starts here', startLine: 2, endLine: 2 },
  hops: i.files.slice(1).map((f, k) => ({ path: f.path, symbol: `step${k + 1}`, why: `then ${f.path}`, startLine: 1, endLine: 1 })),
});

describe('#204 the call-chain routes', () => {
  const dir = realTempDir('commet-chain204-');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  const readFile = async (path: string): Promise<HeadBlob> => {
    const lines = execFileSync('git', ['cat-file', 'blob', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).split('\n');
    if (lines.at(-1) === '') lines.pop();
    return { ok: true, blobSha: git('rev-parse', `HEAD:${path}`), lines };
  };
  let head = '';
  let server: CommetServer;
  let token = '';
  let sent: ChainInput[] = [];
  let answer: (i: ChainInput) => ChainResult = (i) => ({ ok: true, chain: chainOver(i), cached: false, model: 'claude-haiku-4-5' });
  const post = async <T>(path: string, body: unknown, headers: Record<string, string> = { [TOKEN_HEADER]: token }) => {
    const res = await req(server.port, { method: 'POST', path, headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
    return { status: res.status, body: JSON.parse(res.body) as T, raw: res.body };
  };
  const start = (fileId = fileIdOf('api/app.ts')) => post<ChainStartResult>(AGENT_API.chainStart, { at: head, fileId });
  const hop = (chainId: string, n: number, target: HopTarget) => post<ChainAnswerResult>(AGENT_API.chainAnswer, { chainId, hop: n, target });
  const dirIdOf = (path: string) => JSON.parse(execFileSync('cat', [join(dir, '.git', 'commet', 'snapshot.json')], { encoding: 'utf8' })).dirs.find((d: { path: string }) => d.path === path).id as DirId;
  const level = async (path: string) => (await chart.readFog(dir)).files.find((f) => f.fileId === fileIdOf(path))?.state;

  beforeAll(async () => {
    git('init', '-q', '-b', 'main');
    for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) git('config', k!, v!);
    for (const [p, t] of Object.entries(FILES)) {
      mkdirSync(dirname(join(dir, p)), { recursive: true });
      writeFileSync(join(dir, p), t);
    }
    git('add', '-A');
    execFileSync('git', ['commit', '-q', '-m', 'chain'], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-10T09:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T09:00:00Z' } });
    head = git('rev-parse', 'HEAD');
    expect((await cli(['scan', '--no-ingest', '--no-root'], dir, env)).code).toBe(0);
  });
  const bridge: QuizBridge = {
    quizQuestions: async () => ({ ok: false, reason: 'agent-error' }), debriefQuestions: async () => ({ ok: false, reason: 'agent-error' }),
    chainHops: async (i) => { sent.push(i); return answer(i); },
  };
  /** The routes without the socket, for answers that must overlap exactly. */
  const routes = (read = readFile) => quizRoutes({ repoDir: dir, stateDir: join(dir, '.git', 'commet'), bridge, readFile: read });

  beforeEach(async () => {
    passes.mockClear();
    sent = [];
    answer = (i) => ({ ok: true, chain: chainOver(i), cached: false, model: 'claude-haiku-4-5' });
    token = newToken();
    server = await startServer({ stateDir: join(dir, '.git', 'commet'), webRoot: join(dir, 'no-web'), port: 0, token, pollMs: 100,
      fog: () => chart.readFog(dir), quiz: quizRoutes({ repoDir: dir, stateDir: join(dir, '.git', 'commet'), bridge, readFile }) });
  });
  afterEach(() => server.close());

  it('sends the start and its import neighbourhood with their edges, and never names a hop before it is found', async () => {
    const r = await start();
    expect(r.status).toBe(200);
    expect(sent[0]!.files.map((f) => f.path)).toEqual(['api/app.ts', 'core/router.ts', 'db/store.ts']); // db/alone.ts imports and is imported by nothing
    // db/store.ts imports db/odd\u202e.ts, whose name can't be shown to the agent: left out, the chain still goes
    const snap = JSON.parse(execFileSync('cat', [join(dir, '.git', 'commet', 'snapshot.json')], { encoding: 'utf8' })) as { imports: { edges: { from: string; to: string }[] } };
    expect(snap.imports.edges).toContainEqual(expect.objectContaining({ from: fileIdOf('db/store.ts'), to: fileIdOf('db/odd\u202e.ts') }));
    expect(sent[0]!.edges).toEqual([[0, 1], [1, 2]]);
    const s = r.body as Extract<ChainStartResult, { ok: true }>;
    expect(s).toMatchObject({ ok: true, at: head, start: { path: 'api/app.ts', symbol: 'handle', imported: false, cite: { startLine: 2, endLine: 2, lines: ['export function handle(url: string) {'] } },
      hop: { hop: 1, hops: 2, misses: 0, from: { path: 'api/app.ts', symbol: 'handle' } } });
    expect(r.raw).not.toMatch(/router|store/);
  });

  it('a miss gets a hint, a second reveals the hop; a partial chain ends not passed and writes nothing', async () => {
    const s = (await start()).body as Extract<ChainStartResult, { ok: true }>;
    const m1 = await hop(s.chainId, 1, { dirId: dirIdOf('db') });
    expect(m1.body).toMatchObject({ ok: true, correct: false, hint: 'It\'s on core; api/app.ts imports it.', next: { hop: 1, misses: 1 } });
    expect(m1.raw).not.toContain('core/router');
    const m2 = await hop(s.chainId, 1, { star: true });
    expect(m2.body).toMatchObject({ ok: true, correct: false, revealed: true, step: { path: 'core/router.ts', imported: true }, next: { hop: 2, from: { path: 'core/router.ts', symbol: 'step1' } } });
    const last = await hop(s.chainId, 2, { fileId: fileIdOf('db/store.ts') });
    expect(last.body).toMatchObject({ ok: true, correct: true, step: { path: 'db/store.ts' }, done: { passed: false, cleared: [], found: 1, hops: 2 } });
    expect(passes).not.toHaveBeenCalled();
    expect(await level('core/router.ts')).toBe('fogged');
    // ended: its id answers nothing
    expect((await hop(s.chainId, 2, { star: true })).status).toBe(404);
  });

  it('a whole chain found, by planet or by file, clears every file on it in one write', async () => {
    const s = (await start()).body as Extract<ChainStartResult, { ok: true }>;
    expect((await hop(s.chainId, 1, { dirId: dirIdOf('core') })).body).toMatchObject({ correct: true, step: { path: 'core/router.ts' } });
    const done = await hop(s.chainId, 2, { fileId: fileIdOf('db/store.ts') });
    expect(done.body).toMatchObject({ ok: true, correct: true, done: { passed: true, found: 2, hops: 2, cleared: ['api/app.ts', 'core/router.ts', 'db/store.ts'].map(fileIdOf) } });
    expect(passes).toHaveBeenCalledTimes(1);
    expect(passes.mock.calls[0]![1]).toEqual(['api/app.ts', 'core/router.ts', 'db/store.ts'].map((p) => ({ fileId: fileIdOf(p), at: head })));
    for (const p of ['api/app.ts', 'core/router.ts', 'db/store.ts']) expect(await level(p)).toBe('clear');
    expect(await level('db/alone.ts')).toBe('fogged');
  });

  it('sends neighbours only while they fit the bridge\'s one-call budget, the start always, skipping one that would pass it (Qodo 412789cd)', async () => {
    // A reader that ignores §9's per-file cap: tools/a.ts and tools/b.ts at ~100 KiB each can't both go with the start.
    const big = Array.from({ length: 1000 }, (_, i) => `// ${String(i).padStart(4, '0')} ${'x'.repeat(91)}`);
    const read = async (path: string): Promise<HeadBlob> => {
      const r = await readFile(path);
      return r.ok && (path === 'tools/a.ts' || path === 'tools/b.ts') ? { ...r, lines: big } : r;
    };
    await routes(read).chainStart({ at: head, fileId: fileIdOf('tools/cli.ts') });
    const paths = sent[0]!.files.map((f) => f.path);
    expect(paths[0]).toBe('tools/cli.ts');
    expect(paths).toContain('tools/c.ts'); // a small one after a big one left out still goes
    expect(paths.filter((p) => p === 'tools/a.ts' || p === 'tools/b.ts')).toHaveLength(1);
    expect(sent[0]!.files.reduce((n, f) => n + sendLength(f.lines), 0)).toBeLessThanOrEqual(MAX_SEND_TOTAL);
  });

  it('counts that budget in UTF-8 bytes, as the bridge does: multibyte neighbours whose characters fit still can\'t both go (#331)', async () => {
    // ~100 KB a file in bytes, ~34 K characters: by characters both would fit with the start, by bytes one can't
    const wide = Array.from({ length: 1000 }, () => '\u20ac'.repeat(33));
    expect(wide.join('\n').length * 2).toBeLessThan(MAX_SEND_TOTAL);
    const bytes = (lines: readonly string[]) => Buffer.byteLength(lines.join('\n'), 'utf8');
    expect(bytes(wide) * 2).toBeGreaterThan(MAX_SEND_TOTAL);
    const read = async (path: string): Promise<HeadBlob> => {
      const r = await readFile(path);
      return r.ok && (path === 'tools/a.ts' || path === 'tools/b.ts') ? { ...r, lines: wide } : r;
    };
    await routes(read).chainStart({ at: head, fileId: fileIdOf('tools/cli.ts') });
    const paths = sent[0]!.files.map((f) => f.path);
    expect(paths.filter((p) => p === 'tools/a.ts' || p === 'tools/b.ts')).toHaveLength(1);
    expect(paths).toContain('tools/c.ts');
    expect(sent[0]!.files.reduce((n, f) => n + bytes(f.lines), 0)).toBeLessThanOrEqual(MAX_SEND_TOTAL);
  });

  it('answers no-chain with no agent call when the start has fewer sendable neighbours than a chain has hops (Qodo f04bc8b3)', async () => {
    // api/app.ts's neighbours are core/router.ts and db/store.ts; with db/store.ts refused, one is left, and a chain needs MIN_HOPS
    const read = async (path: string): Promise<HeadBlob> => (path === 'db/store.ts' ? { ok: false, error: 'not-sendable', why: 'secret' } : readFile(path));
    expect(await routes(read).chainStart({ at: head, fileId: fileIdOf('api/app.ts') })).toEqual({ ok: false, error: 'no-chain' });
    expect(sent).toHaveLength(0);
    expect(1).toBeLessThan(MIN_HOPS); // what the case above stands on: one sendable neighbour is too few hops
  });

  it('settles a hop once: two answers to it at the same moment grade one, and the other is never graded against the next hop (Qodo e5384bd4)', async () => {
    const r = routes();
    const s = await r.chainStart({ at: head, fileId: fileIdOf('api/app.ts') }) as Extract<ChainStartResult, { ok: true }>;
    const right = { chainId: s.chainId, hop: 1, target: { dirId: dirIdOf('core') } };
    const [a, b] = await Promise.all([r.chainAnswer(right), r.chainAnswer(right)]);
    expect(a).toMatchObject({ ok: true, correct: true, step: { path: 'core/router.ts' }, next: { hop: 2, misses: 0 } });
    expect(b).toEqual({ ok: false, error: 'not-found' }); // hop 1 is settled
    // hop 2 untouched by it: one miss now is its first
    expect(await r.chainAnswer({ chainId: s.chainId, hop: 2, target: { star: true } })).toMatchObject({ ok: true, correct: false, next: { hop: 2, misses: 1 } });
  });

  it('refuses a chain naming a file it wasn\'t sent, a file with nothing to follow, another head, an unknown file or hop, and malformed bodies', async () => {
    answer = (i) => ({ ok: true, chain: { ...chainOver(i), hops: [...chainOver(i).hops.slice(0, 1), { path: 'db/ghost.ts', symbol: 'x', why: 'y', startLine: 1, endLine: 1 }] }, cached: false, model: 'm' });
    expect((await start()).body).toEqual({ ok: false, error: 'no-chain' });
    expect((await start(fileIdOf('db/alone.ts'))).body).toEqual({ ok: false, error: 'no-chain' });
    expect((await post(AGENT_API.chainStart, { at: 'f'.repeat(40), fileId: fileIdOf('api/app.ts') })).status).toBe(409);
    expect((await start('f_ffffffffffff' as never)).status).toBe(404);
    answer = (i) => ({ ok: true, chain: chainOver(i), cached: false, model: 'm' });
    const s = (await start()).body as Extract<ChainStartResult, { ok: true }>;
    expect((await hop(s.chainId, 2, { star: true })).status).toBe(404); // not the pending hop
    for (const bad of [{ at: head }, { at: head, fileId: 'x' }, { chainId: s.chainId, hop: 1, target: { dirId: 'nope' } }, { chainId: s.chainId, hop: 1, target: { star: false } },
      { chainId: s.chainId, hop: 0, target: { star: true } }, { chainId: s.chainId, hop: 1, target: { fileId: fileIdOf('db/store.ts'), star: true } }]) {
      const path = 'fileId' in bad || 'at' in bad ? AGENT_API.chainStart : AGENT_API.chainAnswer;
      expect((await post(path, bad)).status, JSON.stringify(bad)).toBe(400);
    }
    expect((await post(AGENT_API.chainStart, { at: head, fileId: fileIdOf('api/app.ts') }, {})).status).toBe(401); // the R14 gates hold
    answer = () => ({ ok: false, reason: 'cap-reached' });
    expect((await start()).body).toEqual({ ok: false, error: 'unavailable', reason: 'cap-reached' });
    // the bridge's own not-sendable reason is passed on, never flattened to excluded (as the quiz's, Qodo dad521d7)
    answer = () => ({ ok: false, reason: 'not-sendable', detail: 'too-large' });
    expect((await start()).body).toEqual({ ok: false, error: 'not-sendable', why: 'too-large' });
    // a start whose name can't be shown to the agent is refused before anything is read (Qodo PR #286 0901c2ab)
    answer = (i) => ({ ok: true, chain: chainOver(i), cached: false, model: 'm' });
    expect((await start(fileIdOf('db/odd\u202e.ts'))).body).toEqual({ ok: false, error: 'not-sendable', why: 'excluded' });
  });
});
