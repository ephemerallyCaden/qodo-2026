// #96: `commet chart <file>` (and `commet beacon <file>`, which shares `snapshotFile`) must chart the
// tracked path the user named. An absolute argument is mapped through realpath (src/cli/chart.ts
// `repoPath`), but the snapshot keys a tracked symlink by its own path, so an absolute path to a
// tracked link charts its target, or is refused when the target is outside the repo or missing.
// Rule 1: charting clears fog only for the file that was reviewed. Every case runs on a real repo.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { fileIdOf } from '../src/core/fog/index.js';
import { cli } from './fixtures/cli.js';
import { miniRepo } from './fixtures/mini.js';
import { realTempDir, tempDir } from './fixtures/tmp.js';

const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude') };

describe('commet chart and commet beacon name a tracked symlink by its own path (#96)', () => {
  let dir: string;
  /** The same checkout reached through a symlinked folder (as macOS `/var` → `/private/var`). */
  let alias: string;
  const chartJson = () => join(dir, '.git', 'commet', 'chart.json');
  const beaconsJson = () => join(dir, '.git', 'commet', 'beacons.json');
  /** The file ids `chart.json` holds charts for, in order. */
  const charted = (): string[] => existsSync(chartJson())
    ? (JSON.parse(readFileSync(chartJson(), 'utf8')) as { charts: { fileId: string }[] }).charts.map((c) => c.fileId) : [];
  const run = (...args: string[]) => cli(args, dir, env);

  beforeAll(async () => {
    const outside = realTempDir('commet-link-outside-');
    writeFileSync(join(outside, 'target.ts'), 'export const outside = 1;\n');
    const repo = miniRepo([{ id: 'c1', at: '2026-10-01T09:00:00Z', path: 'src/a.ts', lines: ['export const a = 1;'] }], (d) => {
      mkdirSync(join(d, 'src'));
      mkdirSync(join(d, 'docs'));
      writeFileSync(join(d, 'src', 'b.ts'), 'export const b = 2;\n');
      symlinkSync('../src/a.ts', join(d, 'docs', 'link.ts')); // a tracked link to another tracked file
      symlinkSync(join(outside, 'target.ts'), join(d, 'docs', 'out.ts')); // a tracked link pointing outside the repo
      symlinkSync('nowhere.ts', join(d, 'docs', 'dead.ts')); // a tracked link to nothing
      symlinkSync('src', join(d, 'lib')); // a tracked link to a folder
    });
    dir = repo.dir;
    alias = join(tempDir('commet-link-alias-'), 'checkout');
    symlinkSync(dir, alias);
    expect((await cli(['scan', '--no-ingest', '--no-root'], dir, env)).code).toBe(0);
    // The snapshot has every link as a file of its own, under its own path.
    const snap = JSON.parse(readFileSync(join(dir, '.git', 'commet', 'snapshot.json'), 'utf8')) as { files: { id: string; path: string }[] };
    expect(snap.files.map((f) => f.path).sort()).toEqual(['docs/dead.ts', 'docs/link.ts', 'docs/out.ts', 'lib', 'src/a.ts', 'src/b.ts']);
  });

  beforeEach(() => {
    rmSync(chartJson(), { force: true });
    rmSync(beaconsJson(), { force: true });
  });

  it('a relative path to a tracked link charts the link itself (today\'s behaviour, kept)', async () => {
    for (const link of ['docs/link.ts', 'docs/out.ts', 'docs/dead.ts']) {
      rmSync(chartJson(), { force: true });
      const r = await run('chart', link);
      expect([link, r.code, r.err]).toEqual([link, 0, '']);
      expect(r.out).toMatch(new RegExp(`^Charted ${link.replace('.', '\\.')} at`));
      expect(charted()).toEqual([fileIdOf(link)]);
    }
  });

  it('an absolute path to a tracked link to another tracked file charts the link, never its target', async () => {
    const r = await run('chart', join(dir, 'docs', 'link.ts'));
    expect([r.code, r.err]).toEqual([0, '']);
    expect(r.out).toMatch(/^Charted docs\/link\.ts at/);
    expect(charted()).toEqual([fileIdOf('docs/link.ts')]);
  });

  it('an absolute path to a tracked link pointing outside the repo charts the link, as the relative path does', async () => {
    const r = await run('chart', join(dir, 'docs', 'out.ts'));
    expect([r.code, r.err]).toEqual([0, '']);
    expect(r.out).toMatch(/^Charted docs\/out\.ts at/);
    expect(charted()).toEqual([fileIdOf('docs/out.ts')]);
  });

  it('an absolute path to a tracked dangling link charts the link, as the relative path does', async () => {
    const r = await run('chart', join(dir, 'docs', 'dead.ts'));
    expect([r.code, r.err]).toEqual([0, '']);
    expect(r.out).toMatch(/^Charted docs\/dead\.ts at/);
    expect(charted()).toEqual([fileIdOf('docs/dead.ts')]);
  });

  it('the checkout reached through a symlinked folder still resolves (AC3), and a link in it is still the link', async () => {
    const plain = await run('chart', join(alias, 'src', 'b.ts'));
    expect([plain.code, plain.err]).toEqual([0, '']);
    expect(plain.out).toMatch(/^Charted src\/b\.ts at/);
    rmSync(chartJson(), { force: true });
    const link = await run('chart', join(alias, 'docs', 'link.ts'));
    expect([link.code, link.err]).toEqual([0, '']);
    expect(link.out).toMatch(/^Charted docs\/link\.ts at/);
    expect(charted()).toEqual([fileIdOf('docs/link.ts')]);
  });

  it('`commet beacon` with an absolute path to a tracked link leaves the note on the link, never its target', async () => {
    const r = await run('beacon', join(dir, 'docs', 'link.ts'), 'read the link');
    expect([r.code, r.err]).toEqual([0, '']);
    const beacons = (JSON.parse(readFileSync(beaconsJson(), 'utf8')) as { beacons: { fileId: string }[] }).beacons.map((b) => b.fileId);
    expect(beacons).toEqual([fileIdOf('docs/link.ts')]);
  });

  it('an absolute and a relative path through a tracked folder link give the same answer', async () => {
    // `lib` is a tracked link to `src`, so `lib/a.ts` is no tracked path: git never tracks a path beyond a link.
    const rel = await run('chart', 'lib/a.ts');
    expect([rel.code, rel.err]).toEqual([2, "commet: lib/a.ts isn't in the latest snapshot (excluded, uncommitted or newer than the scan: run `commet scan`)\n"]);
    const abs = await run('chart', join(dir, 'lib', 'a.ts'));
    expect([abs.code, charted()]).toEqual([rel.code, []]);
  });
});

describe('an absolute path whose `..` follows a link steps out of the link\'s target, as the OS does (#96, Qodo e26caa90)', () => {
  // Qodo's layout: <p>/repo/link -> <p>/outside, so <p>/repo/link/../src/a.ts is <p>/src/a.ts on disk,
  // another file than the tracked <p>/repo/src/a.ts it reads as.
  let parent: string;
  let dir: string;
  const chartJson = () => join(dir, '.git', 'commet', 'chart.json');
  const beaconsJson = () => join(dir, '.git', 'commet', 'beacons.json');
  const charted = (): string[] => existsSync(chartJson())
    ? (JSON.parse(readFileSync(chartJson(), 'utf8')) as { charts: { fileId: string }[] }).charts.map((c) => c.fileId) : [];
  const run = (...args: string[]) => cli(args, dir, env);

  beforeAll(async () => {
    parent = realTempDir('commet-dotdot-');
    const repo = miniRepo([{ id: 'c1', at: '2026-10-01T09:00:00Z', path: 'src/a.ts', lines: ['export const a = 1;'] }]);
    dir = join(parent, 'repo');
    renameSync(repo.dir, dir);
    mkdirSync(join(parent, 'outside'));
    mkdirSync(join(parent, 'src'));
    writeFileSync(join(parent, 'src', 'a.ts'), 'export const notTheRepo = 1;\n');
    symlinkSync(join(parent, 'outside'), join(dir, 'link'));
    expect((await cli(['scan', '--no-ingest', '--no-root'], dir, env)).code).toBe(0);
  });

  beforeEach(() => {
    rmSync(chartJson(), { force: true });
    rmSync(beaconsJson(), { force: true });
  });

  it('`commet chart` and `commet beacon` refuse <repo>/link/../src/a.ts, which names <p>/src/a.ts, not the tracked src/a.ts', async () => {
    const chart = await run('chart', join(dir, 'link') + '/../src/a.ts');
    expect([chart.code, chart.err, charted()]).toEqual([2, 'commet: that path is not a file in this repository\n', []]);
    const beacon = await run('beacon', join(dir, 'link') + '/../src/a.ts', 'read the wrong file');
    expect([beacon.code, beacon.err, existsSync(beaconsJson())]).toEqual([2, 'commet: that path is not a file in this repository\n', false]);
  });

  it('<repo>/link/../repo/src/a.ts, which is the tracked src/a.ts on disk, charts it', async () => {
    const r = await run('chart', join(dir, 'link') + '/../repo/src/a.ts');
    expect([r.code, r.err, charted()]).toEqual([0, '', [fileIdOf('src/a.ts')]]);
    expect(r.out).toMatch(/^Charted src\/a\.ts at/);
  });

  it('a `..` that follows no link charts what its relative form charts, in the checkout and through a link to it', async () => {
    const rel = await run('chart', 'src/../src/a.ts');
    expect([rel.code, rel.err, charted()]).toEqual([0, '', [fileIdOf('src/a.ts')]]);
    const alias = join(tempDir('commet-dotdot-alias-'), 'checkout');
    symlinkSync(dir, alias);
    for (const abs of [`${dir}/src/../src/a.ts`, `${alias}/src/../src/a.ts`, `${dir}/./src/./../src//a.ts`]) {
      rmSync(chartJson(), { force: true });
      const r = await run('chart', abs);
      expect([abs, r.code, r.err, charted()]).toEqual([abs, 0, '', [fileIdOf('src/a.ts')]]);
      expect(r.out).toMatch(/^Charted src\/a\.ts at/);
    }
  });
});
