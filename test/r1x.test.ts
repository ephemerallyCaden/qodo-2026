// The r1x diff renderer (#208, agent bridge §9): the baseline's chosen rule, ported. Goldens fix the bytes of
// the three shapes it can take (whole, per-commit fair share, per file); the cases pin the rules each one
// follows. Update the golden deliberately with UPDATE_GOLDEN=1 and a Golden-Update: reason.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { canonicalJson } from '../src/core/canonical-json.js';
import { fairCap, R1X_BUDGET, renderR1x, type R1xCommit, type R1xFile, type R1xInput } from '../src/core/r1x.js';

const GOLDEN = join(import.meta.dirname, 'golden/r1x.json');

/** A file whose diff is one hunk of `n` added lines, each `width` chars. */
function added(path: string, n: number, width = 30, extra: Partial<R1xFile> = {}): R1xFile {
  const body = [`@@ -0,0 +1,${n} @@`, ...Array.from({ length: n }, (_, i) => `+${`${path}:${i} `.padEnd(width - 1, 'x')}`)];
  return { path, oldPath: null, status: 'new', added: n, removed: 0, body, ...extra };
}
const commit = (files: R1xFile[], merge = false): R1xCommit => ({ merge, files });
const input = (commits: R1xCommit[], leftOut = 0, older = 0): R1xInput => ({ commits, leftOut, older });

const SMALL = input([
  commit([added('src/a.ts', 3), { path: 'src/b.ts', oldPath: 'src/old-b.ts', status: 'renamed', added: 1, removed: 1, body: ['@@ -1 +1 @@', '-old', '+new'] }]),
  commit([{ path: 'docs/x.md', oldPath: null, status: 'deleted', added: 0, removed: 2, body: ['@@ -1,2 +0,0 @@', '-a', '-b'] }], true),
], 2, 0);
const BIG = input([
  commit([added('src/big.ts', 900), added('src/tiny.ts', 2)]),
  commit([added('src/big.ts', 400, 30, { status: 'modified' }), { ...added('src/unread.ts', 5), body: null }]),
], 1, 3);
const MANY = input(Array.from({ length: 40 }, (_, c) => commit(Array.from({ length: 6 }, (_, f) => added(`packages/pkg${c % 5}/src/module-${f}-${'n'.repeat(c % 3)}.ts`, 1 + ((c * 7 + f * 3) % 40))))));

describe('renderR1x', () => {
  it('matches the golden text of each shape: whole, fair-share cut, per file', () => {
    const json = canonicalJson({ small: renderR1x(SMALL), big: renderR1x(BIG), many: renderR1x(MANY) });
    if (process.env['UPDATE_GOLDEN'] === '1') writeFileSync(GOLDEN, json);
    expect(json).toBe(readFileSync(GOLDEN, 'utf8'));
  });

  it('is empty for a window with no commits', () => {
    expect(renderR1x(input([]))).toEqual({ text: '', truncated: false, cap: null });
    expect(renderR1x(input([], 4, 2)).text).toBe('');
  });

  it('shows small input whole, per commit oldest first, with file lists, renames, merges and the counted left-outs', () => {
    const r = renderR1x(SMALL);
    expect(r).toMatchObject({ truncated: false, cap: null });
    const t = r.text;
    expect(t.indexOf('### Commit 1 of 2')).toBeLessThan(t.indexOf('### Commit 2 of 2 (a merge: its diff against its first parent)'));
    expect(t).toContain('- src/a.ts (new, +3 -0)');
    expect(t).toContain('=== src/b.ts (renamed from src/old-b.ts)');
    expect(t).toContain('- docs/x.md (deleted, +0 -2)');
    expect(t).toContain('[2 more changed files left out: lockfiles, binaries, generated, secret or unreadable files]');
    expect(t).not.toContain('older commit');
    expect(t).not.toContain('cut]');
  });

  it('cuts every diff to one fair-share cap at line boundaries, with a marker, inside the budget', () => {
    const r = renderR1x(BIG);
    expect(r.truncated).toBe(true);
    expect(r.cap).toBeGreaterThan(0);
    // The small file stays whole; the big ones are cut with a count of the lines left.
    expect(r.text).toContain('+src/tiny.ts:1 ');
    expect(r.text).toMatch(/\[\.\.\. \d+ more lines of this file's diff cut\]/);
    expect(r.text).toContain("=== src/unread.ts\n[this file's diff was not read: the commit's diff is too large]");
    expect(r.text).toContain('[3 older commits not shown]');
    expect(r.text).toContain('[1 more changed file left out');
    // Every shown diff line is a whole line of the input.
    const lines = new Set(BIG.commits.flatMap((c) => c.files.flatMap((f) => f.body ?? [])));
    for (const l of r.text.split('\n').filter((x) => x.startsWith('+') && !x.startsWith('+++'))) expect(lines.has(l), l).toBe(true);
    const diffChars = r.text.split('\n').filter((l) => lines.has(l)).reduce((n, l) => n + l.length + 1, 0);
    expect(diffChars).toBeLessThanOrEqual(R1X_BUDGET);
  });

  it('switches to one list per file when the per-commit lists pass 40% of the budget, keeping the highest churn', () => {
    const r = renderR1x(MANY);
    expect(r.truncated).toBe(true);
    expect(r.text.startsWith('### All 40 commits, shown per file (hunks in commit order)\nFiles changed:\n')).toBe(true);
    expect(r.text).not.toContain('### Commit ');
    expect(r.text).toMatch(/- packages\/pkg\d\/src\/module-\d-n*\.ts \(new, \+\d+ -0, in \d+ commits?\)/);
    // 240 changes over 90 paths: the lists alone are too long, so the smallest files go.
    const more = /\[\.\.\. (\d+) more files with smaller changes not shown\]/.exec(r.text);
    expect(Number(more?.[1])).toBeGreaterThan(0);
    expect(r.text.length).toBeLessThanOrEqual(R1X_BUDGET);
  });

  it('is deterministic and never reads the file order of its input as importance', () => {
    expect(renderR1x(MANY)).toEqual(renderR1x(MANY));
    const shuffled = input(MANY.commits.map((c) => commit([...c.files].reverse())));
    // Per file, the listing is by path: the commits' own file order doesn't change it.
    expect(renderR1x(shuffled).text).toBe(renderR1x(MANY).text);
  });
});

describe('the whole text stays within the budget', () => {
  it('even with hundreds of cut or unread diffs, whose markers come out of the budget (the bridge refuses past 24,000)', () => {
    const wide = input([commit(Array.from({ length: 150 }, (_, f) => (f % 9 === 0 ? { ...added(`m/f${f}.ts`, 50), body: null } : added(`m/f${f}.ts`, 50))))], 7, 9);
    const perFile = input(Array.from({ length: 30 }, (_, c) => commit(Array.from({ length: 12 }, (_, f) => added(`pkg/${c}/module-${f}.ts`, 80)))));
    for (const [name, i] of [['per commit', wide], ['per file', perFile], ['big', BIG], ['many', MANY]] as const) {
      const r = renderR1x(i);
      expect(r.truncated, name).toBe(true);
      if (name === 'per commit') expect(r.text.startsWith('### Commit 1 of 1')).toBe(true);
      if (name === 'per file') expect(r.text.startsWith('### All 30 commits')).toBe(true);
      const footer = r.text.split('\n').filter((l) => /^\[\d+ (more changed files?|older commits?)/.test(l)).reduce((n, l) => n + l.length + 1, 0);
      expect(r.text.length - footer, name).toBeLessThanOrEqual(R1X_BUDGET);
    }
  });
});

describe('PR #286 round 1 (Qodo)', () => {
  const footerLen = (t: string) => t.split('\n').filter((l) => /^\[\d+ (more changed files?|older commits?)/.test(l)).reduce((n, l) => n + l.length + 1, 0);

  it('says a partial diff is partial, inside the budget (c5f717db)', () => {
    const r = renderR1x(input([commit([{ ...added('src/huge.ts', 400), partial: true }, added('src/small.ts', 2)])]));
    expect(r.text).toContain("=== src/huge.ts\n");
    expect(r.text).toContain("[... the rest of this file's diff was not read: the commit's diff is too large]");
    expect(r.text.split('\n').filter((l) => l.startsWith("[... the rest of")).length).toBe(1); // only the partial one
    expect(r.text.length - footerLen(r.text)).toBeLessThanOrEqual(R1X_BUDGET);
  });

  it("charges each commit's real header, a merge's and an empty one's included, so the budget holds (1b270cfd)", () => {
    const merges = input(Array.from({ length: 60 }, (_, c) => commit(c % 3 === 0 ? [] : [added(`p/m${c}.ts`, 60)], true)));
    const r = renderR1x(merges);
    expect(r.text.startsWith('### Commit 1 of 60 (a merge: its diff against its first parent)')).toBe(true);
    expect(r.text).toContain('- (none after filtering)');
    expect(r.text.length - footerLen(r.text)).toBeLessThanOrEqual(R1X_BUDGET);
  });

  it('lists a file added and then deleted in the window as deleted (5500d99c)', () => {
    // high churn, so the per-file listing keeps it
    const gone = { path: 'gone/temp.ts', oldPath: null, status: 'deleted' as const, added: 0, removed: 400, body: ['@@ -1,400 +0,0 @@', ...Array.from({ length: 400 }, (_, i) => `-${i}`)] };
    const commits = [commit([added('gone/temp.ts', 400)]), commit([gone]), ...MANY.commits];
    const r = renderR1x(input(commits));
    expect(r.text.startsWith('### All 42 commits, shown per file')).toBe(true);
    expect(r.text).toMatch(/- gone\/temp\.ts \(deleted, \+400 -400, in 2 commits\)/);
  });
});

describe('PR #286 round 2 (Qodo)', () => {
  const footerLen = (t: string) => t.split('\n').filter((l) => /^\[\d+ (more changed files?|older commits?)/.test(l)).reduce((n, l) => n + l.length + 1, 0);

  it('charges the per-file listing\'s "N more files" line, so the budget holds (cb31b072)', () => {
    // Long paths, so the list keeps few files and leaves out the rest; every kept diff cut, by a 6-digit count.
    const body = ['@@ -0,0 +1,150000 @@', ...Array.from({ length: 150_000 }, () => '+')];
    const big = Array.from({ length: 16 }, (_, i): R1xFile => ({ path: `${String(i).padStart(2, '0')}/${'p'.repeat(200)}.ts`, oldPath: null, status: 'new', added: 150_000, removed: 0, body }));
    const r = renderR1x(input([commit([...big, ...Array.from({ length: 9_999 }, (_, i) => added(`zz/s${i}.ts`, 1, 1))])]));
    expect(r.text.startsWith('### All 1 commits, shown per file')).toBe(true);
    expect(r.text).toMatch(/^- \[\.\.\. \d+ more files with smaller changes not shown\]$/m);
    expect(r.text.length - footerLen(r.text)).toBeLessThanOrEqual(R1X_BUDGET);
  });
});

describe('fairCap', () => {
  it('is the largest cap whose cut bodies fit the room together', () => {
    const bodies = [['a'.repeat(9)], ['b'.repeat(99)], null];
    expect(fairCap(bodies, 1000)).toBe(100); // everything fits: the longest body's length
    expect(fairCap(bodies, 50)).toBe(40); // 10 + 40
    expect(fairCap(bodies, 0)).toBe(0);
  });
});
