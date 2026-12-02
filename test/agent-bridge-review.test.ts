// PR #276 Qodo round 1 (#202): one failing-first test per finding, by its id. The bridge must not send
// after consent is withdrawn or past a lowered cap, never send a secret or excluded diff section, a
// binary, empty or unchanged file, cache only what it checked, drop invented paths from summaries, and
// call a CLI too old only when the CLI itself says so.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createBridge } from '../src/agent/bridge.js';
import { readSendable } from '../src/agent/send.js';
import { checkSummary } from '../src/core/agent-check.js';
import type { AgentExecResult, QuizInput } from '../src/core/contract/agent.js';
import { readAgentConfig, writeAgentConfig } from '../src/state/agent.js';
import { agentHome, fakeExec, recording, replay, SAMPLE_LINES, SAMPLE_PATH } from './fixtures/agent.js';
import { gitIn } from './fixtures/build/basic.js';
import { realTempDir } from './fixtures/tmp.js';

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

/** An exec that holds every agent call until `release()`, recording how many started. */
function gated(inner: ReturnType<typeof fakeExec>) {
  let release = () => {};
  const gate = new Promise<void>((r) => (release = r));
  let started = 0;
  const exec: typeof inner.exec = async (cmd, args, opts) => {
    if (args[0] !== '--help') {
      started++;
      await gate;
    }
    return inner.exec(cmd, args, opts);
  };
  return { exec, release: () => release(), started: () => started };
}
const settle = () => new Promise((r) => setTimeout(r, 30));

describe('2d3c74e5: settings are re-read right before each call', () => {
  it('a call queued behind another sends nothing once the user turned AI off', async () => {
    const s = await setup(['quiz-ok']);
    const g = gated(s.fake);
    const bridge = createBridge({ ...s.deps, exec: g.exec });
    const first = bridge.quizQuestions(s.dir, quizInput({ round: 0 }));
    const queued = bridge.quizQuestions(s.dir, quizInput({ round: 1 }));
    await settle();
    expect(g.started()).toBe(1);
    await writeAgentConfig(s.dir, 'declined');
    g.release();
    expect(await first).toMatchObject({ ok: true });
    expect(await queued).toEqual({ ok: false, reason: 'declined' });
    expect(s.fake.calls).toHaveLength(1);
  });

  it('a queued call honours a cap lowered meanwhile, and the model changed meanwhile', async () => {
    const s = await setup(['quiz-ok']);
    const g = gated(s.fake);
    const bridge = createBridge({ ...s.deps, exec: g.exec });
    const first = bridge.quizQuestions(s.dir, quizInput({ round: 0 }));
    const queued = bridge.quizQuestions(s.dir, quizInput({ round: 1 }));
    await settle();
    await writeAgentConfig(s.dir, 'granted', { dailyCap: 1 });
    g.release();
    await first;
    expect(await queued).toMatchObject({ ok: false, reason: 'cap-reached' });
    expect(s.fake.calls).toHaveLength(1);
    const t = await setup(['quiz-ok']);
    const h = gated(t.fake);
    const b2 = createBridge({ ...t.deps, exec: h.exec });
    const a = b2.quizQuestions(t.dir, quizInput({ round: 0 }));
    const b = b2.quizQuestions(t.dir, quizInput({ round: 1 }));
    await settle();
    await writeAgentConfig(t.dir, 'granted', { model: 'sonnet' });
    h.release();
    await a;
    await b;
    expect(t.fake.calls[1]!.args[t.fake.calls[1]!.args.indexOf('--model') + 1]).toBe('sonnet');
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
