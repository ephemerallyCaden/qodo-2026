// A teammate's summary when one commit's diff can't be read (Qodo PR #286 d471a7e4): too large a listing, a
// patch that disagrees with it, or a git failure on that commit. The summary still covers the others, and
// that commit's files are counted as left out (Rule 1), instead of the whole request failing with a 500.
// When no commit could be read at all, that's said as git failing, never as their files being refused.
import { join } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { personId } from '../src/core/hash.js';
import { summaryInput } from '../src/state/teammate-summary.js';
import { cli } from './fixtures/cli.js';
import { ADA, buildCrewRepo, type CrewRepo } from './fixtures/crew/repo.js';
import { realTempDir } from './fixtures/tmp.js';

/** The commits whose diffs "can't be read": Ada's first (c2, from her contractor address), unless a test says more. */
const failing = vi.hoisted(() => ({ shas: new Set<string>() }));
vi.mock('../src/scan/diff.js', async (original) => {
  const real = await original<typeof import('../src/scan/diff.js')>();
  return { ...real, commitDiff: async (git: Parameters<typeof real.commitDiff>[0], sha: string) => {
    if (failing.shas.has(sha)) throw new Error('the patch and the listing disagree');
    return real.commitDiff(git, sha);
  } };
});

describe("a summary with one commit it can't read", () => {
  let repo: CrewRepo;
  beforeAll(async () => {
    repo = await buildCrewRepo(realTempDir('commet-summary-fail-'));
    const r = await cli(['scan', '--no-ingest', '--no-root'], repo.dir, { CLAUDE_CONFIG_DIR: join(repo.dir, 'no-logs') });
    if (r.code !== 0) throw new Error(r.err);
    failing.shas = new Set([repo.shas[1]!]); // c2: engine/core.ts and engine/physics.ts
  });

  it('summarises the rest and counts that commit\'s files as left out (d471a7e4)', async () => {
    const input = await summaryInput(repo.dir, { person: personId(ADA.email), at: repo.head });
    if ('ok' in input) throw new Error(`refused: ${JSON.stringify(input)}`);
    expect(input.range.commits).toBe(2); // c2 and c12, both still in range
    expect(input.rendered).toContain('### Commit 1 of 2\nFiles changed:\n- (none after filtering)');
    expect(input.rendered).toContain('=== ui/hud.ts'); // c12 still read
    expect(input.rendered).toContain('[2 more changed files left out');
  });

  it("says git couldn't read them when no commit could be read, never that their files were refused (7ec2ff90)", async () => {
    failing.shas = new Set([repo.shas[1]!, repo.shas[11]!]); // c2 and c12: all of Ada's
    try {
      await expect(summaryInput(repo.dir, { person: personId(ADA.email), at: repo.head })).rejects.toThrow("git couldn't read this teammate's commits");
    } finally {
      failing.shas = new Set([repo.shas[1]!]);
    }
  });
});
