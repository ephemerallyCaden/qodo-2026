// #415: in a partial clone the git reads behind GET /api/diff and POST /api/summary fail on a blob the clone
// doesn't store instead of fetching it (#353). Each answers a documented state (Rule 8: failed is not empty),
// never a thrown error the server turns into a 500, nor an empty diff read as complete, and nothing is fetched.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { personId } from '../src/core/hash.js';
import type { SnapshotV02 } from '../src/core/snapshot/types.js';
import { readDiff } from '../src/state/diff.js';
import { summaryInput } from '../src/state/teammate-summary.js';
import { cli } from './fixtures/cli.js';
import { ADA, buildCrewRepo, type CrewRepo } from './fixtures/crew/repo.js';
import { realTempDir } from './fixtures/tmp.js';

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
});

describe('POST /api/summary in a partial clone', () => {
  it('says nothing of theirs can be sent when none of their commits can be read, never a 500, and fetches nothing', async () => {
    const got = await summaryInput(clone, { person: personId(ADA.email), at: snap.repo.head });
    expect(got).toEqual({ ok: false, error: 'not-sendable', why: 'excluded' });
    expect(missing(clone)).toEqual(before);
  });
});
