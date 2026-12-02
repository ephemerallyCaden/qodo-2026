// The runner's gates added after the Nov 10 – Dec 2 run data: hard timers on its own checks, the
// WIP limit, heartbeats and orphaned runs, the pre-build Codebase Wisdom check, the ticket's
// decisions as Qodo review notes, disputes through @qodo and Qodo's Merge Risk tier.
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { defaults, LABELS, parseLocalConfig, withLocalConfig } from '../../factory/config.js';
import { realExec } from '../../factory/exec.js';
import { tempDir } from '../fixtures/tmp.js';
import { assertGuardrails, implementDone, World } from './world.js';

const worlds: World[] = [];
const world = () => {
  const w = new World();
  worlds.push(w);
  return w;
};

afterEach(() => {
  for (const w of worlds.splice(0)) {
    assertGuardrails(w);
    w.cleanup();
  }
});

const MIN = 60_000;
const labels = (w: World, n: number) => [...w.issues.get(n)!.labels].sort();

describe('hard timers on the runner\'s own checks (#201)', () => {
  it('gives each check its own timer: 10 min for npm ci and rebuild, build, typecheck and lint, 20 min for npm test', async () => {
    const w = world();
    w.addIssue(24);
    w.claude.push(implementDone());
    expect(await w.tick()).toMatchObject({ state: 'done' });
    expect(w.npmCalls().map((c) => [c.args.join(' '), c.timeoutMs / MIN])).toEqual([
      ['ci --ignore-scripts', 10], ['rebuild', 10], ['run build', 10], ['run typecheck', 10], ['run lint', 10], ['test', 20],
    ]);
  });

  it('a check that runs out of time stops the run with "check timed out: <name>", with no fix round and nothing pushed', async () => {
    const w = world();
    w.addIssue(24);
    w.hangs.add('npm test');
    w.claude.push(implementDone());
    expect(await w.tick()).toEqual({ state: 'needs-help', issue: 24, reason: 'check timed out: npm test' });
    expect(labels(w, 24)).toEqual([LABELS.help]);
    expect(w.agentCalls()).toHaveLength(1);
    expect(w.gitCalls('push')).toHaveLength(0);
    expect(w.issues.get(24)!.comments.at(-1)).toContain('check timed out: npm test');
  });

  it('npm ci running out of time stops the run before any agent', async () => {
    const w = world();
    w.addIssue(24);
    w.hangs.add('npm ci');
    expect(await w.tick()).toEqual({ state: 'needs-help', issue: 24, reason: 'check timed out: npm ci' });
    expect(w.agentCalls()).toHaveLength(0);
  });

  it('takes the timers from the config', async () => {
    const w = world();
    w.addIssue(24);
    w.claude.push(implementDone());
    const c = w.config();
    await w.tick({ checkTimeouts: { ...c.checkTimeouts, test: 30 * MIN } });
    expect(w.npmCalls().at(-1)!.timeoutMs).toBe(30 * MIN);
  });
});

describe('a timed-out command always returns (#201)', () => {
  it('stops waiting after the kill even when a process that left the group still holds its output open', async () => {
    const timers: (() => void)[] = [];
    const exec = realExec(5_000, (fn) => {
      timers.push(fn);
      return () => {};
    });
    const dir = tempDir('abandon-');
    const pidFile = join(dir, 'pid');
    // The command exits at once; its child starts its own session (out of reach of the group kill) and keeps stdout and stderr.
    const script = 'use POSIX; exit 0 if fork; POSIX::setsid(); open(my $f, ">", $ARGV[0]); print $f "$$\\n"; close $f; sleep 30;';
    const run = exec('/usr/bin/perl', ['-e', script, pidFile], { timeoutMs: 60_000 });
    await until(() => existsSync(pidFile) && readFileSync(pidFile, 'utf8').endsWith('\n'), 'the escaped pid');
    const escaped = Number(readFileSync(pidFile, 'utf8').trim());
    try {
      timers.shift()!(); // the kill timer: SIGTERM to the group
      timers.shift()!(); // the grace timer: SIGKILL to the group, which the escaped process is not in
      expect(timers).toHaveLength(1);
      timers.shift()!(); // the last timer: stop waiting for the pipes
      const res = await Promise.race([run, new Promise<'hung'>((r) => setTimeout(() => r('hung'), 3_000))]);
      expect(res).toMatchObject({ timedOut: true, code: null });
    } finally {
      process.kill(escaped, 'SIGKILL');
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

async function until(ok: () => boolean, what: string, ms = 30_000): Promise<void> {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

describe('the local config sets the checks\' timers', () => {
  it('reads checkTimeoutMinutes and applies them in minutes over the defaults', () => {
    expect(parseLocalConfig(JSON.stringify({ checkTimeoutMinutes: { test: 30, npmCi: 12.5 } }))).toEqual({ checkTimeoutMinutes: { test: 30, npmCi: 12.5 } });
    const base = defaults('/h', '/r', '/r/.git', 'o/r');
    const cfg = withLocalConfig(base, { checkTimeoutMinutes: { test: 30 } });
    expect(cfg.checkTimeouts).toEqual({ ...base.checkTimeouts, test: 30 * MIN });
    expect(base.checkTimeouts.test).toBe(20 * MIN);
  });

  it.each([
    ['not an object', { checkTimeoutMinutes: 20 }, '"checkTimeoutMinutes" must be an object'],
    ['an unknown check', { checkTimeoutMinutes: { tests: 20 } }, '"checkTimeoutMinutes" has unknown key(s) "tests"'],
    ['zero', { checkTimeoutMinutes: { test: 0 } }, '"checkTimeoutMinutes.test" must be a number of minutes, above 0 and at most 120'],
    ['over two hours', { checkTimeoutMinutes: { lint: 121 } }, '"checkTimeoutMinutes.lint" must be a number of minutes, above 0 and at most 120'],
    ['text', { checkTimeoutMinutes: { build: '10' } }, '"checkTimeoutMinutes.build" must be a number of minutes, above 0 and at most 120'],
  ])('refuses %s', (_, v, why) => {
    expect(parseLocalConfig(JSON.stringify(v))).toBe(why);
  });
});

describe('the WIP limit', () => {
  const openPr = (w: World, number: number) => w.addOwnerPr(number, [], { over: { state: 'OPEN' } });

  it('ships off: with wipLimit 0 it never lists PRs and claims as before', async () => {
    const w = world();
    expect(defaults('/h', '/r', '/r/.git', 'o/r').wipLimit).toBe(0);
    w.addIssue(24);
    for (const n of [1, 2, 3]) openPr(w, n);
    w.claude.push(implementDone());
    expect(await w.tick()).toMatchObject({ state: 'done' });
    expect(w.callsTo('gh').filter((c) => c.args[0] === 'pr' && c.args[1] === 'list')).toHaveLength(0);
  });

  it('at the limit: logs idle: wip and claims nothing', async () => {
    const w = world();
    w.addIssue(24);
    for (const n of [1, 2, 3]) openPr(w, n);
    expect(await w.tick({ wipLimit: 3 })).toEqual({ state: 'idle', reason: 'wip' });
    expect(labels(w, 24)).toEqual([LABELS.ready]);
    expect(w.issues.get(24)!.comments).toEqual([]);
    expect(w.callsTo('claude')).toHaveLength(0);
    const list = w.callsTo('gh').find((c) => c.args[0] === 'pr' && c.args[1] === 'list')!;
    expect(list.args).toEqual(['pr', 'list', '--repo', 'owner/repo', '--base', 'session/week1', '--state', 'open', '--json', 'number', '--limit', '100']);
    const ticks = w.readLog(join(w.commonDir, 'factory/ticks.jsonl'));
    expect(ticks.at(-1)).toMatchObject({ event: 'idle', reason: 'wip', openPrs: 3, wipLimit: 3, next: 24 });
  });

  it('below the limit it claims, counting only open PRs into the base', async () => {
    const w = world();
    w.addIssue(24);
    openPr(w, 1);
    openPr(w, 2);
    w.addOwnerPr(3, []); // merged
    w.claude.push(implementDone());
    expect(await w.tick({ wipLimit: 3 })).toMatchObject({ state: 'done' });
  });

  it('a failed PR list claims nothing (fail closed)', async () => {
    const w = world();
    w.addIssue(24);
    w.prListOk = false;
    expect(await w.tick({ wipLimit: 3 })).toMatchObject({ state: 'error' });
    expect(labels(w, 24)).toEqual([LABELS.ready]);
  });

  it('still sweeps orphans first, and an idle tick with nothing ready never lists PRs', async () => {
    const w = world();
    w.addIssue(21, { labels: new Set([LABELS.working]) });
    expect(await w.tick({ wipLimit: 3 })).toEqual({ state: 'idle' });
    expect(labels(w, 21)).toEqual([LABELS.help]);
    expect(w.callsTo('gh').filter((c) => c.args[0] === 'pr' && c.args[1] === 'list')).toHaveLength(0);
  });

  it('the local config sets it', () => {
    expect(parseLocalConfig('{"wipLimit": 3}')).toEqual({ wipLimit: 3 });
    expect(withLocalConfig(defaults('/h', '/r', '/r/.git', 'o/r'), { wipLimit: 3 }).wipLimit).toBe(3);
    expect(withLocalConfig(defaults('/h', '/r', '/r/.git', 'o/r'), {}).wipLimit).toBe(0);
    for (const bad of ['-1', '2.5', '"3"']) expect(parseLocalConfig(`{"wipLimit": ${bad}}`)).toBe('"wipLimit" must be a whole number of open PRs, 0 for off');
  });
});
