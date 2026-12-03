// #434 round (AGENTS.md Rule 10): races between a hook-folder check and the write it guards, injected at the
// exact fs call. A folder swapped for a link between the check and a delete (Qodo 54c42fc4), and a failed
// chain move whose claimed name another writer took over (Qodo c6a3c0ae).
import { renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { applyInstall, applyRemove, hookScript, planInstall, planRemove } from '../src/hooks/git-hooks.js';
import { hookRepo, tempDir, tree } from './fixtures/hooks.js';

vi.mock('node:fs', async (orig) => {
  const real = await orig<typeof import('node:fs')>();
  return { ...real, renameSync: vi.fn(real.renameSync), rmSync: vi.fn(real.rmSync) };
});
const real = await vi.importActual<typeof import('node:fs')>('node:fs');
const renames = vi.mocked(renameSync);
const removes = vi.mocked(rmSync);

describe('#434 hook writes stay bound to what was checked', () => {
  it('remove acts in the folder it checked, even when a link is swapped in between the check and a delete (54c42fc4)', () => {
    const dir = hookRepo();
    const hooks = join(dir, '.git/hooks');
    applyInstall(hooks, planInstall(hooks, process.execPath, '/x/cli.js'));
    const steps = planRemove(hooks);
    const elsewhere = tempDir('commet-hooks-race-');
    for (const h of ['post-commit', 'post-merge'] as const) real.writeFileSync(join(elsewhere, h), hookScript(h, '/n', '/c'), { mode: 0o755 });
    const before = tree(elsewhere);
    let swapped = false;
    removes.mockImplementation((p, o) => {
      // after every check, just before the first delete: the folder moves away and a link takes its place
      if (!swapped && basename(String(p)) === 'post-commit') {
        swapped = true;
        real.renameSync(hooks, join(dir, '.git/hooks-moved'));
        real.symlinkSync(elsewhere, hooks);
      }
      return real.rmSync(p, o);
    });
    try {
      applyRemove(hooks, steps);
    } catch {
      // stopping is fine; acting in the linked folder is not
    } finally {
      removes.mockImplementation(real.rmSync);
    }
    expect(swapped).toBe(true);
    expect(tree(elsewhere)).toEqual(before);
    expect(real.existsSync(join(dir, '.git/hooks-moved/post-commit'))).toBe(false); // the planned folder's own hook went
  });

  it('a failed chain move never removes a chained copy another writer put where the claim was (c6a3c0ae)', () => {
    const dir = hookRepo();
    const hooks = join(dir, '.git/hooks');
    real.writeFileSync(join(hooks, 'post-commit'), '#!/bin/sh\necho mine\n', { mode: 0o755 });
    const steps = planInstall(hooks, process.execPath, '/x/cli.js');
    expect(steps[0]!.action).toBe('chain-and-write');
    let raced = false;
    renames.mockImplementation((from, to) => {
      // just before the hook moves onto the claim: another writer renames its own chained copy over the
      // claim and moves the hook away, so the move fails
      if (!raced && basename(String(from)) === 'post-commit' && basename(String(to)) === 'post-commit.commet-chained') {
        raced = true;
        real.writeFileSync(join(hooks, '.theirs'), '#!/bin/sh\necho theirs\n', { mode: 0o755 });
        real.renameSync(join(hooks, '.theirs'), join(hooks, 'post-commit.commet-chained'));
        real.renameSync(join(hooks, 'post-commit'), join(dir, 'mine-moved'));
      }
      return real.renameSync(from, to);
    });
    try {
      expect(() => applyInstall(hooks, steps)).toThrow();
    } finally {
      renames.mockImplementation(real.renameSync);
    }
    expect(raced).toBe(true);
    expect(real.readFileSync(join(hooks, 'post-commit.commet-chained'), 'utf8')).toBe('#!/bin/sh\necho theirs\n');
  });
});
