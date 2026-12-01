// #130 reproduction: test/hooks.test.ts flakes because every `git commit` in the hooks fixture starts
// git's own background auto-maintenance (`git maintenance run --auto --detach`). Since git 2.55
// (ps/maintenance-daemonize-lockfix, RelNotes 2.55.0) the detached child keeps
// `.git/objects/maintenance.lock` after `git commit` returns, until its background tasks are done, and
// it can write maintenance output (commit-graph, packs) then too. The suite's `tree(dir)` snapshots
// walk the whole `.git`, so a snapshot taken while the child runs differs from a later one ("expected
// { …(43) } to deeply equal { …(44) }" with `/.git/objects/maintenance.lock`), or the walk hits ENOENT
// on the lock between readdir and lstat. CI runs git 2.56.x; 36 of 826 CI check-job attempts
// (2026-11-10 to 11-28) failed in hooks.test.ts, every one on maintenance.lock.
//
// Every `repro` FAILS ON CURRENT CODE (it.fails keeps the suite green) and is the regression test for
// the fix: turning off auto-maintenance in the fixture's isolated git config (test/fixtures/hooks.ts
// GIT_ENV, e.g. `maintenance.auto = false`) makes both pass; the fix then turns `repro` into `it`.
// `REPRO_SHOW=1 npx vitest run test/repro-130-hooks-maintenance.test.ts` runs them as plain tests.
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { fakeCli, git, GIT_ENV, hook, hookRepo, tempDir, tree } from './fixtures/hooks.js';

const repro = process.env['REPRO_SHOW'] === '1' ? it : it.fails;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

repro('a hookRepo() commit starts no background git maintenance (deterministic, any git with auto-maintenance)', () => {
  const dir = hookRepo();
  const trace = join(tempDir('commet-repro130-trace-'), 'trace2.json');
  writeChange(dir);
  git(dir, ['commit', '-q', '-m', 'change'], { GIT_TRACE2_EVENT: trace });
  const children = readFileSync(trace, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as { event: string; argv?: string[] })
    .filter((e) => e.event === 'child_start').map((e) => (e.argv ?? []).join(' '));
  // Current fixture: ['git maintenance run --auto --quiet --detach'].
  expect(children.filter((a) => a.includes('maintenance'))).toEqual([]);
});

// Forced interleaving: the same steps as hooks.test.ts 'installing twice changes nothing…' (failed on CI
// 10 times), with the detached child given real work (a commit-graph, forced on through the fixture's
// own isolated global config, which a `maintenance.auto = false` there still overrides) so it is still
// running when the pristine snapshot is taken, as a loaded CI runner's descheduled child is. Git ≥ 2.55
// also leaves maintenance.lock in that snapshot; older git writes the graph after it. Either way the
// trees differ, every run.
repro('a pristine .git snapshot right after hookRepo() still equals itself once git\'s background maintenance has run', async () => {
  appendFileSync(GIT_ENV.GIT_CONFIG_GLOBAL, '[maintenance "commit-graph"]\n\tenabled = true\n\tauto = 1\n');
  const dir = hookRepo();
  const paths = fakeCli();
  const pristine = tree(dir);
  expect((await hook(['install', '--yes'], dir, { paths })).code).toBe(0);
  expect((await hook(['remove'], dir)).code).toBe(0);
  await sleep(1000); // the child finishes during the test
  const after = Object.fromEntries(Object.entries(tree(dir)).filter(([k]) => !k.startsWith('/.git/commet')));
  expect(after).toEqual(pristine);
});

function writeChange(dir: string) {
  appendFileSync(join(dir, 'README.md'), 'change\n');
  git(dir, ['add', 'README.md']);
}
