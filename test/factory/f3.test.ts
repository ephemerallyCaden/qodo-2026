// Batch F3 (#320, #323, #325, #335): deferred Qodo findings from PR #93 in the runner, the review
// read and the logs. Each test failed on the code before its fix.
import { describe, expect, it } from 'vitest';
import { qodoState, type QodoOutput } from '../../factory/review.js';

const MIN = 60_000;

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
