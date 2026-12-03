// Batch F3 (#320, #323, #325, #335): deferred Qodo findings from PR #93 in the runner, the review
// read and the logs. Each test failed on the code before its fix.
import { chmodSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LABELS, sameLogin } from '../../factory/config.js';
import { realExec } from '../../factory/exec.js';
import { qodoState, type QodoOutput } from '../../factory/review.js';
import { nulList } from '../../factory/runner.js';
import { assertGuardrails, cQuote, finding, fixDone, implementDone, World } from './world.js';

const MIN = 60_000;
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
const labels = (w: World, n: number) => [...w.issues.get(n)!.labels].sort();

describe('#320: a review run on the head with no usable started_at never loses to an older completed one', () => {
  const head = 'c'.repeat(40);
  const out = (runs: QodoOutput['runs']): QodoOutput => ({ runs, findings: [], truncated: false });
  const T = Date.parse('2026-11-09T12:00:00Z');

  it.each([
    ['no started_at', { run_id: 2, commit_sha: head, status: 'pending' }],
    ['an unparseable started_at', { run_id: 2, commit_sha: head, status: 'in_progress', started_at: 'soon' }],
  ])('a pending run with %s beside an older completed run is pending', (_, pending) => {
    const done = { run_id: 1, commit_sha: head, status: 'completed', started_at: '2026-11-09T11:00:00Z', review_effort: 'standard' };
    expect(qodoState(out([done, pending]), head, head, [], T, T - 60 * MIN, 0)).toMatchObject({ kind: 'pending' });
    expect(qodoState(out([pending, done]), head, head, [], T, T - 60 * MIN, 0)).toMatchObject({ kind: 'pending' });
  });

  // Kept on purpose: an older run Qodo never finished (#148's PR had 4) must not block a newer completed one forever.
  it('a dated older pending run still loses to a newer completed one', () => {
    const old = { run_id: 1, commit_sha: head, status: 'pending', started_at: '2026-11-09T10:00:00Z' };
    const done = { run_id: 2, commit_sha: head, status: 'completed', started_at: '2026-11-09T11:00:00Z', review_effort: 'standard' };
    expect(qodoState(out([old, done]), head, head, [], T, T - 60 * MIN, 0)).toMatchObject({ kind: 'complete' });
  });

  it('two undated runs, one unfinished: pending', () => {
    const a = { run_id: 1, commit_sha: head, status: 'completed', review_effort: 'standard' };
    const b = { run_id: 2, commit_sha: head, status: 'pending' };
    expect(qodoState(out([a, b]), head, head, [], T, T - 60 * MIN, 0)).toMatchObject({ kind: 'pending' });
  });

  it('runs on other heads do not count, and one completed run on the head is complete', () => {
    const other = { run_id: 1, commit_sha: 'd'.repeat(40), status: 'pending' };
    const done = { run_id: 2, commit_sha: head, status: 'completed', started_at: '2026-11-09T11:00:00Z', review_effort: 'standard' };
    expect(qodoState(out([other, done]), head, head, [], T, T - 60 * MIN, 0)).toMatchObject({ kind: 'complete' });
  });
});

describe('#323: done is only reported for a PR still open on the reviewed head', () => {
  const rejectAnd = (then: (w: World) => void) => (w: World, args: string[]) => {
    then(w); // during the fix round, after the last clean poll
    return fixDone('rejected', 0)(w, args);
  };

  it.each([
    ['someone pushed', (w: World) => { w.remoteHead = 'e'.repeat(40); }, /^the PR head moved to eeeeeee/],
    ['the PR was closed', (w: World) => { w.prs[0]!.state = 'CLOSED'; }, /^the PR is closed/],
  ])('%s after the last poll: agent-needs-help, never agent-done', async (_, change, reason) => {
    const w = world();
    w.findings = () => [finding('r1', { action_level: 'remediation_recommended' })];
    w.addIssue(24);
    w.claude.push(implementDone(), rejectAnd(change));
    expect(await w.tick()).toMatchObject({ state: 'needs-help', reason: expect.stringMatching(reason) });
    expect(labels(w, 24)).toEqual([LABELS.help]);
  });

  it('a PR that can\'t be read before reporting done is not done', async () => {
    const w = world();
    w.findings = () => [finding('r1', { action_level: 'remediation_recommended' })];
    w.addIssue(24);
    w.claude.push(implementDone(), rejectAnd((x) => { x.prViewOk = false; }));
    expect(await w.tick()).toMatchObject({ state: 'needs-help', reason: expect.stringContaining('could not re-read the PR') });
  });
});

describe('#325: claimed tickets can\'t hide a ready one', () => {
  it('over 100 older agent-working tickets: once the sweeps have handed them back, the oldest ready ticket is picked', async () => {
    const w = world();
    // Numbered clear of the fake's PR numbers (100 up).
    for (let n = 1001; n <= 1101; n++) w.addIssue(n, { labels: new Set([LABELS.working]), createdAt: `2026-10-01T00:00:${String(n % 60).padStart(2, '0')}Z` });
    w.addIssue(500, { createdAt: '2026-11-01T00:00:00Z' });
    w.claude.push(implementDone());
    // A full page of claimed tickets: sweep them, claim nothing (PR #417 2b157fbd).
    expect(await w.tick()).toEqual({ state: 'idle' });
    expect(w.callsTo('claude')).toHaveLength(0);
    w.now += 15 * MIN;
    expect(await w.tick()).toMatchObject({ state: 'done', issue: 500 });
  });

  it('PR #417 2b157fbd: a live run past a full page of claimed tickets is never run beside', async () => {
    const w = world();
    for (let n = 1001; n <= 1100; n++) w.addIssue(n, { labels: new Set([LABELS.working]), createdAt: '2026-10-01T00:00:00Z' });
    // The live run's ticket sorts after the page.
    w.addIssue(1200, { labels: new Set([LABELS.working]), createdAt: '2026-10-02T00:00:00Z' });
    w.addIssue(500, { createdAt: '2026-11-01T00:00:00Z' });
    expect(await w.tick()).toEqual({ state: 'idle' });
    expect(labels(w, 500)).toEqual([LABELS.ready]);
    expect(labels(w, 1200)).toEqual([LABELS.working]);
    expect(w.callsTo('claude')).toHaveLength(0);
  });

  it('asks for ready tickets without agent-working, oldest first, and for claimed ones on their own', async () => {
    const w = world();
    w.addIssue(5, { labels: new Set() });
    expect(await w.tick()).toEqual({ state: 'idle' });
    const lists = w.callsTo('gh').filter((c) => c.args[1] === 'list').map((c) => c.args[c.args.indexOf('--search') + 1]);
    expect(lists).toEqual([`sort:created-asc label:${LABELS.working}`, `sort:created-asc label:${LABELS.ready} -label:${LABELS.working}`]);
  });
});

describe('#335: the runner\'s records are private to its user', () => {
  const mode = (path: string) => statSync(path).mode & 0o777;

  it('state, run and sweep dirs are 0700, and every log, run file and heartbeat 0600', async () => {
    const w = world();
    w.addIssue(21, { labels: new Set([LABELS.working]) });
    w.addIssue(24);
    w.claude.push(implementDone());
    await w.tick();
    const state = join(w.commonDir, 'factory');
    for (const dir of [state, join(state, 'runs'), w.runDir(), join(state, 'sweep')]) expect(mode(dir), dir).toBe(0o700);
    const files = [join(state, 'ticks.jsonl'), ...readdirSync(w.runDir()).map((f) => join(w.runDir(), f)).filter((f) => statSync(f).isFile())];
    expect(files.map((f) => f.split('/').at(-1))).toEqual(expect.arrayContaining(['ticks.jsonl', 'log.jsonl', 'ticket.md', 'heartbeat.json', 'agent-1.json']));
    for (const f of files) expect(mode(f), f).toBe(0o600);
    for (const f of readdirSync(join(state, 'sweep'), { recursive: true }).map((f) => join(state, 'sweep', String(f)))) {
      expect(mode(f), f).toBe(statSync(f).isDirectory() ? 0o700 : 0o600);
    }
  });

  it('a log written before this change is made private on the next tick', async () => {
    const w = world();
    const state = join(w.commonDir, 'factory');
    mkdirSync(state, { recursive: true });
    writeFileSync(join(state, 'ticks.jsonl'), '');
    chmodSync(join(state, 'ticks.jsonl'), 0o644);
    await w.tick();
    expect(mode(join(state, 'ticks.jsonl'))).toBe(0o600);
  });
});

describe('#322 sibling: the owner\'s login is matched case-insensitively, as GitHub does', () => {
  it.each([
    ['the ticket author', (w: World) => w.addIssue(24, { author: 'OWNER' })],
    ['the labeller', (w: World) => w.addIssue(24, { labeler: 'Owner' })],
    ['the gh login', (w: World) => { w.addIssue(24); w.ghUser = 'OWNER'; }],
  ])('%s differing only in case is still the owner: the ticket is claimed and run', async (_, setup) => {
    const w = world();
    setup(w);
    w.claude.push(implementDone());
    expect(await w.tick()).toMatchObject({ state: 'done', issue: 24 });
  });

  it('a config owner spelled in another case (from the remote or --github) still matches', async () => {
    const w = world();
    w.addIssue(24);
    w.claude.push(implementDone());
    expect(await w.tick({ owner: 'Owner' })).toMatchObject({ state: 'done', issue: 24 });
  });

  it('another login is still refused', async () => {
    const w = world();
    w.addIssue(24, { author: 'owner2' });
    expect(await w.tick()).toMatchObject({ state: 'refused', reason: expect.stringContaining('opened by @owner2') });
    expect(sameLogin('', '')).toBe(false);
    expect(sameLogin(null, 'owner')).toBe(false);
    expect(sameLogin('ephemerallycaden', 'ephemerallyCaden')).toBe(true);
  });
});

describe('#420: changed paths are read NUL-framed, so a quoted protected path is still caught', () => {
  it('the fake prints paths as git does: C-quoted one a line, raw with -z', () => {
    expect(cQuote('.github/workflows/é.yml')).toBe('".github/workflows/\\303\\251.yml"');
    expect(cQuote('.claude/a\tb')).toBe('".claude/a\\tb"');
    expect(cQuote('src/plain.ts')).toBe('src/plain.ts');
  });

  it.each([
    ['é', '.github/workflows/é.yml'],
    ['a tab', '.github/workflows/a\tb.yml'],
    ['a quote', '.claude/settings"x.json'],
    ['a newline', '.github/x\ny.yml'],
    ['a backslash', '.claude/a\\b.json'],
  ])('a protected path holding %s stops the run before anything is pushed', async (_, path) => {
    const w = world();
    w.addIssue(24);
    w.changed = ['src/scan/repo.ts', path];
    w.claude.push(implementDone());
    expect(await w.tick()).toMatchObject({ state: 'needs-help', reason: `the agent changed protected paths: ${path}` });
    expect(w.gitCalls('push')).toHaveLength(0);
  });

  it('a rename out of .github is caught: rename detection off, so the old path is listed too', async () => {
    const w = world();
    w.addIssue(24);
    w.changed = ['.github/workflows/ci.yml', 'docs/ci.yml'];
    w.renamedFrom.add('.github/workflows/ci.yml');
    w.claude.push(implementDone());
    expect(await w.tick()).toMatchObject({ state: 'needs-help', reason: 'the agent changed protected paths: .github/workflows/ci.yml' });
  });

  it('reads the list with -z and --no-renames, and the status with -z', async () => {
    const w = world();
    w.addIssue(24);
    w.claude.push(implementDone());
    await w.tick();
    expect(w.gitCalls('diff')[0]!.args).toEqual(['diff', '--name-only', '-z', '--no-renames', `${w.base}...HEAD`]);
    expect(w.gitCalls('status')[0]!.args).toEqual(['status', '--porcelain', '-z', '--ignore-submodules=all']);
  });

  it('parses NUL tokens in order and refuses output cut off before its last NUL', () => {
    expect(nulList('')).toEqual([]);
    expect(nulList('a\0 b \0.github/x\ny\0')).toEqual(['a', ' b ', '.github/x\ny']);
    expect(nulList('a\0b')).toBeNull();
    expect(nulList('a\0\0')).toBeNull();
  });
});

describe('PR #417 r1 c2f98084: output past the capture cap is never read as whole', () => {
  it('realExec says when it dropped stdout past its cap, and only then', async () => {
    const capped = realExec(5_000, undefined, 4);
    expect(await capped('/bin/sh', ['-c', 'printf "aaaa\\0bbbb\\0"'], { timeoutMs: 5_000 })).toMatchObject({ stdout: 'aaaa', truncated: true });
    expect(await capped('/bin/sh', ['-c', 'printf "aa\\0"'], { timeoutMs: 5_000 })).toEqual({ code: 0, stdout: 'aa\0', stderr: '', timedOut: false });
  });

  it('a changed-path list cut off at a NUL stops the run: nothing pushed', async () => {
    const w = world();
    w.addIssue(24);
    w.truncate.add('diff');
    w.claude.push(implementDone());
    expect(await w.tick()).toMatchObject({ state: 'needs-help', reason: 'git diff printed more than the runner captures, so its output is incomplete' });
    expect(w.gitCalls('push')).toHaveLength(0);
  });
});

describe('PR #417 r1 1fbe938e: an undated completed run never hides a newer unfinished one', () => {
  const head = 'c'.repeat(40);
  const out = (runs: QodoOutput['runs']): QodoOutput => ({ runs, findings: [], truncated: false });
  const T = Date.parse('2026-11-09T12:00:00Z');

  it('an undated completed run beside a dated pending run is pending, in either order', () => {
    const done = { run_id: 1, commit_sha: head, status: 'completed', review_effort: 'standard' };
    const pending = { run_id: 2, commit_sha: head, status: 'in_progress', started_at: '2026-11-09T11:00:00Z' };
    expect(qodoState(out([done, pending]), head, head, [], T, T - 60 * MIN, 0)).toMatchObject({ kind: 'pending', why: 'run status in_progress' });
    expect(qodoState(out([pending, done]), head, head, [], T, T - 60 * MIN, 0)).toMatchObject({ kind: 'pending' });
  });

  it('a skipped newest run is still "skipped", and an undated completed run alone is complete', () => {
    const skip = { run_id: 3, commit_sha: head, status: 'completed', review_effort: 'skip', started_at: '2026-11-09T11:30:00Z' };
    const older = { run_id: 2, commit_sha: head, status: 'completed', review_effort: 'standard', started_at: '2026-11-09T11:00:00Z' };
    expect(qodoState(out([older, skip]), head, head, [], T, T - 60 * MIN, 0)).toMatchObject({ kind: 'skipped' });
    const alone = { run_id: 1, commit_sha: head, status: 'completed', review_effort: 'standard' };
    expect(qodoState(out([alone]), head, head, [], T, T - 60 * MIN, 0)).toMatchObject({ kind: 'complete' });
  });
});

describe('PR #417 r1 1e899929: records written before modes were set are closed off too', () => {
  it('a tick, however it is started, makes the state dir 0700, so an old 0644 run record is out of reach', async () => {
    const w = world();
    const state = join(w.commonDir, 'factory');
    const old = join(state, 'runs/20261101T000000Z-issue9');
    mkdirSync(old, { recursive: true, mode: 0o755 });
    chmodSync(state, 0o755);
    writeFileSync(join(old, 'log.jsonl'), '{}\n', { mode: 0o644 });
    expect(await w.tick()).toEqual({ state: 'idle' }); // runTick directly, as COMMET_FACTORY_LOCKED=1 does
    expect(statSync(state).mode & 0o777).toBe(0o700);
  });
});
