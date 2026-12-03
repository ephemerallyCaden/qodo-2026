// #349 (Qodo 24d04726): git accepts any committer or author date, so a branch, worktree or commit can be dated past
// what a snapshot writes ('YYYY-MM-DDTHH:MM:SSZ' ends at 9999-12-31T23:59:59Z) or past JS Date's range, where
// isoUtc() threw RangeError and stopped the scan. A ref or worktree with such a date is unreadable and counted
// (Rule 1), since its date decides its debris class and cleanup; a commit in HEAD's history, HEAD included, is
// dated that last second. The scan completes, and twice gives the same bytes (Rule 3: no wall clock).
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { SnapshotV02 } from '../src/core/snapshot/types.js';
import { cli } from './fixtures/cli.js';
import { realTempDir } from './fixtures/tmp.js';

/** 9999-06-01T12:00:00Z: late, but a date a snapshot can write. */
const Y9999 = 253_383_854_400;
/** Year 11476: inside JS Date's range, past four-digit years. */
const Y11476 = 300_000_000_000;
/** Past JS Date's range (8.64e12 s). */
const PAST_RANGE = 99_999_999_999_999;

const git = (cwd: string, args: string[], env: Record<string, string> = {}) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'Ada', GIT_AUTHOR_EMAIL: 'ada@example.com',
    GIT_COMMITTER_NAME: 'Ada', GIT_COMMITTER_EMAIL: 'ada@example.com', ...env } }).trim();
const when = (s: number) => `@${s} +0000`;
function commit(dir: string, file: string, at: { ct: number; at?: number }) {
  writeFileSync(join(dir, file), `${file} ${at.ct}\n`);
  git(dir, ['add', file]);
  git(dir, ['commit', '-q', '-m', file], { GIT_COMMITTER_DATE: when(at.ct), GIT_AUTHOR_DATE: when(at.at ?? at.ct) });
}

const NOV_1 = 1_793_534_400; // 2026-11-01T12:00:00Z
let dir: string;
let snap: SnapshotV02;
let text: string;
const scanIn = () => cli(['scan', '--no-ingest', '--no-root'], dir, { CLAUDE_CONFIG_DIR: join(dir, 'no-logs') });
beforeAll(async () => {
  const root = realTempDir('commet-future-');
  dir = join(root, 'repo');
  git(root, ['init', '-q', '-b', 'main', dir]);
  commit(dir, 'a.ts', { ct: NOV_1 });
  for (const [name, ct] of [['y9999', Y9999], ['y11476', Y11476], ['past-range', PAST_RANGE]] as const) {
    git(dir, ['checkout', '-q', '-b', name, 'main']);
    commit(dir, `${name}.ts`, { ct });
  }
  // A prunable worktree, detached on a commit dated past JS Date's range.
  const wt = join(root, 'gone');
  git(dir, ['worktree', 'add', '-q', '--detach', wt, 'past-range']);
  rmSync(wt, { recursive: true, force: true });
  git(dir, ['checkout', '-q', 'main']);
  commit(dir, 'c.ts', { ct: PAST_RANGE });
  // HEAD's own commit has an ordinary committer date but an author date past JS Date's range.
  commit(dir, 'b.ts', { ct: NOV_1 + 86_400, at: PAST_RANGE });
  const r = await scanIn();
  if (r.code !== 0) throw new Error(`scan failed (${r.code}): ${r.err}`);
  text = readFileSync(join(dir, '.git/commet/snapshot.json'), 'utf8');
  snap = JSON.parse(text) as SnapshotV02;
}, 120_000);

describe('a scan of refs, worktrees and commits dated far in the future', () => {
  it('reads a branch dated in year 9999 as it is', () => {
    expect(snap.branches.find((b) => b.name === 'y9999')).toMatchObject({ lastCommitDate: '9999-06-01T12:00:00Z', aheadCount: 1 });
  });

  it('counts a branch dated past year 9999 as unreadable, never writing a date it can\'t', () => {
    expect(snap.branches.map((b) => b.name)).toEqual(['y9999']);
    expect(snap.unreadable.branches).toBe(2);
    expect(snap.debris?.unreadable).toBe(3);
    expect(text).not.toMatch(/"[+-]\d{6}-/);
  });

  it('dates a commit in HEAD\'s history, by its committer or author, past the range as the last second a snapshot holds', () => {
    expect(snap.commits.map((c) => [c.subject, c.date, c.authorDate])).toEqual([['a.ts', '2026-11-01T12:00:00Z', '2026-11-01T12:00:00Z'],
      ['c.ts', '9999-12-31T23:59:59Z', '9999-12-31T23:59:59Z'], ['b.ts', '2026-11-02T12:00:00Z', '9999-12-31T23:59:59Z']]);
  });

  it('writes the same bytes on a second scan', async () => {
    const r = await scanIn();
    expect(r.code, r.err).toBe(0);
    expect(readFileSync(join(dir, '.git/commet/snapshot.json'), 'utf8')).toBe(text);
  });
});

describe('a scan whose HEAD is dated past what a snapshot writes', () => {
  it('places the window from the last second a snapshot holds, the same bytes each time', async () => {
    const repo = join(realTempDir('commet-future-head-'), 'repo');
    git(dir, ['init', '-q', '-b', 'main', repo]);
    commit(repo, 'a.ts', { ct: NOV_1 });
    commit(repo, 'b.ts', { ct: Y11476 });
    const scan = () => cli(['scan', '--no-ingest', '--no-root'], repo, { CLAUDE_CONFIG_DIR: join(repo, 'no-logs') });
    const snapshot = () => readFileSync(join(repo, '.git/commet/snapshot.json'), 'utf8');
    const r = await scan();
    expect(r.code, r.err).toBe(0);
    const first = snapshot();
    expect(JSON.parse(first)).toMatchObject({ repo: { headDate: '9999-12-31T23:59:59Z' }, window: { until: '9999-12-31T23:59:59Z' } });
    expect((await scan()).code).toBe(0);
    expect(snapshot()).toBe(first);
  });
});
