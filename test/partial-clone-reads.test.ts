// #415: in a partial clone the git reads behind GET /api/diff and POST /api/summary fail on a blob the clone
// doesn't store instead of fetching it (#353). Each answers a documented state (Rule 8: failed is not empty),
// never a thrown error the server turns into a 500, nor an empty diff read as complete, and nothing is fetched.
// Only that cause gets that answer (Rule 9, Qodo b228af53): any other failure in a partial clone is still an error.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { personId } from '../src/core/hash.js';
import type { SnapshotV02 } from '../src/core/snapshot/types.js';
import { fileDiff, isMissingBlob } from '../src/scan/diff.js';
import { gitRunner, type Git } from '../src/scan/git.js';
import { readDiff } from '../src/state/diff.js';
import { summaryInput } from '../src/state/teammate-summary.js';
import { cli } from './fixtures/cli.js';
import { ADA, buildCrewRepo, CLEO, type CrewRepo } from './fixtures/crew/repo.js';
import { realTempDir } from './fixtures/tmp.js';

/** A failure that isn't a missing blob (a parser bug, malformed output): thrown by every file diff while set, and by these commits' diffs. */
const broken = vi.hoisted(() => ({ fileDiff: false, commits: new Set<string>() }));
vi.mock('../src/scan/diff.js', async (original) => {
  const real = await original<typeof import('../src/scan/diff.js')>();
  const disagree = () => Promise.reject(new Error('the patch and the listing disagree'));
  return { ...real,
    fileDiff: (...args: Parameters<typeof real.fileDiff>) => (broken.fileDiff ? disagree() : real.fileDiff(...args)),
    commitDiff: (...args: Parameters<typeof real.commitDiff>) => (broken.commits.has(args[1]) ? disagree() : real.commitDiff(...args)) };
});

const git = (cwd: string, args: string[], env: Record<string, string> = {}) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_NO_LAZY_FETCH: '1', ...env } });
/** Every object reachable from any ref that the clone doesn't store. */
const missing = (cwd: string) => git(cwd, ['rev-list', '--objects', '--all', '--missing=print']).split('\n').filter((l) => l.startsWith('?')).sort();
const scanIn = async (dir: string) => {
  const r = await cli(['scan', '--no-ingest', '--no-root'], dir, { CLAUDE_CONFIG_DIR: join(dir, 'no-logs') });
  if (r.code !== 0) throw new Error(`scan failed (${r.code}): ${r.err}`);
  return JSON.parse(readFileSync(join(dir, '.git/commet/snapshot.json'), 'utf8')) as SnapshotV02;
};

let crew: CrewRepo;
let clone: string;
let snap: SnapshotV02;
let before: string[];
let whole: string;
beforeAll(async () => {
  const root = realTempDir('commet-partial-reads-');
  crew = await buildCrewRepo(join(root, 'remote'));
  git(crew.dir, ['config', 'uploadpack.allowFilter', 'true']);
  git(crew.dir, ['config', 'uploadpack.allowAnySHA1InWant', 'true']);
  // A blobless clone with no checkout: it holds no blob at all (every file the crew fixture changed is still at
  // HEAD, so a checked-out one would hold every blob).
  clone = join(root, 'clone');
  git(root, ['clone', '-q', '--filter=blob:none', '--no-checkout', `file://${crew.dir}`, clone]);
  snap = await scanIn(clone);
  before = missing(clone);
  // A clone set up as partial that still holds every blob, so a failure in it is never a missing one.
  whole = join(root, 'whole');
  git(root, ['clone', '-q', '--no-checkout', `file://${crew.dir}`, whole]);
  git(whole, ['config', 'remote.origin.promisor', 'true']);
  git(whole, ['config', 'extensions.partialClone', 'origin']);
}, 180_000);

describe('GET /api/diff in a partial clone', () => {
  it('answers "unreadable" for a diff that needs a blob the clone lacks, never an empty one, and fetches nothing', async () => {
    expect(before.length).toBeGreaterThan(0);
    const results = [];
    for (const f of snap.files) results.push(await readDiff(clone, { fileId: f.id, at: snap.repo.head }));
    expect(results.filter((r) => !r.ok && r.error === 'unreadable').length).toBeGreaterThan(0);
    // A diff that is shown is a whole one: never an empty one standing for an unseen change.
    for (const r of results) if (r.ok && r.since !== null) expect(r.sections.length).toBeGreaterThan(0);
    expect(missing(clone)).toEqual(before);
  });

  it('keeps any other failure an error, never "unreadable" (Qodo b228af53)', async () => {
    const f = snap.files.find((x) => x.path === 'engine/core.ts')!;
    broken.fileDiff = true;
    try {
      await expect(readDiff(clone, { fileId: f.id, at: snap.repo.head })).rejects.toThrow('the patch and the listing disagree');
    } finally {
      broken.fileDiff = false;
    }
  });
});

describe('telling a missing blob from any other diff failure (Qodo b228af53)', () => {
  const reason = (p: Promise<unknown>) => p.then(() => 'read', (e: unknown) => (isMissingBlob(e) ? 'missing blob' : 'other'));
  /** The real runner, with every patch read (`diff-tree -p`) failing as git does. */
  const patchFails = (dir: string): Git => {
    const real = gitRunner(dir);
    return Object.assign((args: string[]) => real(args), { ...real, stream: (args: string[], onData: (c: string) => void, signal?: AbortSignal) =>
      (args.includes('-p') ? Promise.reject(Object.assign(new Error('git diff-tree exited with 128'), { code: 128 })) : real.stream!(args, onData, signal)) });
  };

  it('says a missing blob only for a diff that needs one this partial clone lacks, and fetches nothing', async () => {
    const [c1, c2] = crew.shas as [string, string];
    expect(await reason(fileDiff(gitRunner(clone), c1, c2, ['engine/core.ts']))).toBe('missing blob');
    // A revision git can't read fails before any blob is needed.
    expect(await reason(fileDiff(gitRunner(clone), 'f'.repeat(40), c2, ['engine/core.ts']))).toBe('other');
    expect(missing(clone)).toEqual(before);
  });

  it('says something else when git fails with every blob the diff needs here', async () => {
    const [c1, c2] = crew.shas as [string, string];
    expect(await reason(fileDiff(gitRunner(whole), c1, c2, ['engine/core.ts']))).toBe('read');
    expect(await reason(fileDiff(patchFails(whole), c1, c2, ['engine/core.ts']))).toBe('other');
  });
});

describe('POST /api/summary in a partial clone', () => {
  it('says nothing of theirs can be sent when none of their commits can be read, never a 500, and fetches nothing', async () => {
    const got = await summaryInput(clone, { person: personId(ADA.email), at: snap.repo.head });
    expect(got).toEqual({ ok: false, error: 'not-sendable', why: 'excluded' });
    expect(missing(clone)).toEqual(before);
  });

  it("says git couldn't read them when any failure isn't a missing blob, never that nothing can be sent (Qodo 95a62a8e)", async () => {
    const q = { person: personId(CLEO.email), at: snap.repo.head };
    const [c5, c13] = [crew.shas[4]!, crew.shas[12]!]; // all of Cleo's
    try {
      broken.commits = new Set([c5]); // c13 still fails on its missing blobs
      await expect(summaryInput(clone, q)).rejects.toThrow("git couldn't read this teammate's commits");
      broken.commits = new Set([c5, c13]);
      await expect(summaryInput(clone, q)).rejects.toThrow("git couldn't read this teammate's commits");
    } finally {
      broken.commits = new Set();
    }
  });
});
