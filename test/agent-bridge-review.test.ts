// PR #276 Qodo round 1 (#202): one failing-first test per finding, by its id. The bridge must not send
// after consent is withdrawn or past a lowered cap, never send a secret or excluded diff section, a
// binary, empty or unchanged file, cache only what it checked, drop invented paths from summaries, and
// call a CLI too old only when the CLI itself says so.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createBridge } from '../src/agent/bridge.js';
import { MAX_SEND_TOTAL, readSendable } from '../src/agent/send.js';
import { checkSummary, namedIn } from '../src/core/agent-check.js';
import { checkedBullets } from '../src/core/teammate-summary.js';
import type { AgentExecResult, QuizInput } from '../src/core/contract/agent.js';
import { readAgentConfig, writeAgentConfig } from '../src/state/agent.js';
import { agentHome, fakeExec, recording, replay, SAMPLE_LINES, SAMPLE_PATH } from './fixtures/agent.js';
import { gitIn } from './fixtures/build/basic.js';
import { realTempDir } from './fixtures/tmp.js';

/** Every agent.json read through the module (the bridge's), counted as each completes, with waiters. */
const reads = vi.hoisted(() => ({ done: 0, waiters: [] as { n: number; resolve: () => void }[] }));
vi.mock('../src/state/agent.js', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/state/agent.js')>();
  return {
    ...real,
    readAgentConfig: async (dir: string) => {
      try {
        return await real.readAgentConfig(dir);
      } finally {
        reads.done++;
        for (const w of reads.waiters.filter((x) => reads.done >= x.n)) w.resolve();
        reads.waiters = reads.waiters.filter((x) => reads.done < x.n);
      }
    },
  };
});
const readsDone = (n: number) => new Promise<void>((resolve) => (reads.done >= n ? resolve() : reads.waiters.push({ n, resolve })));

const BLOB = 'a'.repeat(40);
const BASE = 'b'.repeat(40);
const quizInput = (o: Partial<QuizInput> = {}): QuizInput => ({ fileId: 'f_0123456789ab', path: SAMPLE_PATH, blobSha: BLOB, lines: SAMPLE_LINES, round: 0, avoid: [], ...o });

async function setup(results: (AgentExecResult | string)[], help?: string) {
  const { dir, home, cli } = agentHome();
  const fake = fakeExec(results, help);
  const deps = { exec: fake.exec, env: { PATH: '/nonexistent', COMMET_AGENT_CLI: cli }, home, today: () => '2026-12-02' };
  await writeAgentConfig(dir, 'granted');
  return { bridge: createBridge(deps), deps, dir, fake };
}

/**
 * An exec that holds every agent call until `release()`. `entered` resolves once the first call is
 * inside it (held), so a test knows which call the bridge runs first: no timers.
 */
function gated(inner: ReturnType<typeof fakeExec>) {
  let release = () => {};
  const gate = new Promise<void>((r) => (release = r));
  let entered = () => {};
  const inside = new Promise<void>((r) => (entered = r));
  const exec: typeof inner.exec = async (cmd, args, opts) => {
    if (args[0] !== '--help') {
      entered();
      await gate;
    }
    return inner.exec(cmd, args, opts);
  };
  return { exec, release: () => release(), entered: inside };
}

/**
 * Two calls in a fixed order: `first` is held inside the exec, then `queued` starts and has passed its
 * own first check of agent.json (its read completed) before `change` runs. Which one the bridge runs
 * first was the CI flake (2026-12-02): both were started at once, and either could reach the queue first.
 */
async function queuedBehind(dir: string, bridge: ReturnType<typeof createBridge>, g: ReturnType<typeof gated>, change: () => Promise<unknown>) {
  const base = reads.done;
  const first = bridge.quizQuestions(dir, quizInput({ round: 0 }));
  await g.entered;
  // `first` read agent.json twice (its own check, then again right before its call); `queued`'s is the third.
  expect(reads.done - base).toBe(2);
  const queued = bridge.quizQuestions(dir, quizInput({ round: 1 }));
  await readsDone(base + 3);
  await change();
  g.release();
  return { first: await first, queued: await queued };
}

describe('2d3c74e5: settings are re-read right before each call', () => {
  it('a call queued behind another sends nothing once the user turned AI off', async () => {
    const s = await setup(['quiz-ok']);
    const g = gated(s.fake);
    const r = await queuedBehind(s.dir, createBridge({ ...s.deps, exec: g.exec }), g, () => writeAgentConfig(s.dir, 'declined'));
    expect(r.first).toMatchObject({ ok: true });
    expect(r.queued).toEqual({ ok: false, reason: 'declined' });
    expect(s.fake.calls).toHaveLength(1);
  });

  it('a queued call honours a cap lowered meanwhile', async () => {
    const s = await setup(['quiz-ok']);
    const g = gated(s.fake);
    const r = await queuedBehind(s.dir, createBridge({ ...s.deps, exec: g.exec }), g, () => writeAgentConfig(s.dir, 'granted', { dailyCap: 1 }));
    expect(r.first).toMatchObject({ ok: true });
    expect(r.queued).toMatchObject({ ok: false, reason: 'cap-reached' });
    expect(s.fake.calls).toHaveLength(1);
  });

  it('a queued call sends the model changed meanwhile', async () => {
    const s = await setup(['quiz-ok']);
    const g = gated(s.fake);
    const r = await queuedBehind(s.dir, createBridge({ ...s.deps, exec: g.exec }), g, () => writeAgentConfig(s.dir, 'granted', { model: 'sonnet' }));
    expect([r.first.ok, r.queued.ok]).toEqual([true, true]);
    const model = (i: number) => s.fake.calls[i]!.args[s.fake.calls[i]!.args.indexOf('--model') + 1];
    expect([model(0), model(1)]).toEqual(['haiku', 'sonnet']);
  });

  it('identical keys coalesce into one call: the second waits on the first, held in the exec', async () => {
    const s = await setup(['quiz-ok']);
    const g = gated(s.fake);
    const bridge = createBridge({ ...s.deps, exec: g.exec });
    const base = reads.done;
    const a = bridge.quizQuestions(s.dir, quizInput());
    await g.entered;
    const b = bridge.quizQuestions(s.dir, quizInput());
    // b's own check is done, so it has found a's call in flight before a is let go.
    await readsDone(base + 3);
    g.release();
    const [ra, rb] = [await a, await b];
    expect(ra).toEqual(rb);
    expect(ra).toMatchObject({ ok: true, cached: false });
    expect(s.fake.calls).toHaveLength(1);
  });

  it('the retry is not sent after the user turned AI off during the first attempt', async () => {
    const s = await setup([]);
    let n = 0;
    const exec: typeof s.fake.exec = async (_cmd, args) => {
      if (args[0] !== '--help') {
        n++;
        await writeAgentConfig(s.dir, 'declined');
      }
      return replay(recording('schema-invalid'));
    };
    const bridge = createBridge({ ...s.deps, exec });
    expect(await bridge.quizQuestions(s.dir, quizInput())).toEqual({ ok: false, reason: 'declined' });
    expect(n).toBe(1);
  });
});

describe('c0fcdf7c: a summary never sends a secret or excluded diff section, whatever the renderer did', () => {
  const input = (rendered: string) => ({ person: 'p_0123456789ab' as const, newestSha: BLOB, rendered, range: { from: BASE, to: BLOB, commits: 1 } });
  const ok = '### Commit 1 of 1\nFiles changed:\n- src/zoom.ts (modified, +1 -0)\n\n=== src/zoom.ts\n@@ -1 +1,2 @@\n+export function clampZoom() {}\n';
  it.each([
    ['a .env section', '=== .env\n@@ -0,0 +1 @@\n+TOKEN=1\n', 'secret'],
    ['a secret folder', '=== deploy/.ssh/config\n@@ -0,0 +1 @@\n+Host x\n', 'secret'],
    ['a key file', '=== certs/server.pem\n@@ -0,0 +1 @@\n+x\n', 'secret'],
    ['a rename from a secret', '=== src/settings.ts (renamed from .env.local)\n@@ -1 +1 @@\n-x\n+y\n', 'secret'],
    ['a file-list line', '### Commit 1 of 1\nFiles changed:\n- config/credentials.json (new, +3 -0)\n', 'secret'],
    ['a merged file-list line', '- .npmrc (modified, +1 -1, in 2 commits)\n', 'secret'],
    ['a lockfile section', '=== package-lock.json\n@@ -1 +1 @@\n-a\n+b\n', 'excluded'],
    ['a vendored section', '=== vendor/lib/x.js\n@@ -1 +1 @@\n-a\n+b\n', 'excluded'],
    ['a git header', 'diff --git a/.env b/.env\n+X=1\n', 'secret'],
    // Qodo PR #286 0901c2ab: a path that could forge a line of the input, as the renderer refuses it
    ['a section path with a tab', '=== src/a\tb.ts\n@@ -0,0 +1 @@\n+x\n', 'excluded'],
    ['a file-list line with U+0001', '- src/a\u0001b.ts (new, +1 -0)\n', 'excluded'],
    ['a rename from a bidi override', '=== src/ok.ts (renamed from src/\u202eold.ts)\n@@ -1 +1 @@\n-x\n+y\n', 'excluded'],
    ['a path that was not UTF-8', '=== src/caf\uFFFD.ts\n@@ -0,0 +1 @@\n+x\n', 'excluded'],
  ])('%s is refused before any call', async (_name, section, why) => {
    const s = await setup(['summary-ok']);
    expect(await s.bridge.teammateSummary(s.dir, input(`${ok}\n${section}`))).toEqual({ ok: false, reason: 'not-sendable', detail: why });
    expect(s.fake.calls).toHaveLength(0);
  });
  it('a clean rendering still goes through', async () => {
    const s = await setup(['summary-ok']);
    const r = await s.bridge.teammateSummary(s.dir, input(`${ok}=== src/camera.ts\n@@ -1 +1 @@\n+export function wrapAngle() {}\n`));
    expect(r).toMatchObject({ ok: true });
  });
});

describe('8c6784ec, 130b0293: binary and empty files are refused before any call', () => {
  it('a file git marks binary by attribute is excluded, like the scan excludes it', async () => {
    const repo = realTempDir('commet-agent-review-');
    const git = gitIn(repo);
    await git(['init', '-q', '-b', 'main']);
    writeFileSync(join(repo, '.gitattributes'), '*.dat binary\n*.nodiff -diff\n');
    writeFileSync(join(repo, 'table.dat'), 'plain text that git is told is binary\n');
    writeFileSync(join(repo, 'x.nodiff'), 'also plain text\n');
    writeFileSync(join(repo, 'ok.ts'), 'export const ok = 1;\n');
    writeFileSync(join(repo, 'empty.ts'), '');
    writeFileSync(join(repo, 'blank.ts'), '\n   \n\t\n');
    await git(['add', '-A']);
    await git(['-c', 'user.name=T', '-c', 'user.email=t@example.com', 'commit', '-qm', 'init']);
    expect(await readSendable({ repoDir: repo }, 'table.dat')).toEqual({ ok: false, why: 'excluded' });
    expect(await readSendable({ repoDir: repo }, 'x.nodiff')).toEqual({ ok: false, why: 'excluded' });
    expect(await readSendable({ repoDir: repo }, 'ok.ts')).toMatchObject({ ok: true });
    expect(await readSendable({ repoDir: repo }, 'empty.ts')).toEqual({ ok: false, why: 'empty' });
    expect(await readSendable({ repoDir: repo }, 'blank.ts')).toEqual({ ok: false, why: 'empty' });
  });

  it('the bridge spends no call on empty or all-blank lines', async () => {
    const s = await setup(['quiz-ok']);
    for (const lines of [[], [''], ['   ', '\t', '']]) {
      expect(await s.bridge.quizQuestions(s.dir, quizInput({ lines })), JSON.stringify(lines)).toEqual({ ok: false, reason: 'not-sendable', detail: 'empty' });
    }
    expect(s.fake.calls).toHaveLength(0);
  });
});

describe('38a7048e: an empty change is invalid input, never a call', () => {
  it('a change quiz or a debrief with no ranges', async () => {
    const s = await setup(['quiz-ok']);
    expect(await s.bridge.quizQuestions(s.dir, quizInput({ change: { base: BASE, ranges: [] } }))).toEqual({ ok: false, reason: 'agent-error', detail: 'nothing changed' });
    const files = [{ fileId: 'f_0123456789ab' as const, path: SAMPLE_PATH, blobSha: BLOB, lines: SAMPLE_LINES, ranges: [] as [number, number][] }];
    expect(await s.bridge.debriefQuestions(s.dir, { sessionKey: 's_0123456789abcd', files })).toEqual({ ok: false, reason: 'agent-error', detail: 'nothing changed' });
    expect(s.fake.calls).toHaveLength(0);
  });
});

describe('83f8dc58 (#331): a debrief\'s total send cap counts UTF-8 bytes, as each file\'s cap does', () => {
  // 200 lines of 100 three-byte characters: 60,199 bytes a file (under the 64 KiB file cap), but 20,199 characters
  const wide = Array.from({ length: 200 }, () => '\u20ac'.repeat(100));
  const files = (n: number) => Array.from({ length: n }, (_, i) => ({ fileId: `f_00000000000${i}` as const, path: `src/wide${i}.ts`, blobSha: String(i).repeat(40), lines: wide, ranges: [[1, 2]] as [number, number][] }));

  it('refuses one past MAX_SEND_TOTAL in bytes, though its characters fit, with no call', async () => {
    expect(Buffer.byteLength(wide.join('\n'), 'utf8') * 4).toBeGreaterThan(MAX_SEND_TOTAL);
    expect(wide.join('\n').length * 4).toBeLessThan(MAX_SEND_TOTAL);
    const s = await setup(['quiz-ok']);
    expect(await s.bridge.debriefQuestions(s.dir, { sessionKey: 's_0123456789abcd', files: files(4) })).toEqual({ ok: false, reason: 'not-sendable', detail: 'too-large' });
    expect(s.fake.calls).toHaveLength(0);
  });

  it('sends one within it', async () => {
    expect(Buffer.byteLength(wide.join('\n'), 'utf8') * 3).toBeLessThan(MAX_SEND_TOTAL);
    const s = await setup(['quiz-ok']);
    await s.bridge.debriefQuestions(s.dir, { sessionKey: 's_0123456789abcd', files: files(3) });
    expect(s.fake.calls[0]!.opts.input).toContain('<file path="src/wide2.ts"'); // all three went out (the recorded answer cites another file, so it retries)
  });
});

describe('e05888cf: the cache holds only the checked value', () => {
  it('a dropped question never reaches the cache', async () => {
    const good = (recording('quiz-ok').result as { structured_output: { questions: unknown[] } }).structured_output;
    const extra = { kind: 'point', difficulty: 3, prompt: 'Click a line past the end.', cite: { path: SAMPLE_PATH, startLine: 30, endLine: 31 }, explanation: 'x' };
    const result = { ...(recording('quiz-ok').result as object), structured_output: { questions: [...good.questions, extra] } };
    const s = await setup([{ code: 0, stdout: JSON.stringify(result), stderr: '', timedOut: false }]);
    expect(await s.bridge.quizQuestions(s.dir, quizInput())).toMatchObject({ ok: true });
    const dir = join(s.dir, 'agent-cache', 'quiz');
    const entry = JSON.parse(readFileSync(join(dir, readdirSync(dir)[0]!), 'utf8')) as { output: { questions: { prompt: string }[] } };
    expect(entry.output.questions).toHaveLength(6);
    expect(JSON.stringify(entry)).not.toContain('past the end');
  });
});

describe('54792e46: a bullet naming a path the input never mentions is dropped', () => {
  const input = 'diff --git a/src/zoom.ts b/src/zoom.ts\n+export function clampZoom() {}\n+// see config.yaml\n';
  it('bare paths and file names, backticked or not', () => {
    const r = checkSummary({ bullets: ['Changed src/zoom.ts to clamp NaN, e.g. a bad pinch.', 'Added src/missing.ts with a helper.', 'Touched notes.md too.', 'Read config.yaml for limits.'] }, input);
    expect(r).toEqual({ ok: true, bullets: ['Changed src/zoom.ts to clamp NaN, e.g. a bad pinch.', 'Read config.yaml for limits.'], dropped: 2 });
    expect(checkSummary({ bullets: ['Added src/missing.ts.', 'Added lib/other.ts.', 'Changed `clampZoom`.'] }, input)).toMatchObject({ ok: false });
  });
});

describe('c4ff00c8 (#338): a bullet\'s names must be whole names in the input, never a part of a longer one', () => {
  const input = '=== src/foo.ts.bak\n- src/foo.ts.bak (modified, +2 -1)\n=== src/core/zoom.ts\n+export const MAX_ZOOM = 8;\n+const config = { timeout: 1 };\n+use(config.timeout);\n';
  const near = ['Changed src/foo.ts to log.', 'Renamed `MAX` to a constant.', 'Changed `src/foo` handling.', 'Moved ore/zoom.ts aside.'];
  const whole = ['Changed src/foo.ts.bak to log.', 'Raised `MAX_ZOOM` in zoom.ts.', 'Tidied `src/core/` and `config`.', 'Read `config.timeout` in src/core/zoom.ts.'];

  it('drops a near-miss path or name (checkSummary, the bridge\'s check)', () => {
    for (const b of near) expect(checkSummary({ bullets: [b, whole[0]!, whole[1]!] }, input), b).toMatchObject({ ok: true, dropped: 1 });
  });

  it('keeps a whole name: a file name of a path, a folder of one, an identifier before its member', () => {
    expect(checkSummary({ bullets: whole }, input)).toEqual({ ok: true, bullets: whole, dropped: 0 });
  });

  it('the view\'s bullets agree (checkedBullets, the same check)', () => {
    expect(checkedBullets([...near, ...whole], input)).toEqual({ bullets: whole.slice(0, 5), dropped: near.length });
  });
});

describe('3a7692b1, 8231fe53, 9a3c88ec: one table for whole names, paths and code alike', () => {
  // Files the input lists (a root one too, with no folder), a path in an import, and code with member chains.
  const input = [
    '=== src/foo.ts.bak', '- src/foo.ts.bak (modified, +2 -1)', '=== src/foo.ts..bak', '=== src/core/zoom.ts', '=== foo.ts.bak',
    '+use(process.env.HOME);', '+app.config.timeout = 1;', '+other$foo();', '+const MAX_ZOOM = 8;', "+import { x } from '../core/x.js';", '+// see src/core/zoom.ts.',
  ].join('\n');
  const TABLE: [string, boolean, string][] = [
    ['src/foo.ts', false, 'only src/foo.ts.bak and src/foo.ts..bak are listed (#338, 8231fe53)'],
    ['src/foo.ts.bak', true, 'a listed path, whole'],
    ['foo.ts', false, 'only foo.ts.bak, a root file, and src/foo.ts.bak'],
    ['foo.ts.bak', true, 'a root file, whole'],
    ['zoom.ts', true, 'the file name of a listed path'],
    ['core/zoom.ts', true, 'a path\'s last folders and file'],
    ['ore/zoom.ts', false, 'not from a folder boundary'],
    ['src/core', true, 'a folder of a listed path'],
    ['src/core/', true, 'the same folder with its slash'],
    ['src/co', false, 'part of a folder name'],
    ['x.js', true, 'the file an import path names'],
    ['core/x', false, 'part of a file name in a path'],
    ['process.env', true, 'code: a member chain inside a longer one (9a3c88ec)'],
    ['env.HOME', true, 'code: the end of a member chain'],
    ['config.timeout', true, 'code: a member chain after another member (9a3c88ec)'],
    ['config', true, 'code: an identifier before its member'],
    ['MAX_ZOOM', true, 'code: an identifier, whole'],
    ['MAX', false, 'code: part of a longer identifier'],
    ['foo', false, 'code: `other$foo` is one identifier ($ is an identifier character, 3a7692b1)'],
    ['$foo', false, 'code: part of other$foo'],
  ];

  it('decides each name the same way, whether it reads as a path or as code', () => {
    for (const [name, named, why] of TABLE) expect(namedIn(name, input), `${name}: ${why}`).toBe(named);
  });

  it('the bridge\'s and the view\'s bullet checks agree with it', () => {
    const named = TABLE.filter(([, n]) => n).map(([name]) => `Changed \`${name}\`.`);
    const not = TABLE.filter(([, n]) => !n).map(([name]) => `Changed \`${name}\`.`);
    for (const b of not) expect(checkSummary({ bullets: [b, named[0]!, named[1]!] }, input), b).toMatchObject({ ok: true, dropped: 1 });
    for (const b of named) expect(checkSummary({ bullets: [b, named[0]!] }, input), b).toMatchObject({ ok: true, dropped: 0 });
    for (const b of [...named, ...not]) expect(checkedBullets([b], input).bullets.length, b).toBe(named.includes(b) ? 1 : 0);
  });
});

describe('f894544d: too-old only when the CLI refuses a required flag', () => {
  it('help text alone never marks it; an unknown-option failure for --safe-mode does', async () => {
    const noJson = (stderr: string): AgentExecResult => ({ code: 1, stdout: '', stderr, timedOut: false });
    const lacking = 'Usage: claude [options]\n  --print\n';
    const a = await setup([noJson('Error: something else went wrong\n')], lacking);
    expect(await a.bridge.quizQuestions(a.dir, quizInput())).toMatchObject({ ok: false, reason: 'agent-error' });
    expect((await a.bridge.agentStatus(a.dir)).reason).toBeUndefined();
    const b = await setup([noJson("error: unknown option '--safe-mode'\n")]);
    expect(await b.bridge.quizQuestions(b.dir, quizInput())).toMatchObject({ ok: false, reason: 'too-old' });
    expect(await b.bridge.agentStatus(b.dir)).toMatchObject({ available: false, reason: 'too-old' });
    const c = await setup([noJson("error: unknown option '--frobnicate'\n")], lacking);
    expect(await c.bridge.quizQuestions(c.dir, quizInput())).toMatchObject({ ok: false, reason: 'agent-error' });
    // The settings file is untouched by any of it.
    expect(await readAgentConfig(c.dir)).toMatchObject({ consent: 'granted' });
  });
});
