// #212 (U14): `commet scan` records HEAD's import edges in the snapshot by file id, from a scripted fixture
// repo (golden), byte-identical across runs; a file over the read limit is listed unread, an excluded folder
// is never read, the ls-tree and cat-file parsers frame by NUL and byte counts (AGENTS.md Rule 7), and a
// failed read leaves every source unread instead of importing nothing (Rule 1).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { byCodepoint, canonicalJson } from '../src/core/canonical-json.js';
import { fileId } from '../src/core/hash.js';
import { scan } from '../src/scan/index.js';
import { gitRunner, type Git } from '../src/scan/git.js';
import { parseBatch, parseLsTreeLong, readImports } from '../src/scan/imports.js';
import { buildImportsRepo, IMPORT_FILES, type ImportsRepo } from './fixtures/build/imports.js';

const GOLDEN = join(import.meta.dirname, 'golden/imports.json');
const ODD = 'web/src/odd\u0001\n\tname.ts';
let repo: ImportsRepo;
beforeAll(async () => { repo = await buildImportsRepo(); });

const run = () => scan({ repoDir: repo.dir, windowMonths: 24, ingest: false, claudeProjectsDir: join(repo.dir, 'no-logs'), keyFor: () => new Uint8Array(32) });

describe('the import scan', () => {
  it('matches the golden record (update deliberately with UPDATE_GOLDEN=1 and a Golden-Update: reason)', async () => {
    const json = canonicalJson((await run()).snapshot.imports);
    if (process.env['UPDATE_GOLDEN'] === '1') writeFileSync(GOLDEN, json);
    expect(json).toBe(readFileSync(GOLDEN, 'utf8'));
  });

  it('links each language\'s imports to the files at HEAD, counts the rest external, and lists the file over the limit unread', async () => {
    const { snapshot } = await run();
    const rec = snapshot.imports!;
    const pathOf = new Map(snapshot.files.map((f) => [f.id, f.path]));
    const edges = rec.edges.map((e) => `${pathOf.get(e.from)} -> ${pathOf.get(e.to)}`).sort(byCodepoint);
    expect(edges).toEqual([
      'cmd/shop/main.go -> internal/cart/cart.go',
      'java/com/shop/App.java -> java/com/shop/util/Money.java',
      'py/app/views.py -> py/app/models.py',
      'src/lib.rs -> src/pricing.rs',
      'src/pricing.rs -> src/lib.rs',
      'web/src/main.ts -> web/src/lazy.tsx',
      'web/src/main.ts -> web/src/style.css',
      'web/src/main.ts -> web/src/view.ts',
      `${ODD} -> web/src/view.ts`,
      'web/src/view.ts -> web/src/model/index.ts',
    ].sort(byCodepoint));
    expect(rec.edges.find((e) => pathOf.get(e.from) === 'py/app/views.py')?.statements).toBe(2);
    const external = Object.fromEntries(rec.external.map((x) => [pathOf.get(x.fileId), x.count]));
    expect(external).toEqual({ 'cmd/shop/main.go': 1, 'java/com/shop/App.java': 1, 'py/app/models.py': 1, 'src/lib.rs': 1, 'web/src/main.ts': 1 });
    expect(rec.unread).toEqual([{ fileId: fileId('web/src/big.ts'), why: 'size' }]);
    // every source file of a listed language at HEAD is read or unread; the excluded node_modules is neither
    expect(rec.read).toBe(snapshot.files.filter((f) => /\.(ts|tsx|py|go|rs|java)$/.test(f.path)).length - 1);
    expect(snapshot.files.some((f) => f.path.includes('node_modules'))).toBe(false);
    // ids and counts only: no path, specifier or package name
    expect(canonicalJson(rec)).not.toMatch(/view|three|fmt|serde|java\.util|\.ts/);
  });

  it('is byte-identical across scans', async () => {
    expect((await run()).json).toBe((await run()).json);
  });

  it('leaves every source unread as a failed read, never importing nothing and never blamed on a limit, when the blobs can\'t be read (Qodo 9980b3da)', async () => {
    const real = gitRunner(repo.dir);
    const paths = ['web/src/main.ts', 'web/src/view.ts', 'README.md'];
    const failed = [fileId('web/src/main.ts'), fileId('web/src/view.ts')].sort(byCodepoint).map((id) => ({ fileId: id, why: 'failed' }));
    const broken: Git = Object.assign((args: string[]) => real(args), { bytes: () => Promise.reject(new Error('cat-file failed')) });
    expect(await readImports(broken, repo.head, paths)).toMatchObject({ read: 0, edges: [], external: [], unread: failed });
    const noBytes: Git = (args: string[]) => real(args);
    expect((await readImports(noBytes, repo.head, paths)).unread).toEqual(failed);
    const noTree: Git = Object.assign((args: string[]) => real(args), {
      bytes: (args: string[], input: string, max: number) => (args[0] === 'ls-tree' ? Promise.reject(new Error('ls-tree failed')) : real.bytes!(args, input, max)) });
    expect((await readImports(noTree, repo.head, paths)).unread).toEqual(failed);
  });

  it('charges the read budget in path order, go.mod files where they fall (Qodo d71a8c34)', async () => {
    const real = gitRunner(repo.dir);
    const main = Buffer.byteLength(IMPORT_FILES['cmd/shop/main.go']!);
    // cmd/shop/main.go sorts before go.mod: with room for it alone, it is read and go.mod waits, never the other way round
    const rec = await readImports(real, repo.head, ['cmd/shop/main.go', 'go.mod'], undefined, { maxFileBytes: 1 << 20, maxReadBytes: main });
    expect(rec).toMatchObject({ read: 1, unread: [] });
    const tight = await readImports(real, repo.head, ['cmd/shop/main.go', 'go.mod'], undefined, { maxFileBytes: 1 << 20, maxReadBytes: main - 1 });
    expect(tight.unread).toEqual([{ fileId: fileId('cmd/shop/main.go'), why: 'budget' }]);
  });

  it('hands the scan\'s abort signal to its git reads, and an aborted read leaves the sources unread (Qodo 1e510816)', async () => {
    const real = gitRunner(repo.dir);
    const seen: (AbortSignal | undefined)[] = [];
    const watched: Git = Object.assign((args: string[]) => real(args), {
      bytes: (args: string[], input: string, max: number, signal?: AbortSignal) => { seen.push(signal); return real.bytes!(args, input, max, signal); } });
    const stop = new AbortController();
    stop.abort();
    const rec = await readImports(watched, repo.head, ['web/src/main.ts'], stop.signal);
    expect(seen).toEqual([stop.signal]);
    expect(rec.unread).toEqual([{ fileId: fileId('web/src/main.ts'), why: 'failed' }]);
  });
});

describe('the ls-tree and cat-file parsers', () => {
  const oid = 'a'.repeat(40);
  it('frames ls-tree entries by NUL and keeps a path with U+0001, a newline and a tab whole', () => {
    const out = [`100644 blob ${oid}      12\t${ODD}`, `160000 commit ${'b'.repeat(40)}       -\tsub`, `100644 blob ${oid} 3\tx y`, ''].join('\0');
    expect([...parseLsTreeLong(out)!]).toEqual([[ODD, { oid, size: 12 }], ['x y', { oid, size: 3 }]]);
    expect(parseLsTreeLong(`100644 blob ${oid} 3\tcut`)).toBeNull(); // no closing NUL: cut off
    expect(parseLsTreeLong(`100644 blob ${oid}\tno-size\0`)).toBeNull();
    expect(parseLsTreeLong('')).toEqual(new Map());
  });
  it('reads cat-file blobs by their byte counts, a NUL or newline inside them included', () => {
    const body = Buffer.from('é\0\n\u0001x', 'utf8');
    const buf = Buffer.concat([Buffer.from(`${oid} blob ${body.length}\n`), body, Buffer.from(`\n${'c'.repeat(40)} missing\n`)]);
    const got = parseBatch(buf)!;
    expect([...got.keys()]).toEqual([oid]);
    expect(got.get(oid)!.equals(body)).toBe(true);
    expect(parseBatch(Buffer.concat([Buffer.from(`${oid} blob 9\n`), body]))).toBeNull(); // cut off
  });
});
