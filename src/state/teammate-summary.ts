// POST /api/summary (#208, U9; agent bridge §4, §7, §9): a short brief of what one teammate changed in the
// scan window, written by the user's own agent from their commits' diffs. On demand only: nothing here runs
// on a scan, a GET or a prefetch. The diffs come from local git (first-parent, as the scan reads the window),
// every file §9 refuses is left out and counted, and the rest go through the r1x renderer. Only the rendered
// diffs, the person's id and SHAs reach the bridge: never a commit message, name, email or absolute path.
// The bridge caches by the person's newest window commit, so a summary holds until they commit again.
import { NOT_SENDABLE_WHYS, type NotSendableWhy, type SummaryBody, type SummaryInput, type SummaryOutcome, type SummaryResult } from '../core/contract/agent.js';
import type { DiffSection } from '../core/contract/api.js';
import { crewProblem } from '../core/crew.js';
import { CommetError, EXIT } from '../core/errors.js';
import { renderR1x, type R1xCommit, type R1xFile, type R1xStatus } from '../core/r1x.js';
import { diffRefusal } from '../core/send-rules.js';
import type { Commit, SnapshotV02 } from '../core/snapshot/types.js';
import { SUMMARY_COMMITS } from '../core/summary-limits.js';
import { checkedBullets } from '../core/teammate-summary.js';
import { commitDiff, isMissingBlob, type CommitDiff } from '../scan/diff.js';
import { exclusionOf } from '../scan/exclusions.js';
import { gitRunner, type Git } from '../scan/git.js';
import { openFogSource } from './chart.js';

const DAMAGED = 'state error: .git/commet/snapshot.json is damaged or from another commet version; run `commet scan`';
const UNREADABLE = "git couldn't read this teammate's commits; try again, or run `commet scan`";

/** git reads at most this many commits at once. */
const PARALLEL = 4;

/** How the summary asks the bridge (`teammateSummary(dir, …)` with its state dir bound). Tests pass a fake. */
export type AskSummary = (input: SummaryInput) => Promise<SummaryOutcome>;

/** Folders whose files are fixtures written by tools, never the person's own change (the baseline's rule). */
const GENERATED_DIRS = ['test/golden/'];

const STATUS: Record<DiffSection['status'], R1xStatus> = { added: 'new', modified: 'modified', mode: 'modified', deleted: 'deleted', renamed: 'renamed' };

/**
 * One commit's sendable files, how many it left out (whether any were secrets), and whether git couldn't read it at
 * all: `missing-blob` when it needs a blob this partial clone doesn't store (#415), else `unreadable`.
 */
interface ReadCommit { commit: R1xCommit; leftOut: number; secret: boolean; failed: false | 'missing-blob' | 'unreadable' }

/** git file modes whose "content" isn't a file's text: a symlink's is its target (maybe an absolute path), a submodule's a commit id. */
const NOT_TEXT: ReadonlySet<string> = new Set(['120000', '160000']);
const excludedPath = (p: string, binary: boolean) => exclusionOf(p, binary) !== null || GENERATED_DIRS.some((d) => p.startsWith(d));

/**
 * One commit's sections as the renderer takes them. Counts come from the snapshot's numstat rows (exact
 * even past a cut). Left out and counted, never named or sent: a file the scan excludes, under
 * test/golden/ or binary, by its path or (a rename) its old path; a symlink or a submodule (by git file
 * mode); a path no line of the input may hold (a control or format character, bytes that weren't UTF-8, a
 * secret's shape) and every other §9 refusal; and every section past a cut, which was never read. The
 * last section read before a cut is sent marked partial.
 */
function readSections(c: Commit, d: Pick<CommitDiff, 'sections' | 'truncated' | 'modes' | 'read' | 'merge'>): ReadCommit {
  const rows = new Map(c.files.map(([path, added, removed]) => [path, { added, removed }]));
  const files: R1xFile[] = [];
  let leftOut = 0;
  let secret = false;
  d.sections.forEach((s, i) => {
    if (i >= d.read) { leftOut++; return; } // past the cut: its name, kind and size were never read
    const [from, to] = d.modes[i] ?? ['', ''];
    const lines = s.hunks.flatMap((h) => [h.header, ...h.lines]);
    const excluded = NOT_TEXT.has(from) || NOT_TEXT.has(to) || excludedPath(s.path, s.binary) || (s.oldPath !== null && excludedPath(s.oldPath, s.binary));
    const why: NotSendableWhy | null = diffRefusal(s.path, s.oldPath, lines, excluded);
    if (why !== null) {
      leftOut++;
      secret ||= why === 'secret';
      return;
    }
    const row = rows.get(s.path);
    const counted = { added: lines.filter((l) => l.startsWith('+')).length, removed: lines.filter((l) => l.startsWith('-')).length };
    const partial = d.truncated && i === d.read - 1;
    files.push({ path: s.path, oldPath: s.oldPath, status: STATUS[s.status], ...(row ?? counted), body: lines, ...(partial ? { partial: true } : {}) });
  });
  return { commit: { merge: d.merge, files }, leftOut, secret, failed: false };
}

/**
 * Every commit's sections. A commit whose diff can't be read (too large a listing, a patch that disagrees
 * with it, a git failure) is shown with no files and its changed files counted as left out (Rule 1),
 * never failing the whole summary. `signal` aborting stops git and rejects with its reason.
 */
async function readCommits(git: Git, commits: readonly Commit[], signal?: AbortSignal): Promise<ReadCommit[]> {
  const out: ReadCommit[] = new Array(commits.length);
  for (let i = 0; i < commits.length; i += PARALLEL) {
    signal?.throwIfAborted();
    await Promise.all(commits.slice(i, i + PARALLEL).map(async (c, j) => {
      try {
        out[i + j] = readSections(c, await commitDiff(git, c.sha, signal));
      } catch (e) {
        signal?.throwIfAborted(); // dropped, not unreadable
        out[i + j] = { commit: { merge: false, files: [] }, leftOut: c.files.length, secret: false, failed: isMissingBlob(e) ? 'missing-blob' : 'unreadable' };
      }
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
export async function summaryInput(repoDir: string, q: SummaryBody, signal?: AbortSignal): Promise<SummaryInput | Exclude<SummaryResult, { ok: true }>> {
  const src = await openFogSource(repoDir);
  const s = src.base.snapshot;
  if (q.at !== s.repo.head) return { ok: false, error: 'unknown-head', head: s.repo.head };
  if (crewProblem(s) !== null) throw new CommetError(DAMAGED, EXIT.state);
  const mine = teammateCommits(s, q.person);
  if (mine === null) return { ok: false, error: 'not-found' };
  const shown = mine.slice(-SUMMARY_COMMITS);
  // Each commit's own read says whether it's a merge, so a commit git can't read is only that commit left out (Qodo 11a4767f).
  const got = await readCommits(gitRunner(repoDir), shown, signal);
  // Nothing read at all is git failing, not their files being refused: said as what it is (Qodo 7ec2ff90). When
  // every commit needs a blob this partial clone doesn't store (never fetched, #353), nothing of theirs can be
  // sent, which the view says as unreadable files, never a 500 (#415). Any other cause among them stays git
  // failing (Qodo 95a62a8e).
  if (got.every((r) => r.failed)) {
    if (got.every((r) => r.failed === 'missing-blob')) return { ok: false, error: 'not-sendable', why: 'excluded' };
    throw new CommetError(UNREADABLE, EXIT.internal);
  }
  const commits = got.map((r) => r.commit);
  const leftOut = got.reduce((n, r) => n + r.leftOut, 0);
  if (commits.every((c) => c.files.length === 0)) return { ok: false, error: 'not-sendable', why: got.some((r) => r.secret) ? 'secret' : 'excluded' };
  const rendered = renderR1x({ commits, leftOut, older: mine.length - shown.length }).text;
  const newest = shown.at(-1)!.sha;
  return { person: q.person, newestSha: newest, rendered, range: { from: shown[0]!.sha, to: newest, commits: shown.length } };
}

/** `p`, or a rejection with `signal`'s reason once it aborts, whichever comes first. */
function untilAborted<T>(p: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return p;
  if (signal.aborted) return Promise.reject(signal.reason);
  let stop = () => {};
  const aborted = new Promise<never>((_, reject) => {
    stop = () => reject(signal.reason);
    signal.addEventListener('abort', stop, { once: true });
  });
  return Promise.race([p, aborted]).finally(() => signal.removeEventListener('abort', stop));
}

/**
 * POST /api/summary: the brief, or a refusal the view explains. State errors throw CommetError. `signal`
 * aborting (the client went away, or the route's time ran out) stops git and the wait on the bridge with
 * its reason. The bridge's own call (bounded by its timeout) is left to finish and cache, so the next press
 * for the same commits joins it or reads its answer instead of paying for another.
 */
export async function readTeammateSummary(repoDir: string, q: SummaryBody, ask: AskSummary, signal?: AbortSignal): Promise<SummaryResult> {
  const input = await summaryInput(repoDir, q, signal);
  if ('ok' in input) return input;
  const got = await untilAborted(ask(input), signal);
  // The bridge's own refusal of the input (too large, a secret it found) keeps its reason (Qodo 7de38808).
  if (!got.ok && got.reason === 'not-sendable') return { ok: false, error: 'not-sendable', why: NOT_SENDABLE_WHYS.find((w) => w === got.detail) ?? 'excluded' };
  if (!got.ok) return { ok: false, error: 'unavailable', reason: got.reason, ...(got.detail !== undefined ? { detail: got.detail } : {}) };
  const { bullets } = checkedBullets(got.bullets, input.rendered);
  if (bullets.length === 0) return { ok: false, error: 'unavailable', reason: 'invalid-output' };
  return { ok: true, bullets, range: input.range, cached: got.cached };
}
