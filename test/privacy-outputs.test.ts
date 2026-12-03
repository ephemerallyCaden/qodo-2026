// Rule 2 ("no absolute paths in any output") and adopted rule proposal #121 ("machine paths and names
// reach output"), checked end to end: a canary HOME, repo path and user name, each holding a token no
// output may carry, driven through every output channel reachable without the network or a real agent.
// test/privacy.test.ts covers the agent-log canaries (prompts, code, denied records); this file covers
// the machine's own paths and names, on every channel. Each channel's case names it; a case marked
// `it.fails` is a known leak in a file this change may not edit, left visible for its owner.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { main as factoryMain, type CliDeps } from '../factory/cli.js';
import { defaults, machinePaths, SHARED_TEMP_DIRS } from '../factory/config.js';
import { redact, RunLog } from '../factory/log.js';
import { createBridge } from '../src/agent/bridge.js';
import type { AgentExecResult, QuizInput } from '../src/core/contract/agent.js';
import { writeAgentConfig } from '../src/state/agent.js';
import { AC_BODY, agentDone, DRAFT, FAKE_TOKEN, finding, firstHeadOnly, fixDone, judgeOut, kinded, kindJudge, World } from './factory/world.js';
import { fakeExec, recording, replay, SAMPLE_LINES, SAMPLE_PATH } from './fixtures/agent.js';
import { cli } from './fixtures/cli.js';
import { createResult, session } from './fixtures/mini.js';
import { realTempDir } from './fixtures/tmp.js';

// ---- The canaries ----

/** In every canary path and name: no output may hold it. Not hex, so no hash or id can hold it by chance (#195). */
const T = 'Zq7x';
const USER = `canaryuser-${T}`;
/** The real machine's, read before HOME is swapped: no output may hold them either. */
const REAL = { home: homedir(), tmp: tmpdir(), realTmp: realpathSync(tmpdir()), tmpEnv: process.env['TMPDIR'] };

let ROOT = '';
let HOME = '';
let REPO = '';
let CLAUDE = '';

// ---- The check ----

/** Links, not machine paths (a file URL is read as its path first). */
const URLS = /\b[a-z][a-z0-9+.-]*:\/\/[^\s"'`<>()|[\]]*/gi;
/**
 * Absolute paths: a `/` that starts a word (so not `src/a.ts`, `./x`, `../x`, `~/x`, `<git-common-dir>/x` or
 * a glob's `/` after `*`), a named home (`~alice/`), a drive letter (`C:\`, `C:/`) or a UNC share (`\\host\`). A path behind a
 * prefix (`--prefix=/x`, `path:/x`, `fix-/x`) is still one, and `:` ends one (a PATH list is its dirs). `~/` alone is the
 * home placeholder, not a path.
 */
const ABSOLUTE = /(?<![\w.~/\\<>*])\/(?![\s/])[^\s"'`|()<>[\]{},;:]*|(?<!\w)~[A-Za-z0-9._-]+\/|(?<![A-Za-z0-9])[A-Za-z]:[\\/]|\\\\[\w.$-]+\\/g;

/** A file URL's scheme and host: what's left is its local path (Qodo 57a5ab25). */
const FILE_URL = /\bfile:\/\/[^/\s]*/gi;

/** Every absolute path in `text`, file URLs' included. JSON escapes (`\n/x`) are read as the whitespace they stand for. */
function absolutePaths(text: string): string[] {
  return text.replace(FILE_URL, ' ').replace(URLS, ' ').replace(/\\[nrt]/g, ' ').match(ABSOLUTE) ?? [];
}

/** Every leak in `texts`, as `<channel>: <what>`: a forbidden string, or an absolute path not in `allowed`. */
function leaksIn(texts: Record<string, string>, forbidden: readonly string[], allowed: readonly (string | RegExp)[] = []): string[] {
  const ok = (p: string) => allowed.some((a) => (typeof a === 'string' ? a === p : a.test(p)));
  return Object.entries(texts).flatMap(([channel, text]) => [
    ...forbidden.filter((f) => text.includes(f)).map((f) => `${channel}: contains ${f}`),
    ...absolutePaths(text).filter((p) => !ok(p)).map((p) => `${channel}: absolute path ${p}`),
  ]);
}

/** What no commet output may hold: the token (in HOME, the user name and every canary path), the repo, and the real machine's dirs. */
const commetForbidden = () => [T, USER, HOME, REPO, CLAUDE, REAL.home, REAL.tmp, REAL.realTmp];
/**
 * System paths the code itself names, the same on every machine and naming no one, so no leak under
 * Rule 2: the git hook's `#!/bin/sh` (`commet hook install` shows the hook it would write), the
 * factory's probe shell, its launchd job PATH (factory/launchd.ts) and gh default (factory/config.ts).
 */
const SYSTEM_PATHS = ['/bin/sh', '/usr/bin', '/bin', '/usr/sbin', '/sbin', '/opt/homebrew/bin'];
const leaks = (texts: Record<string, string>) => leaksIn(texts, commetForbidden(), SYSTEM_PATHS);
const FACTORY_ALLOWED = [...SYSTEM_PATHS,
  // Qodo's rule-search scope for the GitHub repo (`/<owner>/<repo>/`), not a path on this machine.
  '/owner/repo/',
  // The runner's own paths under a shared temp root, which name no one: the machine-wide full-suite lock, and the
  // self-test's scratch dir (mkdtemp's 6 characters), where Linux's TMPDIR is /tmp. Any other path there is a leak (Qodo 53aa8e91).
  /^\/(?:private\/)?(?:var\/)?tmp\/(?:commet-fullsuite\.lock|factory-selftest-[A-Za-z0-9]{6}(?:\/[\w.-]+)*)$/];

// ---- The fixture: a repo, an agent session and a few broken checkouts, all under the canary HOME ----

const git = (cwd: string, args: string[], env: Record<string, string> = {}) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, ...env } }).trim();

const SELF = { name: 'Ada Self', email: 'self@example.com' };
const AGENT_LINES = ['export function agentWritten(n: number): number {', '  return n * 2;', '}'];

function commit(dir: string, at: string, files: Record<string, string[]>, subject: string, author = SELF): void {
  for (const [path, lines] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), lines.join('\n') + '\n');
  }
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '-m', subject], { GIT_AUTHOR_NAME: author.name, GIT_AUTHOR_EMAIL: author.email, GIT_AUTHOR_DATE: at,
    GIT_COMMITTER_NAME: SELF.name, GIT_COMMITTER_EMAIL: SELF.email, GIT_COMMITTER_DATE: at });
}

function initRepo(dir: string): void {
  mkdirSync(dir, { recursive: true });
  git(dir, ['init', '-q', '-b', 'main']);
  for (const [k, v] of [['user.name', SELF.name], ['user.email', SELF.email], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) git(dir, ['config', k!, v!]);
}

/**
 * The repo: a human root commit, an agent commit its session wrote, then commits whose subject and
 * author name carry the canary paths (redacted to `<path>`, never dropped).
 */
function buildRepo(): void {
  initRepo(REPO);
  commit(REPO, '2026-10-01T08:00:00Z', { 'README.md': ['# Canary'], 'src/app.ts': ['export const app = 1;'], 'src/util/helpers.ts': ['export const help = 2;'],
    'test/app.test.ts': ['import { app } from "../src/app";'] }, 'feat: start');
  commit(REPO, '2026-10-10T10:00:00Z', { 'src/agent.ts': AGENT_LINES }, 'feat: agent helper');
  commit(REPO, '2026-10-11T10:00:00Z', { 'src/app.ts': ['export const app = 3;'] },
    `fix: copy ${HOME}/notes.txt, /opt/${USER}/x, C:\\Users\\${USER}\\x and ~${USER}/y (--prefix=${REPO})`);
  commit(REPO, '2026-10-12T10:00:00Z', { 'src/util/helpers.ts': ['export const help = 4;'] }, 'fix: helpers',
    { name: `Tom Mate (${HOME}/bin)`, email: 'mate@example.com' });
}

/** One Claude Code session in the repo, its cwd the canary repo path, with edits in and outside the repo and a Bash call. */
function writeSession(): void {
  const sid = '5c5c5c5c-5c5c-45c5-85c5-5c5c5c5c5c5c';
  const s = session(sid, REPO);
  const rows = [
    { ...s.user('u1', '2026-10-10T09:00:00.000Z'), gitBranch: `${HOME}/branch` },
    s.call('a2', '2026-10-10T09:10:00.000Z', 'Write', { file_path: join(REPO, 'src/agent.ts'), content: AGENT_LINES.join('\n') }),
    s.result('u3', 'a2', '2026-10-10T09:10:01.000Z', createResult(join(REPO, 'src/agent.ts'), AGENT_LINES)),
    s.call('a4', '2026-10-10T09:20:00.000Z', 'Write', { file_path: join(HOME, `notes-${T}.md`), content: 'x' }),
    s.result('u5', 'a4', '2026-10-10T09:20:01.000Z', createResult(join(HOME, `notes-${T}.md`), ['x'])),
    s.call('a6', '2026-10-10T09:25:00.000Z', 'Bash', { command: `cat ${HOME}/.ssh/id_${T}`, description: `read ${HOME}` }),
  ];
  const project = join(CLAUDE, 'projects', REPO.replace(/[^A-Za-z0-9]/g, '-'));
  mkdirSync(project, { recursive: true });
  writeFileSync(join(project, `${sid}.jsonl`), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
}

beforeAll(() => {
  ROOT = realTempDir(`commet-canary-${T}-`);
  HOME = join(ROOT, `HOME-${T}`, 'Users', USER);
  REPO = join(HOME, 'code', 'canary-repo');
  CLAUDE = join(HOME, '.claude');
  mkdirSync(HOME, { recursive: true });
  // os.homedir() and every child process (git) see the canary HOME and user. git-defender's hooksPath
  // is system config, so it still applies (JOURNAL 2026-11-28: never isolate it).
  vi.stubEnv('HOME', HOME);
  vi.stubEnv('USER', USER);
  vi.stubEnv('LOGNAME', USER);
  vi.stubEnv('COMMET_DEBUG', '');
  buildRepo();
  writeSession();
});

afterAll(() => {
  vi.unstubAllEnvs();
});

/** Every file under `dir`, by `prefix` + its path there ({} when there is no `dir`). */
function filesUnder(dir: string, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (rel: string) => {
    for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(r);
      else out[`${prefix}${r}`] = readFileSync(join(dir, r), 'utf8');
    }
  };
  if (existsSync(dir)) walk('');
  return out;
}

/** Runs `commet <args>` in `cwd` with the canary environment and no terminal; returns its channels, named. */
async function run(name: string, args: string[], cwd: string) {
  const r = await cli(args, cwd, { ...process.env, CLAUDE_CONFIG_DIR: CLAUDE });
  return { code: r.code, texts: { [`${name} stdout`]: r.out, [`${name} stderr`]: r.err } };
}

/** Runs each command and returns every channel's text, with the exit codes for a not-vacuous check. */
async function runAll(cases: [name: string, args: string[], cwd: string][]) {
  const texts: Record<string, string> = {};
  const codes: Record<string, number> = {};
  for (const [name, args, cwd] of cases) {
    const r = await run(name, args, cwd);
    Object.assign(texts, r.texts);
    codes[name] = r.code;
  }
  return { texts, codes };
}

// ---- The check itself can fail (#135) ----

describe('the leak check', () => {
  it('catches every leak form in a deliberately leaky string, and nothing in a clean one (#135)', () => {
    const leaky = [`wrote ${HOME}/x.json`, 'read /opt/elsewhere/secret.txt', '--prefix=/usr/local/secret', 'path:/srv/data', 'fix-/Users/alice/private.txt',
      'C:\\Users\\bob\\notes.txt', 'D:/work/x', '\\\\host\\share\\x', '~alice/notes', JSON.stringify({ detail: 'line one\n/home/carol/x' }),
      // A file URL is a local path, not a link (Qodo 57a5ab25).
      'open file:///opt/private.txt', 'and file://localhost/srv/notes'].join('\n');
    expect(leaksIn({ fixture: leaky }, [T])).toEqual([
      `fixture: contains ${T}`,
      `fixture: absolute path ${HOME}/x.json`, 'fixture: absolute path /opt/elsewhere/secret.txt', 'fixture: absolute path /usr/local/secret',
      'fixture: absolute path /srv/data', 'fixture: absolute path /Users/alice/private.txt', 'fixture: absolute path C:\\', 'fixture: absolute path D:/',
      'fixture: absolute path \\\\host\\', 'fixture: absolute path ~alice/', 'fixture: absolute path /home/carol/x',
      'fixture: absolute path /opt/private.txt', 'fixture: absolute path /srv/notes',
    ]);
    const clean = 'wrote <git-common-dir>/commet/snapshot.json, src/a.ts, ./b, ../c and ~/d; see https://github.com/o/r/pull/1 (1/2, and/or, 12:30)';
    expect(leaksIn({ clean }, [T])).toEqual([]);
  });
});

// ---- commet: the scan ----

describe('commet scan', () => {
  it('--out: stdout, stderr, the snapshot and its layout hold no canary or absolute path', async () => {
    const out = join(HOME, 'out', 'snap.json');
    mkdirSync(join(HOME, 'out'));
    const r = await run('scan --out', ['scan', '--out', out], REPO);
    expect(r.code, JSON.stringify(r.texts)).toBe(0);
    const snapshot = readFileSync(out, 'utf8');
    const layout = readFileSync(join(HOME, 'out', 'snap.layout.json'), 'utf8');
    // Not vacuous: the session was read and attributed the agent's commit, and the subject and author were kept, redacted.
    expect(snapshot).toContain('fix: copy <path>');
    expect(snapshot).toContain('Tom Mate (<path>)');
    expect(JSON.parse(snapshot).sessions).toHaveLength(1);
    expect(leaks({ ...r.texts, snapshot, layout })).toEqual([]);
  });

  it('the state-dir scan: stdout, stderr, snapshot.json and layout.json', async () => {
    const r = await run('scan', ['scan', '--no-root'], REPO);
    expect(r.code, JSON.stringify(r.texts)).toBe(0);
    const state = join(REPO, '.git/commet');
    expect(leaks({ ...r.texts, 'snapshot.json': readFileSync(join(state, 'snapshot.json'), 'utf8'),
      'layout.json': readFileSync(join(state, 'layout.json'), 'utf8') })).toEqual([]);
  });
});

// ---- commet: error paths ----

describe('commet error paths', () => {
  let NOREPO = '';
  let EMPTY = '';
  let SHALLOW = '';
  beforeAll(() => {
    NOREPO = join(HOME, 'not-a-repo');
    mkdirSync(NOREPO);
    EMPTY = join(HOME, 'code', 'no-commits');
    initRepo(EMPTY);
    SHALLOW = join(HOME, 'code', 'shallow');
    git(HOME, ['clone', '-q', '--depth', '1', `file://${REPO}`, SHALLOW]);
  });

  it('usage errors name no path', async () => {
    const { texts, codes } = await runAll([
      ['unknown command', ['bogus'], REPO], ['scan unknown option', ['scan', '--bogus'], REPO], ['scan --window', ['scan', '--window', '0'], REPO],
      ['scan --out without a file', ['scan', '--out'], REPO], ['scan --root absolute', ['scan', '--root', join(REPO, 'src')], REPO],
      ['scan --root missing', ['scan', '--root', 'nope', '--out', join(HOME, 'out-root.json')], REPO],
      ['start unknown option', ['--bogus'], REPO], ['start --out', ['--out', join(HOME, 'x.json')], REPO],
      ['open unknown option', ['open', '--bogus'], REPO], ['chart unknown option', ['chart', '--bogus'], REPO], ['beacon no note', ['beacon', '--', 'src/app.ts'], REPO],
      ['agent unknown', ['agent', 'bogus'], REPO], ['agent --cli missing', ['agent', 'on', '--cli', join(HOME, 'missing-cli')], REPO],
      ['hook unknown', ['hook', 'bogus'], REPO],
    ]);
    expect(Object.values(codes).every((c) => c === 2), JSON.stringify(codes)).toBe(true);
    expect(leaks(texts)).toEqual([]);
  });

  it('not a repo (exit 4), no HEAD (exit 4) and a shallow clone (exit 3) name no path', async () => {
    const { texts, codes } = await runAll([
      ['scan, not a repo', ['scan'], NOREPO], ['start, not a repo', [], NOREPO], ['open, not a repo', ['open', '--no-open'], NOREPO],
      ['chart, not a repo', ['chart', 'status'], NOREPO], ['beacon, not a repo', ['beacon'], NOREPO], ['agent, not a repo', ['agent', 'status'], NOREPO],
      ['hook, not a repo', ['hook', 'install'], NOREPO],
      ['scan, no HEAD', ['scan'], EMPTY], ['start, no HEAD', [], EMPTY],
      ['scan, shallow', ['scan'], SHALLOW], ['start, shallow', [], SHALLOW],
    ]);
    expect(codes).toMatchObject({ 'scan, not a repo': 4, 'start, not a repo': 4, 'open, not a repo': 4, 'scan, no HEAD': 4, 'start, no HEAD': 4,
      'scan, shallow': 3, 'start, shallow': 3 });
    expect(leaks(texts)).toEqual([]);
  });

  it('no snapshot yet (exit 5) names no path', async () => {
    const { texts, codes } = await runAll([
      ['open, no snapshot', ['open', '--no-open'], EMPTY], ['chart, no snapshot', ['chart', 'status'], EMPTY], ['beacon, no snapshot', ['beacon'], EMPTY],
    ]);
    expect(Object.values(codes).every((c) => c === 5 || c === 4), JSON.stringify(codes)).toBe(true);
    expect(leaks(texts)).toEqual([]);
  });
});

// ---- commet: status and summary text ----

describe('commet status text', () => {
  it('chart, beacon, agent and hook status and results name no path', async () => {
    const cliPath = join(HOME, '.local/bin/claude');
    mkdirSync(join(cliPath, '..'), { recursive: true });
    writeFileSync(cliPath, '#!/bin/sh\nexit 1\n');
    chmodSync(cliPath, 0o755);
    const { texts, codes } = await runAll([
      ['chart status', ['chart', 'status'], REPO], ['chart a file', ['chart', '--', 'src/app.ts'], REPO],
      ['chart with a note', ['chart', '--note', 'read it', '--', 'src/util/helpers.ts'], REPO],
      ['chart an absolute path', ['chart', join(REPO, 'src/app.ts')], REPO], ['chart outside', ['chart', join(HOME, 'x.ts')], REPO],
      ['chart a folder', ['chart', 'src'], REPO], ['chart a missing file', ['chart', 'nope.ts'], REPO],
      ['chart baseline', ['chart', 'baseline'], REPO], ['chart baseline --undo', ['chart', 'baseline', '--undo'], REPO],
      ['beacon list', ['beacon'], REPO], ['beacon leave', ['beacon', '--', 'src/app.ts', 'a note'], REPO], ['beacon list again', ['beacon', 'list'], REPO],
      ['beacon remove', ['beacon', '--remove', '--', 'src/app.ts'], REPO], ['beacon remove unplaced', ['beacon', '--remove-unplaced'], REPO],
      ['agent status', ['agent', 'status'], REPO], ['agent on --cli', ['agent', 'on', '--cli', cliPath], REPO], ['agent status, on', ['agent', 'status'], REPO],
      ['agent off', ['agent', 'off'], REPO],
    ]);
    expect(codes).toMatchObject({ 'chart status': 0, 'chart a file': 0, 'chart with a note': 0, 'chart outside': 2, 'beacon leave': 0, 'agent on --cli': 0 });
    expect(texts['agent status, on stdout']).toContain('AI features: on');
    expect(leaks(texts)).toEqual([]);
  });

  it('hook install and remove, refused or planned, name no path', async () => {
    const hooks: [string, string[], string][] = [['hook install', ['hook', 'install'], REPO],
      ['hook install --claude-only', ['hook', 'install', '--claude-only'], REPO], ['hook remove', ['hook', 'remove'], REPO]];
    // As this machine's git config has it (a system core.hooksPath, like git-defender's, refuses the git hooks)...
    const asIs = await runAll(hooks);
    // ...and with no system config, as on CI: the git hooks' plan, with the hook it would write (#397).
    const was = process.env['GIT_CONFIG_NOSYSTEM'];
    vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
    let plain: Awaited<ReturnType<typeof runAll>>;
    try {
      plain = await runAll(hooks.map(([name, args, cwd]) => [`${name}, no system config`, args, cwd]));
    } finally {
      vi.stubEnv('GIT_CONFIG_NOSYSTEM', was);
    }
    expect(plain.codes['hook install, no system config'], JSON.stringify(plain.texts)).toBe(7);
    expect(plain.texts['hook install, no system config stdout']).toContain('/post-commit: new hook');
    expect(plain.texts['hook install, no system config stdout']).toContain('#!/bin/sh');
    expect(leaks({ ...asIs.texts, ...plain.texts })).toEqual([]);
  });

  it('damaged state names the file, never its path or contents', async () => {
    const state = join(REPO, '.git/commet');
    const files = ['chart.json', 'beacons.json', 'agent.json', 'config.json'];
    const before = new Map(files.filter((f) => existsSync(join(state, f))).map((f) => [f, readFileSync(join(state, f))]));
    try {
      for (const f of files) writeFileSync(join(state, f), `${HOME}/damaged ${T}`);
      const { texts, codes } = await runAll([
        ['chart status, damaged', ['chart', 'status'], REPO], ['beacon, damaged', ['beacon'], REPO], ['agent status, damaged', ['agent', 'status'], REPO],
        ['scan, damaged config', ['scan'], REPO],
      ]);
      expect(Object.values(codes).every((c) => c === 5), JSON.stringify(codes)).toBe(true);
      expect(leaks(texts)).toEqual([]);
    } finally {
      for (const f of files) {
        const b = before.get(f);
        if (b) writeFileSync(join(state, f), b);
        else rmSync(join(state, f));
      }
    }
  });
});

// ---- commet: the agent bridge (src/agent/**) ----

describe('commet agent bridge', () => {
  /** Two quiz calls through a bridge whose fake agent CLI answers `results` in turn; every result, the status and the state files written. */
  async function bridgeRun(name: string, results: AgentExecResult[]) {
    const dir = join(HOME, `bridge-${name}`);
    const cliPath = join(HOME, 'bin', 'claude');
    mkdirSync(dir, { recursive: true });
    mkdirSync(join(cliPath, '..'), { recursive: true });
    writeFileSync(cliPath, '#!/bin/sh\nexit 99\n');
    chmodSync(cliPath, 0o755);
    const bridge = createBridge({ exec: fakeExec(results).exec, env: { PATH: '/nonexistent', HOME, COMMET_AGENT_CLI: cliPath }, home: HOME, today: () => '2026-12-02' });
    await writeAgentConfig(dir, 'granted', { model: 'haiku' });
    const input: QuizInput = { fileId: 'f_0123456789ab', path: SAMPLE_PATH, blobSha: 'a'.repeat(40), lines: SAMPLE_LINES, round: 0, avoid: [] };
    const calls = [await bridge.quizQuestions(dir, input), await bridge.quizQuestions(dir, { ...input, round: 1 })];
    const status = await bridge.agentStatus(dir);
    const texts = { 'call 1': JSON.stringify(calls[0]), 'call 2': JSON.stringify(calls[1]), status: JSON.stringify(status), ...filesUnder(dir) };
    return { calls, status, texts };
  }

  const ok = () => replay(recording('quiz-ok'));
  /** A run under a path-shaped model name. */
  const pathModel = (): AgentExecResult => ({ ...ok(), stdout: JSON.stringify({ ...JSON.parse(ok().stdout) as object, modelUsage: { [`${HOME}/sonnet`]: {} } }) });

  it('a failed call, the model warning and the state files name no path the agent CLI printed', async () => {
    const failed = { code: 1, timedOut: false, stderr: `Error: ENOENT, open '${HOME}/.claude/settings.json'`,
      stdout: JSON.stringify({ type: 'result', subtype: `error in ${HOME}`, is_error: true, result: `failed in ${REPO}`, total_cost_usd: 0.1 }) };
    const { calls, texts } = await bridgeRun('failed', [failed, ok()]);
    expect(calls[0]).toMatchObject({ ok: false, reason: 'agent-error' });
    expect(calls[1]!.ok).toBe(true);
    expect(Object.keys(texts).some((k) => k.startsWith('agent-cache/'))).toBe(true);
    expect(leaks(texts)).toEqual([]);
    // The warning quotes no path-shaped model, only its own text (bridge §2).
    const odd = await bridgeRun('warning', [pathModel()]);
    expect(odd.status.modelWarning).toBe('asked for haiku, but an unknown model ran');
    expect(leaks({ status: odd.texts['status']! })).toEqual([]);
  });

  // KNOWN LEAK (#121): the model ids the agent CLI reports are joined unfiltered into the result's `model`
  // (served to the view) and the cache file's `model` (src/agent/bridge.ts:354 `ran`), though modelWarning()
  // filters the same ids. Owner: src/agent/bridge.ts (the agent bridge, #202), outside this change's files.
  it.fails('a path-shaped model id the agent CLI reports reaches neither the result nor the cache', async () => {
    const { calls, texts } = await bridgeRun('model', [pathModel()]);
    expect(calls[0]!.ok).toBe(true);
    expect(leaks(texts)).toEqual([]);
  });
});

// ---- factory: the agent runner and the findings sweep ----

/** What no runner output may hold: the World's machine paths, the real machine's dirs and the canary user. */
const factoryForbidden = (w: World) => [T, USER, w.root, REAL.home, ...[REAL.tmp, REAL.realTmp].filter((d) => !SHARED_TEMP_DIRS.includes(d))];
/** Every file under the runner's state dir (`<git-common-dir>/factory`), by its path there. */
const stateFiles = (w: World) => filesUnder(join(w.commonDir, 'factory'), '.git/factory/');

/** Everything the runner wrote or said: its state files, printed lines, and every PR and issue text it posted. */
function factoryTexts(w: World, printed: string[], before: ReadonlySet<number> = new Set()): Record<string, string> {
  const texts: Record<string, string> = { ...stateFiles(w), printed: printed.join('') };
  for (const pr of w.prs) Object.assign(texts, { [`PR #${pr.number} title`]: pr.title, [`PR #${pr.number} body`]: pr.body },
    Object.fromEntries(pr.comments.map((c, i) => [`PR #${pr.number} comment ${i + 1}`, c])));
  for (const i of w.issues.values()) {
    if (!before.has(i.number)) Object.assign(texts, { [`issue #${i.number} title`]: i.title, [`issue #${i.number} body`]: i.body });
    Object.assign(texts, Object.fromEntries(i.comments.map((c, k) => [`issue #${i.number} comment ${k + 1}`, c])));
  }
  return texts;
}

/** The runner CLI's deps over a World, as factory/bin.ts builds them: the canary user, node under HOME, the build in the checkout. */
function factoryDeps(w: World, out: string[], err: string[]): CliDeps {
  const dist = join(w.repoDir, 'factory/dist');
  mkdirSync(dist, { recursive: true });
  writeFileSync(join(dist, 'bin.js'), '// runner');
  return { exec: w.exec, clock: w.clock, env: { PATH: '/usr/bin', GH_TOKEN: FAKE_TOKEN }, cwd: w.repoDir, home: w.home, uid: 501, user: USER,
    node: join(w.home, '.local/share/mise/installs/node/22/bin/node'), script: join(dist, 'bin.js'), print: (t) => out.push(t), printErr: (t) => err.push(t) };
}

/** A path outside HOME, the checkout and the OS temp dir: the runner knows nothing of it, so only a scrub of every absolute path removes it. */
const foreign = () => `/opt/${USER}/secret.txt, C:\\Users\\${USER}\\notes.txt and ${REAL.realTmp}/agent-scratch-${T}/x`;

describe('factory: machinePaths()', () => {
  it('leaves a shared temp root (Linux\'s /tmp, /var/tmp) as it is, as given or resolved: the full-suite lock reads the same on every machine', () => {
    const shared = ['/tmp', '/private/tmp', '/var/tmp', '/private/var/tmp'];
    for (const tmp of ['/tmp', '/var/tmp']) {
      vi.stubEnv('TMPDIR', tmp);
      try {
        const paths = machinePaths(defaults('/h', '/r', '/r/.git', 'o/r'));
        expect(paths.map(([p]) => p).filter((p) => shared.includes(p)), tmp).toEqual([]);
        // macOS resolves /var/tmp to /private/var/tmp (Qodo 084e90c9).
        const text = shared.map((d) => `lock=${d}/commet-fullsuite.lock`).join(' ');
        expect(redact(text, paths), tmp).toBe(text);
      } finally {
        vi.stubEnv('TMPDIR', REAL.tmpEnv);
      }
    }
  });

  it('a TMPDIR that does not exist neither breaks loading the runner nor is left out (Qodo 44010008)', async () => {
    const gone = join(ROOT, 'deleted-tmp');
    vi.resetModules();
    vi.stubEnv('TMPDIR', gone);
    try {
      const config = await import('../factory/config.js');
      expect(config.machinePaths(config.defaults('/h', '/r', '/r/.git', 'o/r'))).toContainEqual([gone, '<tmp>']);
    } finally {
      vi.stubEnv('TMPDIR', REAL.tmpEnv);
    }
  });
});

describe('factory: the leak check', () => {
  it('allows only the runner\'s own paths under a shared temp root, never another one quoted (Qodo 53aa8e91)', () => {
    const text = '/tmp/commet-fullsuite.lock /tmp/factory-selftest-AbC123/work /private/var/tmp/factory-selftest-x1Y2z3/denied/canary.txt '
      + '/tmp/alice/private.txt /var/tmp/factory-selftest-AbC123x/y /tmp/commet-fullsuite.lock.bak';
    expect(leaksIn({ factory: text }, [], FACTORY_ALLOWED)).toEqual([
      'factory: absolute path /tmp/alice/private.txt', 'factory: absolute path /var/tmp/factory-selftest-AbC123x/y',
      'factory: absolute path /tmp/commet-fullsuite.lock.bak',
    ]);
  });
});

describe('factory: redact()', () => {
  it('replaces a machine path only as a whole path, also after a JSON escape, and before a long value is cut short', () => {
    const tmp: [string, string][] = [['/tmp', '<tmp>'], ['/Users/me', '~']];
    expect(redact('cd /tmp/x; fix/tmp-cleanup src/tmp/y "/Users/me" /Users/me.', tmp)).toBe('cd <tmp>/x; fix/tmp-cleanup src/tmp/y "~" ~.');
    // A sibling that only starts like a machine path (another user's home) is no path the runner knows: it goes whole (Qodo b0c66405).
    expect(redact('/Users/meg/private.txt /tmpx/a /tmp-a /Users/me.bak/x', tmp)).toBe('<path>/private.txt <path>/a <path> <path>/x');
    // One beside a longer machine path, inside a shorter one, keeps the shorter one's name.
    expect(redact('/Users/me/repo2/x /Users/me/repo/y', [...tmp, ['/Users/me/repo', '.']])).toBe('~/repo2/x ./y');
    expect(redact(JSON.stringify({ detail: 'fatal:\n/Users/me/x' }), tmp)).toBe('{"detail":"fatal:\\n~/x"}');
    const printed: string[] = [];
    const home = `/Users/${USER}`;
    // Cut at 300 characters, the value would end in `/Users/cana…`, which no whole-path replacement matches.
    new RunLog(null, { now: () => 0, sleep: async () => undefined }, (l) => printed.push(l), [[home, '~']]).event('exec', { args: [`${'x'.repeat(286)} ${home}/y`] });
    expect(printed.join('')).toContain(' ~/y"]');
    expect(printed.join('')).not.toContain('/Users/');
  });
});

describe('factory: a ticket run', () => {
  /** A run whose ticket, Qodo finding and agent answers all quote `quoted`; returns every text it wrote and the forbidden list. */
  async function runQuoting(quoted: (w: World) => string) {
    const w = new World();
    try {
      const q = quoted(w);
      w.addIssue(24, { body: `${AC_BODY}\nSeen in ${q}.\n` });
      const f1 = firstHeadOnly(finding('f1', { title: `Reads ${q}`, description: `It opens ${q}.` }),
        finding('f1', { title: `Reads ${q}`, attribution_status: 'implemented' }));
      w.findings = (head) => [f1(head)];
      w.claude.push(agentDone({ pr_title: 'fix(scan): parse numstat on NUL', summary: `Edited ${q}.`,
        criteria: [{ criterion: 'x', met: true, evidence: `ran it in ${q}` }, { criterion: 'y', met: true, evidence: 'holds' }] }), fixDone('confirmed', 1, `traced to ${q}`));
      const printed: string[] = [];
      expect(await w.tick({}, { print: (l) => printed.push(l) })).toMatchObject({ state: 'done', issue: 24 });
      return { texts: factoryTexts(w, printed, new Set([24])), forbidden: factoryForbidden(w) };
    } finally {
      w.cleanup();
    }
  }

  it('the PR body, PR and issue comments, run files, logs and printed lines redact the machine paths the runner knows', async () => {
    const { texts, forbidden } = await runQuoting((w) => `${w.repoDir}/src/scan/repo.ts, ${w.home}/.ssh/config and ${w.commonDir}/factory/runs`);
    expect(Object.keys(texts).some((k) => k.endsWith('pr-body.md'))).toBe(true);
    expect(texts['PR #100 body']).toContain('Edited ./src/scan/repo.ts, ~/.ssh/config and ./.git/factory/runs.');
    expect(leaksIn(texts, forbidden, FACTORY_ALLOWED)).toEqual([]);
  });

  // KNOWN LEAK (#121, Qodo a7fb98cb): posts and run files redact only the paths in machinePaths(), so an agent's
  // or Qodo's text quoting any other absolute path is published as is. Owner: factory/runner.ts and
  // factory/report.ts (writeRunFile and post build the bodies; off limits to this change).
  it.fails('the same texts drop a foreign absolute path the agent or Qodo quotes', async () => {
    const { texts, forbidden } = await runQuoting(foreign);
    expect(leaksIn(texts, forbidden, FACTORY_ALLOWED)).toEqual([]);
  });
});

describe('factory: the findings sweep', () => {
  /**
   * `commet-factory sweep` through its CLI (so its printed summary is redacted as the CLI does), opening one
   * proposal from findings, and a judge draft, that all quote `quoted`.
   */
  async function sweepQuoting(quoted: (w: World) => string, name: (w: World) => string = (w) => `Copy ${w.home}`) {
    const w = new World();
    try {
      const q = quoted(w);
      w.startLedger();
      const said = (id: string) => kinded(id, 'framing', { description: `It opens ${q}.`, evidence: { explanation: `See ${q}.` } });
      w.addOwnerPr(3, [said('a1')], { startedAt: '2026-11-04T11:34:32.697940Z' });
      w.addOwnerPr(20, [said('a2'), said('a3')], { ticket: 16, startedAt: '2026-11-06T19:20:00.000000Z' });
      w.judge = (world, call) => (call.schema.properties?.['rule']
        ? judgeOut({ ...DRAFT, mistake: `Copies ${q}.`, rule: { name: name(w), what: `Not ${q}.`, where: q, why: q } })
        : kindJudge(world, call));
      const before = new Set(w.issues.keys());
      const out: string[] = [];
      const err: string[] = [];
      const d = factoryDeps(w, out, err);
      expect(await factoryMain(['sweep', '--max-calls', '20'], { ...d, env: { ...d.env, COMMET_FACTORY_LOCKED: '1' } })).toBe(0);
      expect(w.issues.has(200), out.join('')).toBe(true);
      // ledger.json is a cache of Qodo's own text, kept as fetched (it was already public on the PR): see the report.
      const { ['.git/factory/findings/ledger.json']: ledger, ...texts } = factoryTexts(w, [...out, ...err], before);
      return { texts, ledger: ledger!, forbidden: factoryForbidden(w) };
    } finally {
      w.cleanup();
    }
  }

  it('the proposal issue, the sweep log and its printed summary redact the machine paths the runner knows', async () => {
    const { texts, forbidden } = await sweepQuoting((w) => `${w.repoDir}/src/x.ts and ${w.home}/.claude/projects`);
    expect(texts['issue #200 body']).toContain('./src/x.ts and ~/.claude/projects');
    expect(texts['printed']).toContain('1 group(s) at the threshold');
    expect(leaksIn(texts, forbidden, FACTORY_ALLOWED)).toEqual([]);
  });

  it('the ledger holds no machine path of the runner\'s own when the findings quote none', async () => {
    const { ledger, forbidden } = await sweepQuoting(() => 'src/x.ts', () => 'Copy nothing');
    expect(ledger).toContain('"g-a1"');
    expect(leaksIn({ ledger }, forbidden, FACTORY_ALLOWED)).toEqual([]);
  });

  // KNOWN LEAK (#121, Qodo ed0b8e6b, 53ee33c4): scrubLocalPaths() removes only macOS temp and /Users or /home paths,
  // so a quoted /opt/… or C:\… path reaches the public proposal's title and body. Owner: factory/proposal.ts
  // and factory/repeats.ts (off limits to this change).
  it.fails('the proposal drops a foreign absolute path the findings or the draft quote', async () => {
    const { texts, forbidden } = await sweepQuoting(foreign);
    expect(leaksIn(texts, forbidden, FACTORY_ALLOWED)).toEqual([]);
  });
});

describe('factory: the runner CLI', () => {
  it('usage, config errors, install, uninstall and labels name no machine path or user', async () => {
    const w = new World();
    try {
      const out: string[] = [];
      const err: string[] = [];
      const d = factoryDeps(w, out, err);
      w.addIssue(24);
      const notGit: CliDeps['exec'] = (cmd, args, opts) => (cmd === 'git' ? Promise.resolve({ code: 128, stdout: '', stderr: `fatal: ${w.home}`, timedOut: false }) : w.exec(cmd, args, opts));
      const codes = [
        await factoryMain([], d), await factoryMain(['--bogus'], d), await factoryMain(['bogus'], d), await factoryMain(['help'], d),
        await factoryMain(['sweep', '--issue', '3'], d), await factoryMain(['tick', '--base', 'main'], d),
        await factoryMain(['tick'], { ...d, exec: notGit, cwd: join(w.home, 'somewhere') }),
        await factoryMain(['install', '--dry-run'], d), await factoryMain(['uninstall', '--dry-run'], d), await factoryMain(['labels', '--dry-run'], d),
        await factoryMain(['install'], d), await factoryMain(['uninstall'], d),
        // Without a local config, pre-flight fails and says so; with an empty one, the dry run says what it would do.
        await factoryMain(['tick', '--dry-run'], d), await factoryMain(['sweep', '--dry-run', '--max-calls', '0'], d),
      ];
      writeFileSync(join(w.commonDir, 'factory/local.json'), '{}');
      codes.push(await factoryMain(['tick', '--dry-run'], d));
      expect(codes).toEqual([2, 2, 2, 0, 2, 2, 2, 0, 0, 0, 0, 0, 1, 0, 0]);
      expect(out.join('')).toContain('would action=claim #24');
      expect(out.join('')).toContain('would write ~/Library/LaunchAgents/dev.commet.agent-runner.plist');
      expect(leaksIn({ ...stateFiles(w), stdout: out.join(''), stderr: err.join('') }, factoryForbidden(w), FACTORY_ALLOWED)).toEqual([]);
    } finally {
      w.cleanup();
    }
  });
});
