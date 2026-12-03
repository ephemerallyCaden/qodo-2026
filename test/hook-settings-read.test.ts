// #358 (Qodo 0b7f50f0): the settings read is one read of the file that was checked. readSettings used to lstat
// .claude/settings.local.json, await two git calls, then reopen it by path, so a symlink swapped in meanwhile
// was followed and the private JSON it points at copied into the repository's settings file on install. The
// swap here happens inside that window: during the `git ls-files` call of the plan made under the lock.
import { lstatSync, readdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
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
    const r = await hook(['install', '--yes', '--claude-only'], dir, { paths: fakeCli() });
    expect(lsFiles).toBeGreaterThanOrEqual(2);
    // Nothing was written (the file isn't the one the plan read, d868dbbe): the link is still there as it was,
    // and no file Commet wrote in .claude holds the private text.
    expect(r.code).toBe(5);
    expect(lstatSync(join(dir, SETTINGS)).isSymbolicLink()).toBe(true);
    for (const f of readdirSync(join(dir, '.claude'))) {
      if (!lstatSync(join(dir, '.claude', f)).isSymbolicLink()) expect(readFileSync(join(dir, '.claude', f), 'utf8'), f).not.toContain('PRIVATE-CANARY-358');
    }
    expect(readFileSync(elsewhere, 'utf8')).toBe(PRIVATE);
  });

  // Qodo d868dbbe: the plan made under the lock reads the file, then awaits git; an edit landing then is
  // never overwritten (install) nor rewritten or deleted (remove) from the bytes read before it.
  const EDITED = '{\n  "model": "a",\n  "env": { "EDIT": "kept-434" }\n}\n';
  /** Edits the settings during the plan made under the lock (its git ls-files call). */
  const editDuringPlan = async (dir: string) => {
    const real = await vi.importActual<typeof import('../src/scan/git.js')>('../src/scan/git.js');
    let lsFiles = 0;
    tryGit.mockImplementation(async (git, args, ...rest) => {
      if (args[0] === 'ls-files' && ++lsFiles === 2) writeFileSync(join(dir, SETTINGS), EDITED);
      return real.tryGit(git, args, ...rest);
    });
    return () => lsFiles;
  };

  it('install never overwrites an edit made while it planned under the lock (d868dbbe)', async () => {
    const dir = hookRepo();
    mkdirp(join(dir, '.claude'));
    writeFileSync(join(dir, SETTINGS), '{\n  "model": "a"\n}\n');
    const seen = await editDuringPlan(dir);
    const r = await hook(['install', '--yes', '--claude-only'], dir, { paths: fakeCli() });
    expect(seen()).toBeGreaterThanOrEqual(2);
    expect(readFileSync(join(dir, SETTINGS), 'utf8')).toBe(EDITED);
    expect(r.code).toBe(5);
  });

  it('remove never rewrites or deletes from bytes read before such an edit (d868dbbe)', async () => {
    const dir = hookRepo();
    mkdirp(join(dir, '.claude'));
    writeFileSync(join(dir, SETTINGS), '{\n  "model": "a"\n}\n');
    const paths = fakeCli();
    const real = await vi.importActual<typeof import('../src/scan/git.js')>('../src/scan/git.js');
    tryGit.mockImplementation(real.tryGit);
    expect((await hook(['install', '--yes', '--claude-only'], dir, { paths })).code).toBe(0);
    const installed = readFileSync(join(dir, SETTINGS), 'utf8');
    const edited = installed.replace('"model": "a"', '"model": "a",\n  "env": { "EDIT": "kept-434" }');
    let lsFiles = 0;
    tryGit.mockImplementation(async (git, args, ...rest) => {
      if (args[0] === 'ls-files' && ++lsFiles === 2) writeFileSync(join(dir, SETTINGS), edited);
      return real.tryGit(git, args, ...rest);
    });
    const r = await hook(['remove', '--claude-only'], dir, { paths });
    expect(lsFiles).toBeGreaterThanOrEqual(2);
    expect(readFileSync(join(dir, SETTINGS), 'utf8')).toBe(edited);
    expect(r.code).not.toBe(0);
  });
});
