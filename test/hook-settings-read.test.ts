// #358 (Qodo 0b7f50f0): the settings read is one read of the file that was checked. readSettings used to lstat
// .claude/settings.local.json, await two git calls, then reopen it by path, so a symlink swapped in meanwhile
// was followed and the private JSON it points at copied into the repository's settings file on install. The
// swap here happens inside that window: during the `git ls-files` call of the plan made under the lock.
import { readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import * as gitMod from '../src/scan/git.js';
import { fakeCli, hook, hookRepo, mkdirp, tempDir } from './fixtures/hooks.js';

vi.mock('../src/scan/git.js', async (orig) => {
  const real = await orig<typeof import('../src/scan/git.js')>();
  return { ...real, tryGit: vi.fn(real.tryGit) };
});
const tryGit = vi.mocked(gitMod.tryGit);

const SETTINGS = '.claude/settings.local.json';
const PRIVATE = '{\n  "token": "PRIVATE-CANARY-358"\n}\n';

describe('#358 the settings file is read once, through the handle that was checked', () => {
  it('a symlink swapped in after the check is never followed: its target is never copied into the repo', async () => {
    const dir = hookRepo();
    mkdirp(join(dir, '.claude'));
    writeFileSync(join(dir, SETTINGS), '{\n  "model": "a"\n}\n');
    const elsewhere = join(tempDir('commet-hooks-private-'), 'private.json');
    writeFileSync(elsewhere, PRIVATE);
    const real = await vi.importActual<typeof import('../src/scan/git.js')>('../src/scan/git.js');
    let lsFiles = 0;
    tryGit.mockImplementation(async (git, args, ...rest) => {
      // The second plan (made again under the lock) is where the swap lands: after its check of the file.
      if (args[0] === 'ls-files' && ++lsFiles === 2) {
        renameSync(join(dir, SETTINGS), join(dir, '.claude/was.json'));
        symlinkSync(elsewhere, join(dir, SETTINGS));
      }
      return real.tryGit(git, args, ...rest);
    });
    await hook(['install', '--yes', '--claude-only'], dir, { paths: fakeCli() });
    expect(lsFiles).toBeGreaterThanOrEqual(2);
    const repoSettings = readFileSync(join(dir, SETTINGS), 'utf8');
    expect(repoSettings).not.toContain('PRIVATE-CANARY-358');
    expect(readFileSync(elsewhere, 'utf8')).toBe(PRIVATE);
  });
});
