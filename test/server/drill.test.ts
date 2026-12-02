// #206: incident drills end to end on a real repo and a real 127.0.0.1 socket, with a fake bridge planting
// a checked bug. The gates hold; nothing gives the file or line away before its step; the bugged copy is
// served read-only from memory, and the work tree, the index and every file under the repo are
// byte-identical after a drill (AC5); finding the line clears the file once through the quiz module's pass,
// and giving up clears nothing.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBridge } from '../../src/agent/bridge.js';
import { headBlob, type HeadBlob } from '../../src/agent/send.js';
import { checkDrill } from '../../src/core/agent-check.js';
import type { AgentDrill, DrillInput } from '../../src/core/contract/agent.js';
import { TOKEN_HEADER } from '../../src/core/contract/api.js';
import { DRILL_API, type DrillAnswerResult, type DrillFileResult, type DrillHintResult, type DrillStartResult } from '../../src/core/contract/drill.js';
import { drillRoutes } from '../../src/server/drill.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { writeAgentConfig } from '../../src/state/agent.js';
import * as chart from '../../src/state/chart.js';
import { agentHome, fakeExec, recording, SAMPLE_LINES, SAMPLE_PATH } from '../fixtures/agent.js';
import { cli } from '../fixtures/cli.js';
import { req } from '../fixtures/http.js';
import { realTempDir } from '../fixtures/tmp.js';

vi.mock('../../src/state/chart.js', async (orig) => {
  const real = await orig<typeof import('../../src/state/chart.js')>();
  return { ...real, writeQuizPass: vi.fn(real.writeQuizPass), openFogSource: vi.fn(real.openFogSource) };
});
const passes = vi.mocked(chart.writeQuizPass);
const opened = vi.mocked(chart.openFogSource);

const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude-206') };
const MARK = 'drill-canary-6f1e';

/** A checked bug in whatever file the drill picked: its first non-blank line, changed. */
function plant(i: DrillInput): AgentDrill {
  const n = i.lines.findIndex((l) => l.trim() !== '') + 1;
  const d = checkDrill({ symptom: 'Totals come out one too high.', error: `RangeError: ${MARK}`, explanation: 'The changed line adds one.',
    hints: ['Look where the money is handled.', 'The file that adds things up.', 'A line that returns a sum.'],
    patch: { startLine: n, endLine: n, lines: [`${i.lines[n - 1]} // ${MARK}`] }, bug: { startLine: n, endLine: n } }, { lines: i.lines });
  if (!d) throw new Error('the planted bug must pass checkDrill');
  return d;
}

const FILES: [string, string][] = [['aa/sum.ts', 'export function sum(xs: number[]): number {\n  return xs.reduce((a, b) => a + b, 0);\n}\n'],
  ['aa/two.ts', 'export const two = 2;\n'], ['bb/three.ts', 'export const three = 3;\n'], ['README.md', '# r\n']];

function repo(files: [string, string][] = FILES) {
  const dir = realTempDir('commet-drill206-');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) git('config', k!, v!);
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  for (const [p, t] of files) write(p, t);
  git('add', '-A');
  execFileSync('git', ['commit', '-q', '-m', 'c'], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-10T09:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T09:00:00Z' } });
  const readFile = async (path: string): Promise<HeadBlob> => {
    const lines = execFileSync('git', ['cat-file', 'blob', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).split('\n');
    if (lines.at(-1) === '') lines.pop();
    return { ok: true, blobSha: git('rev-parse', `HEAD:${path}`), lines };
  };
  /** Every file under the repo, .git included, by path and content hash; and git's own view of the tree and index. */
  const fingerprint = () => {
    const files: Record<string, string> = {};
    const walk = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.isFile()) files[p.slice(dir.length + 1)] = createHash('sha256').update(readFileSync(p)).digest('hex');
      }
    };
    walk(dir);
    return { files, status: git('status', '--porcelain=v1', '--untracked-files=all'), index: createHash('sha256').update(readFileSync(join(dir, '.git', 'index'))).digest('hex') };
  };
  return { dir, git, readFile, fingerprint };
}

describe('#206 incident drills', () => {
  const r = repo();
  let server: CommetServer;
  let token = '';
  let planted: AgentDrill[] = [];
  let head = '';
  const post = async <T>(path: string, body: unknown, headers: Record<string, string> = { [TOKEN_HEADER]: token }) => {
    const res = await req(server.port, { method: 'POST', path, headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    return { status: res.status, body: JSON.parse(res.body) as T, raw: res.body };
  };
  const get = async <T>(path: string) => {
    const res = await req(server.port, { method: 'GET', path, headers: { [TOKEN_HEADER]: token } });
    return { status: res.status, body: JSON.parse(res.body) as T };
  };
  let asked: DrillInput[] = [];

  beforeAll(async () => {
    expect((await cli(['scan', '--no-ingest', '--no-root'], r.dir, env)).code).toBe(0);
    head = (await chart.readFog(r.dir)).head;
  });
  beforeEach(async () => {
    passes.mockClear();
    planted = [];
    asked = [];
    token = newToken();
    server = await startServer({ stateDir: join(r.dir, '.git', 'commet'), webRoot: join(r.dir, 'no-web'), port: 0, token, pollMs: 100,
      drill: drillRoutes({ repoDir: r.dir, readFile: r.readFile, plan: async (i) => { asked.push(i); const d = plant(i); planted.push(d); return { ok: true, drill: d, cached: false, model: 'haiku' }; } }) });
    return () => server.close();
  });

  it('keeps the gates and exact bodies', async () => {
    expect((await post(DRILL_API.start, { at: head }, {})).status).toBe(401);
    expect((await post(DRILL_API.start, { at: head }, { [TOKEN_HEADER]: token, origin: 'http://evil.example' })).status).toBe(403);
    for (const bad of [{ at: 'HEAD' }, { at: head, home: 'd_000000000000' }, [head]]) expect((await post(DRILL_API.start, bad)).status, JSON.stringify(bad)).toBe(400);
    const D = 'A'.repeat(22);
    for (const bad of [{ drillId: D, step: 'planet' }, { drillId: D, step: 'planet', home: '../x' }, { drillId: D, step: 'line', line: 0 }, { drillId: D, step: 'file', fileId: 'f_1' },
      { drillId: 'short', step: 'reveal' }, { drillId: D, step: 'reveal', extra: 1 }]) expect((await post(DRILL_API.answer, bad)).status, JSON.stringify(bad)).toBe(400);
    expect((await get(`${DRILL_API.file}?drillId=${D}&x=1`)).status).toBe(400);
    expect((await post(DRILL_API.answer, { drillId: D, step: 'reveal' })).status).toBe(404);
    expect((await post(DRILL_API.start, { at: 'f'.repeat(40) })).body).toEqual({ ok: false, error: 'unknown-head', head });
    expect(asked).toHaveLength(0);
  });

  it('a whole drill: planet, file, line, a hint, the read-only bugged copy, the diff after, and the file cleared once; the repo untouched', async () => {
    const before = r.fingerprint();
    const s = await post<DrillStartResult>(DRILL_API.start, { at: head });
    if (!s.body.ok) throw new Error(JSON.stringify(s.body));
    const target = asked[0]!;
    const plan = planted[0]!;
    // Nothing names the file or the line yet.
    expect(s.body).toEqual({ ok: true, drillId: s.body.drillId, symptom: plan.symptom, error: plan.error, step: 'planet', hintsUsed: 0 });
    expect(s.raw).not.toContain(target.path);
    expect((await get(`${DRILL_API.file}?drillId=${s.body.drillId}`)).status).toBe(404);
    const id = s.body.drillId;
    const fog = await chart.readFog(r.dir);
    const home = (await chart.openFogSource(r.dir)).base.home.get(target.fileId) ?? 'star';
    const wrongHome = home === 'star' ? fog.planets[0]!.dirId : 'star';
    expect((await post<DrillAnswerResult>(DRILL_API.answer, { drillId: id, step: 'planet', home: wrongHome })).body).toEqual({ ok: true, correct: false, step: 'planet' });
    expect((await post<DrillAnswerResult>(DRILL_API.answer, { drillId: id, step: 'file', fileId: target.fileId })).status).toBe(404); // not this step yet
    // The right planet comes with its files: the ones drawn on it, by path, the target among them.
    const src = await chart.openFogSource(r.dir);
    const files = src.base.files.filter((x, i) => src.base.startable[i] && (src.base.home.get(x.id) ?? 'star') === home).map((x) => ({ fileId: x.id, path: x.path }))
      .sort((a, b) => (a.path < b.path ? -1 : 1));
    expect(files.map((x) => x.fileId)).toContain(target.fileId);
    expect((await post<DrillAnswerResult>(DRILL_API.answer, { drillId: id, step: 'planet', home })).body).toEqual({ ok: true, correct: true, step: 'file', files });
    const h = await post<DrillHintResult>(DRILL_API.hint, { drillId: id });
    expect(h.body).toEqual({ ok: true, step: 'file', hint: plan.hints[1], hintsUsed: 1 });
    // One hint a step: asking again shows it again and counts it once (Qodo d05fca7c).
    expect((await post<DrillHintResult>(DRILL_API.hint, { drillId: id })).body).toEqual(h.body);
    expect((await post<DrillAnswerResult>(DRILL_API.answer, { drillId: id, step: 'file', fileId: target.fileId })).body).toEqual({ ok: true, correct: true, step: 'line' });
    // The bugged copy, from memory: HEAD's lines except the patched one.
    const f = await get<DrillFileResult>(`${DRILL_API.file}?drillId=${id}`);
    if (!f.body.ok) throw new Error('no file');
    expect(f.body.path).toBe(target.path);
    f.body.lines.forEach((l, i) => (i + 1 === plan.bug.startLine ? expect(l).toContain(MARK) : expect(l).toBe(target.lines[i])));
    // Mid-drill too, nothing on disk holds the planted line.
    expect(JSON.stringify(r.fingerprint().files)).toBe(JSON.stringify(before.files));
    const wrong = plan.bug.startLine === 1 ? 2 : 1;
    expect((await post<DrillAnswerResult>(DRILL_API.answer, { drillId: id, step: 'line', line: wrong })).body).toEqual({ ok: true, correct: false, step: 'line' });
    expect(passes).not.toHaveBeenCalled();
    const done = await post<DrillAnswerResult>(DRILL_API.answer, { drillId: id, step: 'line', line: plan.bug.startLine });
    expect(done.body).toEqual({ ok: true, correct: true, step: 'line', done: {
      found: true, fileId: target.fileId, path: target.path, lines: target.lines, bug: plan.bug, explanation: plan.explanation, cleared: [target.fileId],
      change: { startLine: plan.patch.startLine, before: target.lines.slice(plan.patch.startLine - 1, plan.patch.endLine), after: plan.patch.lines },
    } });
    expect(passes).toHaveBeenCalledTimes(1);
    expect((await chart.readFog(r.dir)).files.find((x) => x.fileId === target.fileId)?.state).toBe('clear');
    // AC5: the work tree and the index are byte-identical; only Commet's own chart state took the pass.
    const after = r.fingerprint();
    expect(after.status).toBe(before.status);
    expect(after.index).toBe(before.index);
    const changed = Object.keys(after.files).filter((p) => after.files[p] !== before.files[p]);
    expect(changed.every((p) => p.startsWith('.git/commet/'))).toBe(true);
    for (const p of Object.keys(after.files)) if (statSync(join(r.dir, p)).size < 1 << 20) expect(readFileSync(join(r.dir, p), 'utf8').includes(MARK), p).toBe(false);
    // Over: the id answers nothing more.
    expect((await post(DRILL_API.answer, { drillId: id, step: 'reveal' })).status).toBe(404);
  });

  it('giving up shows the change and clears nothing; the next drill plants a new round', async () => {
    const s = await post<DrillStartResult>(DRILL_API.start, { at: head });
    if (!s.body.ok) throw new Error('no drill');
    const g = await post<DrillAnswerResult>(DRILL_API.answer, { drillId: s.body.drillId, step: 'reveal' });
    expect(g.body).toMatchObject({ ok: true, correct: false, done: { found: false, cleared: [] } });
    expect(passes).not.toHaveBeenCalled();
    await post<DrillStartResult>(DRILL_API.start, { at: head });
    expect(asked[1]!.round).toBe(asked[0]!.round + 1);
  });
});

describe('#206 a refusal names its real reason (Qodo affa4c45)', () => {
  it('passes the bridge\'s own not-sendable reason through, never a stand-in', async () => {
    const r = repo();
    expect((await cli(['scan', '--no-ingest', '--no-root'], r.dir, env)).code).toBe(0);
    const at = (await chart.readFog(r.dir)).head;
    for (const why of ['secret', 'too-large', 'empty', 'excluded'] as const) {
      const drill = drillRoutes({ repoDir: r.dir, readFile: r.readFile, plan: async () => ({ ok: false, reason: 'not-sendable', detail: why }) });
      expect(await drill.start({ at })).toEqual({ ok: false, error: 'not-sendable', why });
    }
  });
});

describe('#206 a drill is planted in the version it was started at', () => {
  it('reads the file at the drill\'s own head, not at a HEAD that moved before the scan caught up', async () => {
    const r = repo();
    expect((await cli(['scan', '--no-ingest', '--no-root'], r.dir, env)).code).toBe(0);
    const at = (await chart.readFog(r.dir)).head;
    for (const p of ['aa/sum.ts', 'aa/two.ts', 'bb/three.ts', 'README.md']) writeFileSync(join(r.dir, p), `// moved ${p}\n`);
    execFileSync('git', ['commit', '-qam', 'moved'], { cwd: r.dir, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-10T10:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T10:00:00Z' } });
    const asked: DrillInput[] = [];
    const drill = drillRoutes({ repoDir: r.dir, readFile: (path, rev) => headBlob(r.dir, path, rev), plan: async (i) => { asked.push(i); return { ok: true, drill: plant(i), cached: false, model: 'haiku' }; } });
    expect((await drill.start({ at })).ok).toBe(true);
    expect(asked[0]!.lines.join('\n')).not.toContain('moved');
    expect(asked[0]!.blobSha).toBe(r.git('rev-parse', `${at}:${asked[0]!.path}`));
  });
});

describe('#206 a drill starts from one scan (Qodo 3e8785be)', () => {
  it('picks its target and the file step\'s choices from the scan it opened, though another scan publishes right after', async () => {
    const r = repo();
    expect((await cli(['scan', '--no-ingest', '--no-root'], r.dir, env)).code).toBe(0);
    const first = await chart.openFogSource(r.dir);
    const at = first.base.snapshot.repo.head;
    const old = new Set(first.base.files.map((f) => f.id));
    // A scan publishes just after the drill opened its fog source: every file moved to a new planet at a new head.
    opened.mockImplementationOnce(async (dir) => {
      const src = await (await vi.importActual<typeof import('../../src/state/chart.js')>('../../src/state/chart.js')).openFogSource(dir);
      r.git('rm', '-rq', '.');
      mkdirSync(join(r.dir, 'zz'), { recursive: true });
      writeFileSync(join(r.dir, 'zz', 'moved.ts'), 'export function moved(): number {\n  return 1;\n}\n');
      r.git('add', '-A');
      execFileSync('git', ['commit', '-qm', 'moved'], { cwd: r.dir, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-10T10:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T10:00:00Z' } });
      expect((await cli(['scan', '--no-ingest', '--no-root'], r.dir, env)).code).toBe(0);
      return src;
    });
    const asked: DrillInput[] = [];
    const drill = drillRoutes({ repoDir: r.dir, readFile: (path, rev) => headBlob(r.dir, path, rev), plan: async (i) => { asked.push(i); return { ok: true, drill: plant(i), cached: false, model: 'haiku' }; } });
    const s = await drill.start({ at });
    if (!s.ok) throw new Error(JSON.stringify(s));
    expect((await chart.readFog(r.dir)).head).not.toBe(at); // the newer scan is the one on disk
    const target = asked[0]!;
    expect(old.has(target.fileId)).toBe(true);
    // The file step's choices are the starting scan's, the target among them, though the scan on disk moved everything.
    const right = await drill.answer({ drillId: s.drillId, step: 'planet', home: first.base.home.get(target.fileId) ?? 'star' });
    expect(right).toMatchObject({ ok: true, correct: true, step: 'file' });
    const files = right.ok ? right.files ?? [] : [];
    expect(files.map((f) => f.fileId)).toContain(target.fileId);
    expect(files.every((f) => old.has(f.fileId))).toBe(true);
  });
});

describe('#206 AC5 through the real bridge: nothing on disk holds the planted lines (Qodo 60d23a63)', () => {
  it('a whole drill planted by the bridge (a recorded answer) leaves the work tree and index byte-identical and no file under the repo, .git/commet included, with the planted lines', async () => {
    const r = repo([[SAMPLE_PATH, `${SAMPLE_LINES.join('\n')}\n`]]);
    expect((await cli(['scan', '--no-ingest', '--no-root'], r.dir, env)).code).toBe(0);
    const stateDir = join(r.dir, '.git', 'commet');
    await writeAgentConfig(stateDir, 'granted');
    const { home, cli: agentCli } = agentHome();
    const fake = fakeExec(['drill-ok']);
    const bridge = createBridge({ exec: fake.exec, env: { PATH: '/nonexistent', HOME: home, COMMET_AGENT_CLI: agentCli }, home, today: () => '2026-12-02' });
    const drill = drillRoutes({ repoDir: r.dir, readFile: (path, at) => headBlob(r.dir, path, at), plan: (i) => bridge.drillPlan({ repoDir: r.dir, stateDir }, i) });
    const plan = (recording('drill-ok').result as { structured_output: AgentDrill }).structured_output;
    /** The files under the repo, .git included, that hold a planted line (as written, or JSON-escaped). */
    const holding = () => Object.keys(r.fingerprint().files).filter((p) => statSync(join(r.dir, p)).size < 1 << 20
      && plan.patch.lines.some((l) => { const t = readFileSync(join(r.dir, p), 'utf8'); return t.includes(l) || t.includes(JSON.stringify(l).slice(1, -1)); }));
    const before = r.fingerprint();
    const at = (await chart.readFog(r.dir)).head;
    const s = await drill.start({ at });
    if (!s.ok) throw new Error(JSON.stringify(s));
    expect(fake.calls).toHaveLength(1);
    expect(holding()).toEqual([]);
    const fileId = (await chart.readFog(r.dir)).files[0]!.fileId;
    const where = (await chart.openFogSource(r.dir)).base.home.get(fileId) ?? 'star';
    expect(await drill.answer({ drillId: s.drillId, step: 'planet', home: where })).toMatchObject({ ok: true, correct: true, step: 'file' });
    expect(await drill.answer({ drillId: s.drillId, step: 'file', fileId })).toMatchObject({ ok: true, correct: true, step: 'line' });
    const f = await drill.file(s.drillId);
    expect(f.ok && f.lines[plan.bug.startLine - 1]).toBe(plan.patch.lines[0]);
    expect(holding()).toEqual([]);
    expect(await drill.answer({ drillId: s.drillId, step: 'line', line: plan.bug.startLine })).toMatchObject({ ok: true, correct: true, done: { found: true, cleared: [fileId] } });
    const after = r.fingerprint();
    expect(after.status).toBe(before.status);
    expect(after.index).toBe(before.index);
    expect(Object.keys(after.files).filter((p) => after.files[p] !== before.files[p]).every((p) => p.startsWith('.git/commet/'))).toBe(true);
    expect(holding()).toEqual([]);
  });
});
