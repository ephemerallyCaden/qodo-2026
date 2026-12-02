// POST /api/summary (#208, U9; agent bridge §4, §7, §9): a short brief of what one teammate changed in the
// scan window, written by the user's own agent from their commits' diffs. On demand only: nothing here runs
// on a scan, a GET or a prefetch. The diffs come from local git (first-parent, as the scan reads the window),
// every file §9 refuses is left out and counted, and the rest go through the r1x renderer. Only the rendered
// diffs, the person's id and SHAs reach the bridge: never a commit message, name, email or absolute path.
// The bridge caches by the person's newest window commit, so a summary holds until they commit again.
import type { NotSendableWhy, SummaryBody, SummaryInput, SummaryOutcome, SummaryResult } from '../core/contract/agent.js';
import type { DiffSection } from '../core/contract/api.js';
import { crewProblem } from '../core/crew.js';
import { CommetError, EXIT } from '../core/errors.js';
import { renderR1x, type R1xCommit, type R1xFile, type R1xStatus } from '../core/r1x.js';
import { diffRefusal } from '../core/send-rules.js';
import type { Commit, SnapshotV02 } from '../core/snapshot/types.js';
import { checkedBullets } from '../core/teammate-summary.js';
import { commitDiff } from '../scan/diff.js';
import { exclusionOf } from '../scan/exclusions.js';
import { gitRunner, type Git } from '../scan/git.js';
import { openFogSource } from './chart.js';

const DAMAGED = 'state error: .git/commet/snapshot.json is damaged or from another commet version; run `commet scan`';

/** The newest window commits a summary reads; older ones are counted in the input, never read. */
export const SUMMARY_COMMITS = 60;
/** git reads at most this many commits at once. */
const PARALLEL = 4;

/** How the summary asks the bridge (`teammateSummary(dir, …)` with its state dir bound). Tests pass a fake. */
export type AskSummary = (input: SummaryInput) => Promise<SummaryOutcome>;

/** Folders whose files are fixtures written by tools, never the person's own change (the baseline's rule). */
const GENERATED_DIRS = ['test/golden/'];

const STATUS: Record<DiffSection['status'], R1xStatus> = { added: 'new', modified: 'modified', mode: 'modified', deleted: 'deleted', renamed: 'renamed' };

/** One commit's sendable files, and how many it left out (and whether any of those were secrets). */
interface ReadCommit { commit: R1xCommit; leftOut: number; secret: boolean }

/**
 * One commit's sections as the renderer takes them. Counts come from the snapshot's numstat rows (exact
 * even past a cut); a file the scan excludes has no row and is left out with every §9 refusal. A file past
 * DIFF_LIMITS is listed with its diff unread.
 */
function readSections(c: Commit, sections: readonly DiffSection[], truncated: boolean): ReadCommit {
  const rows = new Map(c.files.map(([path, added, removed]) => [path, { added, removed }]));
  const files: R1xFile[] = [];
  let leftOut = 0;
  let secret = false;
  // Past a cut, only the sections before the last one with hunks were read whole.
  const lastRead = truncated ? sections.findLastIndex((s) => s.hunks.length > 0) : sections.length - 1;
  sections.forEach((s, i) => {
    const lines = s.hunks.flatMap((h) => [h.header, ...h.lines]);
    const excluded = exclusionOf(s.path, s.binary) !== null || GENERATED_DIRS.some((d) => s.path.startsWith(d));
    const why: NotSendableWhy | null = diffRefusal(s.path, s.oldPath, lines, excluded);
    if (why !== null) {
      leftOut++;
      secret ||= why === 'secret';
      return;
    }
    const row = rows.get(s.path);
    const counted = { added: lines.filter((l) => l.startsWith('+')).length, removed: lines.filter((l) => l.startsWith('-')).length };
    files.push({ path: s.path, oldPath: s.oldPath, status: STATUS[s.status], ...(row ?? counted), body: i > lastRead ? null : lines });
  });
  return { commit: { merge: false, files }, leftOut, secret };
}

async function readCommits(git: Git, commits: readonly Commit[]): Promise<ReadCommit[]> {
  const out: ReadCommit[] = new Array(commits.length);
  for (let i = 0; i < commits.length; i += PARALLEL) {
    await Promise.all(commits.slice(i, i + PARALLEL).map(async (c, j) => {
      const d = await commitDiff(git, c.sha);
      out[i + j] = readSections(c, d.sections, d.truncated);
    }));
  }
  return out;
}

/** The person's window commits, oldest first, or null for someone who isn't a teammate (a bot, you, a stranger). */
function teammateCommits(s: SnapshotV02, person: string): Commit[] | null {
  const p = s.people.find((x) => x.id === person);
  if (!p || p.isBot !== false || s.repo.selfPersonIds.includes(p.id)) return null;
  const mine = s.commits.filter((c) => c.author === person).sort((a, b) => a.seq - b.seq);
  return mine.length > 0 ? mine : null;
}

/** The input a summary sends for `person` at the current head, or why there's none. Exported for the demo recorder. */
export async function summaryInput(repoDir: string, q: SummaryBody): Promise<SummaryInput | Exclude<SummaryResult, { ok: true }>> {
  const src = await openFogSource(repoDir);
  const s = src.base.snapshot;
  if (q.at !== s.repo.head) return { ok: false, error: 'unknown-head', head: s.repo.head };
  if (crewProblem(s) !== null) throw new CommetError(DAMAGED, EXIT.state);
  const mine = teammateCommits(s, q.person);
  if (mine === null) return { ok: false, error: 'not-found' };
  const shown = mine.slice(-SUMMARY_COMMITS);
  const read = await readCommits(gitRunner(repoDir), shown);
  const merges = new Set(await mergeShas(gitRunner(repoDir), shown));
  const commits = read.map((r, i) => ({ ...r.commit, merge: merges.has(shown[i]!.sha) }));
  const leftOut = read.reduce((n, r) => n + r.leftOut, 0);
  if (commits.every((c) => c.files.length === 0)) return { ok: false, error: 'not-sendable', why: read.some((r) => r.secret) ? 'secret' : 'excluded' };
  const rendered = renderR1x({ commits, leftOut, older: mine.length - shown.length }).text;
  const newest = shown.at(-1)!.sha;
  return { person: q.person, newestSha: newest, rendered, range: { from: shown[0]!.sha, to: newest, commits: shown.length } };
}

/** Which of `commits` are merges: one `rev-list --no-walk --min-parents=2` over their full SHAs. */
async function mergeShas(git: Git, commits: readonly Commit[]): Promise<string[]> {
  const out = await git(['rev-list', '--no-walk=unsorted', '--min-parents=2', ...commits.map((c) => c.sha), '--']);
  return out.split('\n').filter((l) => l !== '');
}

/** POST /api/summary: the brief, or a refusal the view explains. State errors throw CommetError. */
export async function readTeammateSummary(repoDir: string, q: SummaryBody, ask: AskSummary): Promise<SummaryResult> {
  const input = await summaryInput(repoDir, q);
  if ('ok' in input) return input;
  const got = await ask(input);
  if (!got.ok) return { ok: false, error: 'unavailable', reason: got.reason, ...(got.detail !== undefined ? { detail: got.detail } : {}) };
  const { bullets } = checkedBullets(got.bullets, input.rendered);
  if (bullets.length === 0) return { ok: false, error: 'unavailable', reason: 'invalid-output' };
  return { ok: true, bullets, range: input.range, cached: got.cached };
}
