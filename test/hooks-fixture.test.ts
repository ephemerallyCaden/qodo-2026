// #130: test/hooks.test.ts flaked on CI (36 of 826 check-job attempts, 2026-11-10 to 11-28, every one on
// `.git/objects/maintenance.lock`). Every `git commit` starts git's own background auto-maintenance
// (`git maintenance run --auto --detach`). Since git 2.55 (ps/maintenance-daemonize-lockfix, RelNotes
// 2.55.0) the detached child keeps `objects/maintenance.lock` after `git commit` returns, until its
// background tasks are done, and it can write maintenance output (commit-graph, packs) then too. The
// suite's `tree(dir)` snapshots walk the whole `.git`, so a snapshot taken while the child ran differed
// from a later one, or the walk hit ENOENT on the lock between readdir and lstat.
//
// The fix is the fixture's isolated global config (fixtures/hooks.ts NO_AUTO_MAINTENANCE): with
// `maintenance.auto = false` a commit starts no child, so `.git` is still once git returns. These
// tests failed on git 2.54 and 2.56.1 before it (`test/probes/maintenance-lock.mjs` measures the race).
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { fakeCli, git, GIT_ENV, hook, hookRepo, tempDir, tree } from './fixtures/hooks.js';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

it('a hookRepo() commit starts no background git maintenance (deterministic, any git with auto-maintenance)', () => {
  const dir = hookRepo();
  const trace = join(tempDir('commet-hooks-fixture-trace-'), 'trace2.json');
  writeChange(dir);
  git(dir, ['commit', '-q', '-m', 'change'], { GIT_TRACE2_EVENT: trace });
  const events = readFileSync(trace, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as { event: string; argv?: string[] });
  // Not vacuous: the trace is the commit's own.
  expect(events.some((e) => e.event === 'start' && e.argv?.includes('commit'))).toBe(true);
  const children = events.filter((e) => e.event === 'child_start').map((e) => (e.argv ?? []).join(' '));
  // Without the fix: ['git maintenance run --auto --quiet --detach'].
  expect(children.filter((a) => a.includes('maintenance'))).toEqual([]);
});

// Forced interleaving: the same steps as hooks.test.ts 'installing twice changes nothing…' (failed on CI
// 10 times), with the background child given real work (a commit-graph, forced on through the fixture's
// own isolated global config, which its `maintenance.auto = false` still overrides) so that, without the
// fix, it is still running when the pristine snapshot is taken, as a loaded CI runner's descheduled child
// is. Git ≥ 2.55 then also leaves maintenance.lock in that snapshot; older git writes the graph after it.
// Either way the trees differed, every run.
it('a pristine .git snapshot right after hookRepo() still equals itself once any background maintenance would have run', async () => {
  appendFileSync(GIT_ENV.GIT_CONFIG_GLOBAL, '[maintenance "commit-graph"]\n\tenabled = true\n\tauto = 1\n');
  const dir = hookRepo();
  const paths = fakeCli();
  const pristine = tree(dir);
  expect((await hook(['install', '--yes'], dir, { paths })).code).toBe(0);
  expect((await hook(['remove'], dir)).code).toBe(0);
  await sleep(1000); // a background child would finish during the test
  const after = Object.fromEntries(Object.entries(tree(dir)).filter(([k]) => !k.startsWith('/.git/commet')));
  expect(after).toEqual(pristine);
});

function writeChange(dir: string) {
  appendFileSync(join(dir, 'README.md'), 'change\n');
  git(dir, ['add', 'README.md']);
}
