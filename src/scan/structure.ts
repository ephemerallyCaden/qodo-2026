// Git reads for #16 and #18 AC8: the lineage pass, merge sides, debt markers and unmerged branches.
// The pure logic is in src/core/structure.ts.
import { byCodepoint } from '../core/canonical-json.js';
import type { Branch, DebtCounts } from '../core/snapshot/types.js';
import { DEBT_KEYS, fileHome, zeroDebt, type Change, type Lineage, type LineageCommit, type MergeSides } from '../core/structure.js';
import { commitSeconds, gitSeconds, isoUtc } from '../core/time.js';
import { exclusionOf } from './exclusions.js';
import { DIFF_OPTS, LOG_OPTS, tryGit, type Git } from './git.js';

/**
 * Full first-parent history, oldest first, with renames (design §5.1.3). Never windowed, so it is
 * streamed rather than buffered (PR #20 Qodo r1 #4) and parsed token by token as it arrives: a
 * commit starts with an empty token (`\0<ct>\0<sha>`) where a status would be, and each status
 * consumes its one or two paths, so no byte inside a path can split or start a record (Qodo local
 * r2 #2). A git that lists a merge once per parent repeats its header; only the first
 * (first-parent) diff is kept (Qodo local r3 #1).
 */
export function lineageLog(git: Git, head: string, exactRenames = false): Promise<LineageCommit[]> {
  return logChanges(git, ['log', ...LOG_OPTS, ...exact(exactRenames), '--reverse', '--name-status', '-z', HEADER, head]);
}

/**
 * #353: `-M100%` finds only renames whose blob is unchanged, by id alone. An edited rename reads both blobs, which a
 * partial clone may not store, so the scan reads the lineage this way when the full read fails there.
 */
const exact = (on: boolean) => (on ? ['-M100%'] : []);

/**
 * A lineage commit's header: its time, then its id. The id is last because only a header's last field may end the
 * output without its closing NUL (an empty HEAD commit), and a fixed-length 40 or 64 hex id can't be cut and still
 * look whole, as a timestamp cut to its first digits could (#113).
 */
const HEADER = '--format=%x00%ct%x00%H';
const SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

/** Runs a `log --name-status -z` with HEADER and parses it as lineageLog describes. */
async function logChanges(git: Git, args: string[]): Promise<LineageCommit[]> {
  const commits: LineageCommit[] = [];
  let cur: LineageCommit | undefined;
  // Changes go here; a repeated header points it at a scratch list that is thrown away.
  let into: LineageCommit['changes'] = [];
  type Want = 'status' | 'sha' | 'ct' | 'from' | 'to' | 'path';
  // Widened so the end-of-stream check below sees what token() set (TS can't track the closure).
  let want = 'status' as Want;
  let status: Change['status'] | null = null;
  let [sha, from] = ['', ''];
  let dateMs = 0;
  const token = (t: string) => {
    switch (want) {
      case 'status': {
        if (t === '') {
          want = 'ct';
          return;
        }
        // The format line ends with one newline before the commit's first status.
        const s = (t.startsWith('\n') ? t.slice(1) : t)[0];
        // An unknown status (U, X, B; not produced by log) names one path: skip it to stay aligned. A
        // HEAD folder only it would have created falls back in dirsAtHead and is counted there.
        status = s === 'A' || s === 'C' || s === 'D' || s === 'M' || s === 'R' || s === 'T' ? s : null;
        want = status === 'R' || status === 'C' ? 'from' : 'path';
        return;
      }
      case 'ct':
        dateMs = commitMs(t);
        want = 'sha';
        return;
      case 'sha': {
        if (!SHA.test(t)) throw new Error('lineage log holds a malformed commit id');
        sha = t;
        if (cur?.sha === sha) into = [];
        else {
          cur = { sha, dateMs, changes: [] };
          commits.push(cur);
          into = cur.changes;
        }
        want = 'status';
        return;
      }
      case 'from':
        from = t;
        want = 'to';
        return;
      case 'to':
        into.push({ status: status!, from, path: t });
        want = 'status';
        return;
      case 'path':
        if (status) into.push({ status, path: t });
        want = 'status';
    }
  };
  // Complete tokens end in NUL; the unfinished tail waits for the next chunk.
  let pending = '';
  const feed = (chunk: string) => {
    const parts = (pending + chunk).split('\0');
    pending = parts.pop()!;
    for (const t of parts) token(t);
  };
  if (git.stream) await git.stream(args, feed);
  else feed(await git(args));
  // A last header's id may end the output without a closing NUL (an empty HEAD commit), and is then
  // checked like any other; anything else left over, a record's opening NUL alone included, is a cut-off
  // record, refused rather than half-read (PR #20 Qodo r2 #1, PR #93 Qodo 6d5aa4b1, #113).
  if (pending !== '' && want === 'sha') token(pending);
  else if (pending !== '' || want !== 'status') throw new Error('lineage log ended inside an incomplete record');
  return commits;
}

/**
 * A lineage header's commit time in ms; a malformed one is a misframed or cut-off record. One past what a snapshot
 * writes is read as 9999-12-31T23:59:59Z (`commitSeconds`), so isoUtc never throws on, or writes a malformed date
 * for, a commit in HEAD's history (#349).
 */
function commitMs(t: string): number {
  const s = commitSeconds(t);
  if (s === null) throw new Error('lineage log holds a malformed commit timestamp');
  return s * 1000;
}

/**
 * The merged-in side of every first-parent merge that gives birth to a top-level folder (#18 AC8),
 * so partner detection can look through the merge to the branch's own commits: `M^1..M` (not
 * merges), oldest first, each as the top-level folder names it touches (`tops`). The same for every
 * merge that gives birth to a content root's subfolder (#71), as the root subfolders it touches
 * (`children`), from the same read. Excluded paths touch nothing, as in the lineage. A git failure
 * fails the scan rather than quietly falling back to the merge.
 */
export async function mergeSides(git: Git, commits: LineageCommit[], lineage: Lineage, excluded: (path: string) => boolean,
  exactRenames = false): Promise<{ tops: MergeSides; children: MergeSides }> {
  const tops: MergeSides = new Map();
  const children: MergeSides = new Map();
  const seqs = [...new Set([...lineage.topBirths, ...lineage.rootBirths].map((b) => b.seq))].filter((s) => s > 0);
  if (seqs.length === 0) return { tops, children };
  const seqOf = new Map(seqs.map((s) => [commits[s]!.sha, s]));
  const out = await git(['rev-list', '--no-walk', '--parents', ...seqOf.keys()]);
  const merges = out.split('\n').map((l) => l.split(' ')).filter((l) => l.length > 2).map((l) => l[0]!);
  for (let i = 0; i < merges.length; i += BRANCH_READS) {
    const batch = merges.slice(i, i + BRANCH_READS);
    const logs = await Promise.all(batch.map((m) => logChanges(git,
      ['log', '--no-merges', '--topo-order', '--reverse', ...DIFF_OPTS, ...exact(exactRenames), '--name-status', '-z', HEADER, `${m}^1..${m}`])));
    batch.forEach((m, j) => {
      const seq = seqOf.get(m)!;
      const topsAt = lineage.topsAt.get(seq);
      if (topsAt) tops.set(seq, sideGroups(logs[j]!, new Set(topsAt.keys()), excluded, topOf));
      const childrenAt = lineage.childrenAt.get(seq);
      if (childrenAt) children.set(seq, sideGroups(logs[j]!, new Set(childrenAt.keys()), excluded, childOf));
    });
  }
  return { tops, children };

  /** The root subfolder holding a path, or null outside the roots and directly inside one. */
  function childOf(p: string): string | null {
    const home = fileHome(p, lineage.roots);
    return home?.zone === 'content' ? home.path : null;
  }
}

const topOf = (p: string) => (p.includes('/') ? p.slice(0, p.indexOf('/')) : null);

/**
 * Each side commit's folders of one kind (`groupOf`: top-level folders, or root subfolders), by
 * their names at the merge: a folder the branch renamed later is counted under its new name (the
 * one most of its moved files went to), so its earlier commits still count for it (Qodo local r1
 * #1). Only a folder gone by the merge was renamed; one still there (`atMergeNames`) only had files
 * moved out of it, so it keeps its commits (r2 #2).
 */
function sideGroups(side: LineageCommit[], atMergeNames: Set<string>, excluded: (path: string) => boolean,
  groupOf: (path: string) => string | null): Set<string>[] {
  const atMerge = new Map<string, string>();
  const name = (top: string) => atMerge.get(top) ?? top;
  const out: Set<string>[] = [];
  for (let i = side.length - 1; i >= 0; i--) {
    const changes = side[i]!.changes;
    const paths = changes.flatMap((ch) => (ch.from === undefined ? [ch.path] : [ch.path, ch.from])).filter((p) => !excluded(p));
    out[i] = new Set(paths.flatMap((p) => groupOf(p) ?? []).map(name));
    const moved = new Map<string, Map<string, number>>();
    for (const ch of changes) {
      if (ch.status !== 'R' || ch.from === undefined || excluded(ch.from) || excluded(ch.path)) continue;
      const [from, to] = [groupOf(ch.from), groupOf(ch.path)];
      if (from === null || to === null || from === to || atMergeNames.has(from)) continue;
      const t = moved.get(from) ?? new Map<string, number>();
      moved.set(from, t.set(to, (t.get(to) ?? 0) + 1));
    }
    for (const [from, t] of moved) {
      const [to] = [...t].sort((a, b) => b[1] - a[1] || byCodepoint(a[0], b[0]))[0]!;
      atMerge.set(from, name(to));
    }
  }
  return out;
}

const MARKERS = new Map<string, keyof DebtCounts>(DEBT_KEYS.map((k) => [k.toUpperCase(), k]));

/**
 * Marker words per file in HEAD's blobs (`git grep` on the commit, never the working tree).
 * `-o` prints only the matched word, so no comment text is ever read into memory. Binary blobs are
 * skipped. Returns null when git grep fails (debt is then unknown, not zero).
 */
export async function debtCounts(git: Git, head: string): Promise<Map<string, DebtCounts> | null> {
  let out: string;
  try {
    out = await git(['grep', '-o', '-z', '-I', '-w', '-F', '--full-name', '--no-color', ...[...MARKERS.keys()].flatMap((m) => ['-e', m]),
      head, '--', ':(top)']);
  } catch (e) {
    // Exit 1 means no line matched.
    if ((e as { code?: unknown }).code === 1) return new Map();
    return null;
  }
  const counts = new Map<string, DebtCounts>();
  const prefix = `${head}:`;
  // Records are `<head>:<path>\0<WORD>\n`; paths can hold newlines, so parse from the NUL.
  for (let at = 0; at < out.length;) {
    const nul = out.indexOf('\0', at);
    const nl = out.indexOf('\n', nul);
    if (nul < 0 || nl < 0 || !out.startsWith(prefix, at)) return null;
    const path = out.slice(at + prefix.length, nul);
    const key = MARKERS.get(out.slice(nul + 1, nl));
    if (!key) return null;
    const c = counts.get(path) ?? zeroDebt();
    c[key]++;
    counts.set(path, c);
    at = nl + 1;
  }
  return counts;
}

const BRANCH_READS = 8;

/** A branch as read from git: `tops` are the top-level path segments its commits touch. */
export type RawBranch = Omit<Branch, 'dirIds'> & { tops: Set<string> };

interface Tip { aheadCount: number; ct: number; tops: Set<string>; remote: boolean; lines: number; paths: Set<string> }

/**
 * R13: what one unmerged ref's own commits change (from the reads below, no extra git call): `lines`, the
 * added plus removed lines of its non-merge commits HEAD lacks, binaries and excluded paths left out; `paths`,
 * every path they (and its merges' own resolutions) change, the same ones `tops` comes from.
 */
export interface RefWork { aheadCount: number; lines: number; paths: ReadonlySet<string> }

/**
 * Unmerged local and remote-tracking branches, from refs already on disk (no fetch), except HEAD's
 * own branch and symbolic refs such as `origin/HEAD`. A remote-tracking ref that is a local
 * branch's upstream, or is `<remote>/<name>` for a local `<name>`, folds into that branch's entry,
 * which then uses the most advanced tip (#16 AC11). A branch whose commits can't be read is
 * counted in `unreadable`. `work` holds each readable ref's own work by full refname, for debris (R13).
 */
export async function unmergedBranches(git: Git, head: string, headRef: string):
  Promise<{ branches: RawBranch[]; unreadable: number; work: Map<string, RefWork> }> {
  const refs = await git(['for-each-ref', `--no-merged=${head}`,
    '--format=%(refname)%00%(symref)%00%(objectname)%00%(committerdate:unix)%00%(upstream)', 'refs/heads', 'refs/remotes']);
  const rows = refs.split('\n').filter(Boolean).map((line) => line.split('\0') as [string, string, string, string, string])
    .filter(([ref, symref]) => ref !== headRef && !symref);

  // Entries keyed by their first ref's full name (a local `origin/x` and the remote-tracking
  // `origin/x` are different entries; Qodo local r5 #2). Locals first, so remotes can find them.
  const groups = new Map<string, typeof rows>();
  const byUpstream = new Map<string, string>();
  for (const row of rows) {
    if (!row[0].startsWith('refs/heads/')) continue;
    groups.set(row[0], [row]);
    if (row[4]) byUpstream.set(row[4], row[0]);
  }
  for (const row of rows) {
    const ref = row[0];
    if (!ref.startsWith('refs/remotes/')) continue;
    const short = ref.slice('refs/remotes/'.length);
    const slash = short.indexOf('/');
    const sameName = slash > 0 ? `refs/heads/${short.slice(slash + 1)}` : '';
    const local = byUpstream.get(ref) ?? (groups.has(sameName) ? sameName : undefined);
    if (local !== undefined) groups.get(local)!.push(row);
    else groups.set(ref, [row]);
  }

  const read = async ([ref, , sha, ct]: (typeof rows)[number]): Promise<Tip | null> => {
    // A malformed tip time refuses the scan (#113); one past what a snapshot writes (git accepts any date) is
    // unreadable, never a RangeError (#349).
    if (commitSeconds(ct) === null) throw new Error('for-each-ref holds a malformed commit timestamp');
    const tipS = gitSeconds(ct);
    if (tipS === null) return null;
    const range = `${head}..${sha}`;
    // --cc: a merge lists only files it changed against every parent (its own resolutions), not
    // the work it merged in, which HEAD..tip lists through those commits (Qodo local r1 #2).
    // An empty format leaves only NUL-separated paths (no separator lines), so no byte in a path can
    // fake a commit boundary or need stripping; rev-list counts the commits (Qodo local r1 #3, r4 #2).
    // Binary changes are excluded as everywhere else: numstat marks them `-`. It can't give a
    // combined diff for merges, so it only flags paths that changed solely as binary in the
    // branch's own commits; a binary changed only inside a merge isn't known (PR #20 Qodo r1 #2).
    const [count, log, stat] = await Promise.all([tryGit(git, ['rev-list', '--count', range]),
      tryGit(git, ['log', '--format=', '--name-only', '--no-renames', '--cc', '-z', range]),
      tryGit(git, ['log', '--format=', '--numstat', '--no-renames', '--no-merges', '-z', range])]);
    if (count === null || log === null || stat === null) return null;
    const binary = new Set<string>();
    const text = new Set<string>();
    let lines = 0;
    for (const row of stat.split('\0')) {
      const t1 = row.indexOf('\t');
      const t2 = row.indexOf('\t', t1 + 1);
      if (t2 < 0) continue; // the empty token after the last row
      const path = row.slice(t2 + 1);
      if (row.startsWith('-\t-\t')) binary.add(path);
      else {
        text.add(path);
        if (exclusionOf(path) === null) lines += (Number(row.slice(0, t1)) || 0) + (Number(row.slice(t1 + 1, t2)) || 0);
      }
    }
    const tops = new Set<string>();
    const paths = new Set<string>();
    for (const path of log.split('\0')) {
      if (path === '' || exclusionOf(path) !== null || (!text.has(path) && binary.has(path))) continue;
      paths.add(path);
      const slash = path.indexOf('/');
      if (slash > 0) tops.add(path.slice(0, slash));
    }
    return { aheadCount: Number(count.trim()), ct: tipS, tops, remote: ref.startsWith('refs/remotes/'), lines, paths };
  };
  const tips = new Map<string, Tip | null>();
  for (let i = 0; i < rows.length; i += BRANCH_READS) {
    const batch = rows.slice(i, i + BRANCH_READS);
    (await Promise.all(batch.map(read))).forEach((tip, j) => tips.set(batch[j]![0], tip));
  }

  const branches: RawBranch[] = [];
  let unreadable = 0;
  for (const [key, members] of groups) {
    const read = members.map(([ref]) => tips.get(ref)!);
    if (read.some((t) => t === null)) {
      unreadable++;
      continue;
    }
    // Most advanced tip: most commits ahead of HEAD, then the newer tip, then the local one.
    const best = (read as Tip[]).sort((a, b) => b.aheadCount - a.aheadCount || b.ct - a.ct || Number(a.remote) - Number(b.remote))[0]!;
    const remote = key.startsWith('refs/remotes/');
    const name = key.slice(remote ? 'refs/remotes/'.length : 'refs/heads/'.length);
    // Kept as git has it, like file paths: a refname can't start with `/` or hold `~`, `:` or `\`,
    // so it can't be an absolute, home or drive path (Qodo local r4 #3).
    branches.push({ name, remote, alsoRemote: !remote && members.length > 1, aheadCount: best.aheadCount,
      lastCommitDate: isoUtc(best.ct * 1000), tops: best.tops });
  }
  branches.sort((a, b) => byCodepoint(a.name, b.name) || Number(a.remote) - Number(b.remote));
  const work = new Map<string, RefWork>();
  for (const [ref, tip] of tips) if (tip) work.set(ref, { aheadCount: tip.aheadCount, lines: tip.lines, paths: tip.paths });
  return { branches, unreadable, work };
}
