// visual-proof (#447): the run read the data clone's HEAD and file list with git in its own unsandboxed process,
// in a repo the revision's scan and CLI steps (run under the sandbox, which lets them write anywhere in scratch)
// could have changed. A core.fsmonitor planted in its .git/config then ran with the user's full rights: a
// sandbox escape. Now the run refuses a data repo whose config changed after it was made, and reads it with git
// under the sandbox, with core.fsmonitor and hooks turned off, so a planted command never runs at all.
import { chmodSync, existsSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { configDigest, makeFixtureRepo, NESTED_SANDBOX, probeSandbox, readDataRepo, sandboxProfile } from '../../.claude/skills/visual-proof/scripts/prepare.js';
import { Stop } from '../../.claude/skills/visual-proof/scripts/rules.js';
import { realTempDir } from '../fixtures/tmp.js';

/** A scene's own repo in a scratch dir, and an fsmonitor command that leaves a mark if it ever runs. */
function scratch() {
  const root = realTempDir('commet-vp-447-'), repo = join(root, 'repo');
  makeFixtureRepo({ 'aa/one.ts': 'one\n', 'README.md': '# r\n' }, '2026-10-10T09:00:00Z', repo);
  const marker = join(root, 'fsmonitor-ran'), hook = join(root, 'fsmonitor.sh');
  writeFileSync(hook, `#!/bin/sh\ntouch '${marker}'\n`);
  chmodSync(hook, 0o755);
  const plant = () => execFileSync('git', ['config', 'core.fsmonitor', hook], { cwd: repo });
  const profile = sandboxProfile({ home: homedir(), env: {}, writable: [root] });
  return { root, repo, marker, plant, profile };
}

describe('readDataRepo (#447)', () => {
  it.skipIf(process.platform !== 'darwin')('refuses a data repo whose git config changed after the run made it, and the planted fsmonitor never runs', (ctx) => {
    ctx.skip(probeSandbox() === 'nested', NESTED_SANDBOX);
    const s = scratch();
    const config = configDigest(s.repo, s.root);
    s.plant(); // the revision's scan, or a CLI step, writes the clone's config
    let got: unknown;
    try { readDataRepo(s.repo, s.profile, config, s.root); } catch (e) { got = e; }
    expect(got).toBeInstanceOf(Stop);
    expect((got as Stop).code).toBe('privacy');
    expect((got as Stop).message).toBe("the data clone's git config changed after the run made it (the revision's scan or a scene's CLI step could have written it), so no git command runs in it; nothing was composed or kept from this run");
    expect(existsSync(s.marker), 'the planted fsmonitor ran').toBe(false);
  });

  it.skipIf(process.platform !== 'darwin')('reads HEAD and the files with git under the sandbox and fsmonitor and hooks off, so a command planted before the config was recorded never runs either', (ctx) => {
    ctx.skip(probeSandbox() === 'nested', NESTED_SANDBOX);
    const s = scratch();
    s.plant(); // planted before the run recorded the config (a process a build left running)
    const got = readDataRepo(s.repo, s.profile, configDigest(s.repo, s.root), s.root);
    expect(existsSync(s.marker), 'the planted fsmonitor ran').toBe(false);
    expect(got.files).toEqual(['README.md', 'aa/one.ts']);
    expect(got.repoAt.sha).toBe(execFileSync('git', ['-c', 'core.fsmonitor=false', 'rev-parse', 'HEAD'], { cwd: s.repo, encoding: 'utf8' }).trim());
    expect(got.repoAt.subject).toBe('2026-10-10T09:00:00Z');
  });
});
