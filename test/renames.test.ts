// Path history (#33, shared with #18's layout): renames and births from #16's lineage log, and the
// planet predicates both use.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pathHistory, RENAME_LIMIT } from '../src/core/renames.js';
import { isSurfacePath, isTestData, type LineageCommit } from '../src/core/structure.js';

describe('pathHistory', () => {
  const commit = (changes: LineageCommit['changes']): LineageCommit => ({ sha: 'a'.repeat(40), dateMs: 0, changes });

  it('lists renames and births by seq, offset by the first seq', () => {
    const h = pathHistory([
      commit([{ status: 'A', path: 'a.ts' }, { status: 'A', path: 'node_modules/x.js' }]),
      commit([{ status: 'R', from: 'a.ts', path: 'b.ts' }, { status: 'M', path: 'c.ts' }, { status: 'D', path: 'd.ts' }]),
      commit([{ status: 'C', from: 'b.ts', path: 'c2.ts' }, { status: 'R', from: 'vendor/v.js', path: 'v.js' }]),
    ], 10, (p) => p.startsWith('node_modules/') || p.startsWith('vendor/'));
    expect(h).toEqual({ from: 10, to: 12, renames: [{ seq: 11, from: 'a.ts', to: 'b.ts' }],
      births: [{ seq: 10, path: 'a.ts', unsure: false }, { seq: 12, path: 'c2.ts', unsure: true }, { seq: 12, path: 'v.js', unsure: true }] });
  });

  it('marks births unsure where git skips inexact rename detection', () => {
    const big = (adds: number, dels: number) => commit([
      ...Array.from({ length: adds }, (_, i) => ({ status: 'A' as const, path: `n${i}.ts` })),
      ...Array.from({ length: dels }, (_, i) => ({ status: 'D' as const, path: `o${i}.ts` })),
    ]);
    expect(pathHistory([big(RENAME_LIMIT + 1, RENAME_LIMIT)]).births[0]).toEqual({ seq: 0, path: 'n0.ts', unsure: true });
    expect(pathHistory([big(RENAME_LIMIT, RENAME_LIMIT)]).births[0]).toEqual({ seq: 0, path: 'n0.ts', unsure: false });
  });

  // #385 (Qodo 638de18a): the layout's property tests compare its moves against pathHistory itself, so these pin it directly
  it('lists each step of a rename chain a → b → c, in order, and one birth at its start', () => {
    const h = pathHistory([
      commit([{ status: 'A', path: 'src/a.ts' }]),
      commit([{ status: 'R', from: 'src/a.ts', path: 'src/b.ts' }]),
      commit([{ status: 'M', path: 'src/b.ts' }]),
      commit([{ status: 'R', from: 'src/b.ts', path: 'lib/c.ts' }]),
    ]);
    expect(h).toEqual({ from: 0, to: 3, renames: [{ seq: 1, from: 'src/a.ts', to: 'src/b.ts' }, { seq: 3, from: 'src/b.ts', to: 'lib/c.ts' }],
      births: [{ seq: 0, path: 'src/a.ts', unsure: false }] });
  });

  it('keeps a chain that comes back to its first path, and one through an excluded path, apart', () => {
    const vendored = (p: string) => p.startsWith('vendor/');
    const h = pathHistory([
      commit([{ status: 'A', path: 'a.ts' }, { status: 'A', path: 'x.ts' }]),
      commit([{ status: 'R', from: 'a.ts', path: 'b.ts' }, { status: 'R', from: 'x.ts', path: 'vendor/x.ts' }]),
      commit([{ status: 'R', from: 'b.ts', path: 'a.ts' }, { status: 'R', from: 'vendor/x.ts', path: 'y.ts' }]),
    ], 0, vendored);
    // a → b → a is two renames, never a birth; x leaves for an excluded path (no rename into it) and comes back unsure
    expect(h.renames).toEqual([{ seq: 1, from: 'a.ts', to: 'b.ts' }, { seq: 2, from: 'b.ts', to: 'a.ts' }]);
    expect(h.births).toEqual([{ seq: 0, path: 'a.ts', unsure: false }, { seq: 0, path: 'x.ts', unsure: false }, { seq: 2, path: 'y.ts', unsure: true }]);
  });

  it('a file deleted and later created again at the same path is born twice, with no rename between', () => {
    const h = pathHistory([
      commit([{ status: 'A', path: 'src/a.ts' }]),
      commit([{ status: 'M', path: 'src/a.ts' }]),
      commit([{ status: 'D', path: 'src/a.ts' }]),
      commit([{ status: 'A', path: 'src/a.ts' }]),
    ], 5);
    expect(h).toEqual({ from: 5, to: 8, renames: [], births: [{ seq: 5, path: 'src/a.ts', unsure: false }, { seq: 8, path: 'src/a.ts', unsure: false }] });
  });

  it('a path renamed away and then created again is born again, and the renamed file goes on as before', () => {
    const h = pathHistory([
      commit([{ status: 'A', path: 'a.ts' }]),
      commit([{ status: 'R', from: 'a.ts', path: 'b.ts' }]),
      commit([{ status: 'A', path: 'a.ts' }]),
      commit([{ status: 'R', from: 'b.ts', path: 'c.ts' }, { status: 'D', path: 'a.ts' }]),
      commit([{ status: 'A', path: 'a.ts' }]),
    ]);
    expect(h.renames).toEqual([{ seq: 1, from: 'a.ts', to: 'b.ts' }, { seq: 3, from: 'b.ts', to: 'c.ts' }]);
    expect(h.births).toEqual([0, 2, 4].map((seq) => ({ seq, path: 'a.ts', unsure: false })));
  });

  it('defines the rename limit once: git.ts pins the one in core/renames.ts (#54)', () => {
    const git = readFileSync(join(import.meta.dirname, '../src/scan/git.ts'), 'utf8');
    expect(git).toMatch(/import \{[^}]*\bRENAME_LIMIT\b[^}]*\} from '\.\.\/core\/renames\.js'/);
    expect(git).toContain('`diff.renameLimit=${RENAME_LIMIT}`');
    expect(git).not.toMatch(/renameLimit=\d/);
  });
});

describe('planet predicates', () => {
  it('a surface file is in a top-level folder and is neither a test nor test data', () => {
    const cases: [string, boolean, boolean][] = [
      // path, isTestData, isSurfacePath
      ['src/a.ts', false, true],
      ['docs/guide.md', false, true],
      ['README.md', false, false],
      ['src/a.test.ts', false, false],
      ['test/helpers.ts', false, false],
      ['test/fixtures/data.json', true, false],
      ['tests/golden/out.txt', true, false],
      ['src/__snapshots__/a.snap', true, false],
      ['__fixtures__/x.json', true, false],
      ['src/fixtures/x.json', false, true],
    ];
    for (const [path, data, surface] of cases) expect([path, isTestData(path), isSurfacePath(path)]).toEqual([path, data, surface]);
  });
});
