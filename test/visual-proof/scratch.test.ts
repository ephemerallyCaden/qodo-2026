// visual-proof's scratch dir (Qodo aa13036f, PR #423): makeScratch made the dir, then set its mode in a second
// step, and a run that failed between the two left the dir behind; and it made the dir with recursive mkdir, so
// a dir already there (never this run's) was taken over. Now it refuses a dir that is already there, and removes
// the one it made when the mode can't be set; the run calls it inside the try whose catch settles the scratch dir.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempDir } from '../fixtures/tmp.js';

const fail = vi.hoisted(() => ({ chmod: false }));
vi.mock('node:fs', async (real) => {
  const fs = await real<typeof import('node:fs')>();
  return { ...fs, chmodSync: (...a: Parameters<typeof fs.chmodSync>) => { if (fail.chmod) throw Object.assign(new Error('EPERM: chmod'), { code: 'EPERM' }); return fs.chmodSync(...a); } };
});
const { makeScratch } = await import('../../.claude/skills/visual-proof/scripts/prepare.js');

describe('makeScratch', () => {
  it("removes the dir it made when its mode can't be set, and throws", () => {
    const dir = join(tempDir('commet-vp-scratch-'), 'visual-proof-x');
    fail.chmod = true;
    try {
      expect(() => makeScratch(dir)).toThrow('EPERM');
    } finally {
      fail.chmod = false;
    }
    expect(existsSync(dir)).toBe(false);
  });
  it("refuses a dir that is already there, and leaves it and what's in it as they were", () => {
    const dir = join(tempDir('commet-vp-scratch-'), 'visual-proof-x');
    mkdirSync(dir, { mode: 0o755 });
    writeFileSync(join(dir, 'someone-else.txt'), 'x');
    expect(() => makeScratch(dir)).toThrow(/EEXIST/);
    expect(readdirSync(dir)).toEqual(['someone-else.txt']);
  });
});
