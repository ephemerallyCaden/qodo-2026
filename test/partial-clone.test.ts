// #353 (Qodo 040fa409): in a partial clone, git fetches a missing blob from the promisor remote on demand. A scan
// must never contact a remote (CONSTITUTION principle 1): every blob this clone doesn't store stays missing, and
// what needed it is counted as unread (Rule 1), never fetched and never a crash.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { SnapshotV02 } from '../src/core/snapshot/types.js';
import { cli } from './fixtures/cli.js';
import { realTempDir } from './fixtures/tmp.js';

const WHO = { GIT_AUTHOR_NAME: 'Ada', GIT_AUTHOR_EMAIL: 'ada@example.com', GIT_COMMITTER_NAME: 'Ada', GIT_COMMITTER_EMAIL: 'ada@example.com' };
// The test's own checks never fetch either, so a blob found later was fetched by the scan.
const git = (cwd: string, args: string[], env: Record<string, string> = {}) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, ...WHO, GIT_NO_LAZY_FETCH: '1', ...env } });
const at = (day: number) => `2026-10-${String(day).padStart(2, '0')}T12:00:00Z`;
function commit(cwd: string, files: Record<string, string>, subject: string, day: number) {
  for (const [p, text] of Object.entries(files)) {
    mkdirSync(join(cwd, p, '..'), { recursive: true });
    writeFileSync(join(cwd, p), text);
  }
  git(cwd, ['add', '-A']);
  git(cwd, ['commit', '-q', '-m', subject], { GIT_AUTHOR_DATE: at(day), GIT_COMMITTER_DATE: at(day) });
}
/** Every object reachable from any ref that this clone doesn't store (`?<oid>` lines). */
const missing = (cwd: string) => git(cwd, ['rev-list', '--objects', '--all', '--missing=print']).split('\n').filter((l) => l.startsWith('?')).sort();

let clone: string;
let before: string[];
let local: string;
let snap: SnapshotV02;
let result: Awaited<ReturnType<typeof cli>>;
let root: string;
let remote: string;
const scanIn = (dir: string) => cli(['scan', '--no-ingest', '--no-root'], dir, { CLAUDE_CONFIG_DIR: join(root, 'no-logs') });
const snapshotOf = (dir: string) => JSON.parse(readFileSync(join(dir, '.git/commet/snapshot.json'), 'utf8')) as SnapshotV02;
beforeAll(async () => {
  root = realTempDir('commet-partial-');
  remote = join(root, 'remote');
  mkdirSync(remote);
  git(remote, ['init', '-q', '-b', 'main']);
  git(remote, ['config', 'uploadpack.allowFilter', 'true']);
  git(remote, ['config', 'uploadpack.allowAnySHA1InWant', 'true']);
  for (let i = 1; i <= 4; i++) commit(remote, { 'src/a.ts': `export const a = ${i};\n`, 'lib/b.ts': 'b\n'.repeat(i) }, `c${i}`, i);
  commit(remote, { 'README.md': 'one\ntwo\n' }, 'readme', 4);
  // An edited move: finding it as a rename needs both blobs.
  git(remote, ['mv', 'src/a.ts', 'src/moved.ts']);
  commit(remote, { 'src/moved.ts': 'export const a = 5;\nexport const more = 1;\n' }, 'move and edit', 5);
  git(remote, ['checkout', '-q', '-b', 'side']);
  commit(remote, { 'lib/side.ts': 'side\n' }, 'side work', 6);
  git(remote, ['checkout', '-q', 'main']);
  commit(remote, { 'lib/b.ts': 'b\n'.repeat(9) }, 'c6', 7);

  clone = join(root, 'clone');
  // The checkout fetches HEAD's blobs, as any blobless clone does; nothing else is fetched after it.
  git(root, ['clone', '-q', '--filter=blob:none', `file://${remote}`, clone], { GIT_NO_LAZY_FETCH: '0' });
  git(clone, ['branch', '-q', 'side', 'origin/side']);
  // Work made in the clone itself: every blob it needs is local.
  commit(clone, { 'src/moved.ts': 'export const a = 5;\nexport const more = 2;\nexport const local = 3;\n' }, 'local work', 8);
  local = git(clone, ['rev-parse', 'HEAD']).trim();
  before = missing(clone);
  result = await scanIn(clone);
  snap = snapshotOf(clone);
}, 120_000);

describe('a scan of a partial (blobless) clone', () => {
  it('fetches nothing: every blob missing before the scan is still missing after it', () => {
    expect(before.length).toBeGreaterThan(0);
    expect(missing(clone)).toEqual(before);
  });

  it('completes, counting what needed a missing blob as unread', () => {
    expect(result.code, result.err).toBe(0);
    const unread = snap.commits.filter((c) => c.files.length === 0);
    expect(unread.length).toBeGreaterThan(0);
    expect(snap.unreadable.blobs).toEqual({ files: 0, commits: unread.length, exactRenames: true, exactSides: false });
    // A commit whose changes weren't read is never human (Rule 1).
    for (const c of unread) expect(c.attribution.class).toBe('unknown');
    // The side branch's own commit needs a blob the clone lacks: left out and counted, never guessed.
    expect(snap.unreadable.branches).toBe(1);
    expect(result.out).toMatch(/not stored in this partial clone/);
  });

  it('still reads the work made in the clone, whose blobs are all local', () => {
    const own = snap.commits.find((c) => c.sha === local)!;
    expect(own.files).toEqual([['src/moved.ts', 2, 1, 0]]);
    expect(snap.files.map((f) => [f.path, f.loc])).toEqual([['README.md', 2], ['lib/b.ts', 9], ['src/moved.ts', 3]]);
    expect(snap.files.every((f) => f.debt !== null)).toBe(true);
  });

  it('reads the fog rename history as the scan did, by blob id alone, rather than failing to lineage-unknown', async () => {
    const r = await cli(['chart', 'status'], clone, {});
    expect(r.code, r.err).toBe(0);
    expect(r.err).not.toMatch(/lineage-unknown/);
    expect(r.out).toMatch(/^total +3 +3 +0 +0 /m);
    expect(missing(clone)).toEqual(before);
  });
});

describe('a scan of a sparse partial clone, whose HEAD lacks some blobs too', () => {
  it('counts the files whose blob is missing as unread, reads the rest, and fetches nothing', async () => {
    const sparse = join(root, 'sparse');
    // --sparse checks out only the files at the root, so only their blobs are fetched.
    git(root, ['clone', '-q', '--filter=blob:none', '--sparse', `file://${remote}`, sparse], { GIT_NO_LAZY_FETCH: '0' });
    const was = missing(sparse);
    const r = await scanIn(sparse);
    expect(r.code, r.err).toBe(0);
    expect(missing(sparse)).toEqual(was);
    const s = snapshotOf(sparse);
    expect(s.files.map((f) => [f.path, f.loc, f.debt === null])).toEqual([['README.md', 2, false], ['lib/b.ts', 0, true], ['src/moved.ts', 0, true]]);
    expect(s.unreadable.blobs?.files).toBe(2);
    expect(s.unreadable.files).toBe(2);
  });
});

describe('a partial clone whose first-parent history reads whole but a merged branch needs a missing blob (Qodo f2d20c87)', () => {
  it('records the lineage as read with full renames and only the merge sides as exact, so the fog re-reads it the same way', async () => {
    const src = join(root, 'sides-remote');
    mkdirSync(src);
    git(src, ['init', '-q', '-b', 'main']);
    git(src, ['config', 'uploadpack.allowFilter', 'true']);
    git(src, ['config', 'uploadpack.allowAnySHA1InWant', 'true']);
    commit(src, { 'a/x.ts': 'export const x = 1;\n' }, 'start', 1);
    // The side branch makes b/ and then moves and edits its file: finding that rename needs the old blob, which
    // no checkout ever fetches. The merge's first-parent diff only adds b/new.ts.
    git(src, ['checkout', '-q', '-b', 'side']);
    commit(src, { 'b/old.ts': 'export const b = 1;\nexport const c = 2;\nexport const d = 3;\n' }, 'side: b', 2);
    git(src, ['mv', 'b/old.ts', 'b/new.ts']);
    commit(src, { 'b/new.ts': 'export const b = 1;\nexport const c = 2;\nexport const d = 4;\n' }, 'side: move b', 3);
    git(src, ['checkout', '-q', 'main']);
    git(src, ['merge', '-q', '--no-ff', '-m', 'merge side', 'side'], { GIT_AUTHOR_DATE: at(4), GIT_COMMITTER_DATE: at(4) });
    const dir = join(root, 'sides-clone');
    git(root, ['clone', '-q', '--filter=blob:none', `file://${src}`, dir], { GIT_NO_LAZY_FETCH: '0' });
    const was = missing(dir);
    expect(was.length).toBeGreaterThan(0);
    const r = await scanIn(dir);
    expect(r.code, r.err).toBe(0);
    expect(missing(dir)).toEqual(was);
    expect(snapshotOf(dir).unreadable.blobs).toEqual({ files: 0, commits: 0, exactRenames: false, exactSides: true });
  });
});
