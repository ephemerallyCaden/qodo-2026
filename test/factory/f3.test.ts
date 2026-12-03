// Batch F3 (#320, #323, #325, #335): deferred Qodo findings from PR #93 in the runner, the review
// read and the logs. Each test failed on the code before its fix.
import { afterEach, describe, expect, it } from 'vitest';
import { LABELS } from '../../factory/config.js';
import { qodoState, type QodoOutput } from '../../factory/review.js';
import { assertGuardrails, finding, fixDone, implementDone, World } from './world.js';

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
