// The r1x diff renderer (agent bridge §9, #208): commits' diffs as one bounded text for the user's own
// agent, ported from the drone-summary baseline's chosen rule (`.archive/research/drone-summary-baseline/
// round2/FINAL-RULE.md`, `probe2.mjs` r1Render). Pure and deterministic: the same commits give the same
// bytes. Per commit, oldest first: its file list with +/- counts, then each file's diff under one
// fair-share cap, cut at line boundaries with a marker, 18,000 chars in all (lists, diffs and markers; only
// the closing lines that count what was left out come on top). When the file lists
// alone pass 40% of the budget, the diff is shown per file instead (hunks in commit order), and only the
// highest-churn files are kept. The caller has already left out every refused file (lockfiles,
// test/golden/, binaries, §9's secret and unreadable files) and passes their count, which the text states.
// No commit message, author name, email or SHA is ever part of the input (§9 "Never sent").
import { byCodepoint } from './canonical-json.js';

/** The diff text budget, in UTF-16 code units (the baseline's 18,000 chars). */
export const R1X_BUDGET = 18_000;
/** Past this share of the budget, the per-commit file lists give way to one list per file. */
const LIST_SHARE = 0.4;

export type R1xStatus = 'new' | 'modified' | 'deleted' | 'renamed';

/** One file's change in one commit, already past the §9 refusals. */
export interface R1xFile {
  /** Repo-relative, the new side's (the old one's for a deletion). */
  path: string;
  /** The old path of a rename, else null. */
  oldPath: string | null;
  status: R1xStatus;
  added: number;
  removed: number;
  /**
   * Its hunk lines, `@@` headers included, as git wrote them; null when the commit's diff was too large
   * to read this far (the file is listed, its diff said to be unread).
   */
  body: readonly string[] | null;
  /** The commit's diff was cut inside this file: `body` is its start only, and the text says so. */
  partial?: boolean;
}

export interface R1xCommit {
  /** A merge: its diff is against its first parent, as the scan reads the window. */
  merge: boolean;
  files: readonly R1xFile[];
}

export interface R1xInput {
  /** Oldest first. */
  commits: readonly R1xCommit[];
  /** Changed files the caller left out (refused or excluded): counted in the text, never named. */
  leftOut: number;
  /** Older commits in range that weren't read: counted in the text, never shown. */
  older: number;
}

export interface R1xText {
  /** The rendered diffs; '' for no commits. */
  text: string;
  /** Some diff was cut, or files were left out of a per-file listing. */
  truncated: boolean;
  /** The fair-share cap each file's diff got, in chars; null when nothing was cut. */
  cap: number | null;
}

const lineLen = (body: readonly string[] | null): number => (body ?? []).reduce((n, l) => n + l.length + 1, 0);

/** The largest cap such that every body cut to it fits `room` together (binary search; 0 when nothing fits). */
export function fairCap(bodies: readonly (readonly string[] | null)[], room: number): number {
  let lo = 0;
  let hi = Math.max(0, ...bodies.map(lineLen));
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (bodies.reduce((n, b) => n + Math.min(lineLen(b), mid), 0) <= room) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** Whole lines of `body` within `cap` chars (each line counts its newline), and how many were cut. */
function capBody(body: readonly string[], cap: number): { lines: readonly string[]; cut: number } {
  if (cap === Infinity) return { lines: body, cut: 0 };
  let used = 0;
  let i = 0;
  for (; i < body.length; i++) {
    const next = used + body[i]!.length + 1;
    if (next > cap) break;
    used = next;
  }
  return { lines: body.slice(0, i), cut: body.length - i };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const headLine = (f: Pick<R1xFile, 'path' | 'oldPath'>) => `=== ${f.path}${f.oldPath !== null ? ` (renamed from ${f.oldPath})` : ''}`;
const fileLine = (f: R1xFile) => `- ${f.path} (${f.status}, +${f.added} -${f.removed})`;

const UNREAD = "[this file's diff was not read: the commit's diff is too large]";
const PARTIAL = "[... the rest of this file's diff was not read: the commit's diff is too large]";
/** Room for one cut marker, newline included (a 6-digit count at most: DIFF_LIMITS.lines is 20,000). */
const CUT_MARK = "[... 999999 more lines of this file's diff cut]".length + 1;

/**
 * The second change from the baseline: the markers a listing may add (an unread line per unread diff, a cut
 * marker per diff) come out of the budget before the cap is set, so the whole text stays within it, never
 * the ~50% over it a few hundred cut files could take it (the bridge refuses a summary input past 24,000).
 */
function markerCost(files: readonly Pick<R1xFile, 'body' | 'partial'>[], cut: boolean): number {
  const unread = files.filter((f) => f.body === null).length * (UNREAD.length + 1);
  const partial = files.filter((f) => f.body !== null && f.partial).length * (PARTIAL.length + 1);
  return unread + partial + (cut ? files.filter((f) => f.body !== null && f.body.length > 0).length * CUT_MARK : 0);
}

function section(f: Pick<R1xFile, 'path' | 'oldPath' | 'body' | 'partial'>, cap: number): string {
  if (f.body === null) return [headLine(f), UNREAD].join('\n');
  const { lines, cut } = capBody(f.body, cap);
  // A partial diff never reads as a whole one (Qodo PR #286 c5f717db): what was read, then that the rest wasn't.
  return [headLine(f), ...lines, ...(cut > 0 ? [`[... ${cut} more lines of this file's diff cut]`] : []), ...(f.partial ? [PARTIAL] : [])].join('\n');
}

/** A commit's own header line. */
const commitHead = (c: R1xCommit, i: number, n: number) => `### Commit ${i + 1} of ${n}${c.merge ? ' (a merge: its diff against its first parent)' : ''}`;
const NONE = '- (none after filtering)';

/**
 * What a commit's listing costs before any diff body, as it is written (Qodo PR #286 1b270cfd): its header
 * (a merge's longer), "Files changed:", each file's list line and diff header, "(none after filtering)" for
 * an empty one, and its two blank lines.
 */
const commitCost = (c: R1xCommit, i: number, n: number): number => commitHead(c, i, n).length + 1 + 'Files changed:'.length + 1
  + (c.files.length === 0 ? NONE.length + 1 : 0) + 2 + c.files.reduce((m, f) => m + fileLine(f).length + headLine(f).length + 2, 0);

/** The closing lines that count what isn't shown (Rule 1: counted, never silently dropped). */
function footer(input: R1xInput): string[] {
  const out: string[] = [];
  if (input.leftOut > 0) out.push(`[${plural(input.leftOut, 'more changed file')} left out: lockfiles, binaries, generated, secret or unreadable files]`);
  if (input.older > 0) out.push(`[${plural(input.older, 'older commit')} not shown]`);
  return out;
}

/** One file's changes across every commit, for the per-file listing. */
interface Merged extends R1xFile { commits: number; statuses: R1xStatus[]; parts: (readonly string[] | null)[]; partials: boolean[] }

function mergeByPath(commits: readonly R1xCommit[]): Merged[] {
  const byPath = new Map<string, Merged>();
  for (const c of commits) {
    for (const f of c.files) {
      const m = byPath.get(f.path);
      if (m) {
        m.added += f.added;
        m.removed += f.removed;
        m.statuses.push(f.status);
        m.parts.push(f.body);
        m.partials.push(f.partial === true);
        m.commits += 1;
      } else byPath.set(f.path, { ...f, commits: 1, statuses: [f.status], parts: [f.body], partials: [f.partial === true] });
    }
  }
  return [...byPath.values()].map((m) => {
    // Gone by the end is "deleted", even when it was new first (Qodo PR #286 5500d99c); else new first is "new".
    const status: R1xStatus = m.statuses.at(-1) === 'deleted' ? 'deleted' : m.statuses[0] === 'new' ? 'new' : m.statuses[0]!;
    // A part never read leaves the merged diff unread too: half a history reads as the whole one.
    const body = m.parts.some((p) => p === null) ? null : m.parts.flatMap((p) => p ?? []);
    return { ...m, status, body, partial: m.partials.some(Boolean) };
  }).sort((x, y) => byCodepoint(x.path, y.path));
}

/** The r1x text for `input` (see the module comment). Deterministic: codepoint ties, whole-line cuts. */
export function renderR1x(input: R1xInput): R1xText {
  const { commits } = input;
  if (commits.length === 0) return { text: '', truncated: false, cap: null };
  const listCost = commits.reduce((n, c, i) => n + commitCost(c, i, commits.length), 0);
  if (listCost <= R1X_BUDGET * LIST_SHARE) {
    const all = commits.flatMap((c) => c.files);
    const bodies = all.map((f) => f.body);
    const room = R1X_BUDGET - listCost - markerCost(all, false);
    const truncated = bodies.reduce((n, b) => n + lineLen(b), 0) > room;
    const cap = truncated ? fairCap(bodies, R1X_BUDGET - listCost - markerCost(all, true)) : Infinity;
    const parts: string[] = [];
    commits.forEach((c, i) => {
      parts.push(commitHead(c, i, commits.length), 'Files changed:');
      for (const f of c.files) parts.push(fileLine(f));
      if (c.files.length === 0) parts.push(NONE);
      parts.push('');
      for (const f of c.files) parts.push(section(f, cap));
      parts.push('');
    });
    parts.push(...footer(input));
    return { text: parts.join('\n').trimEnd(), truncated, cap: truncated ? cap : null };
  }

  let files = mergeByPath(commits);
  const mergedLine = (f: Merged) => `- ${f.path} (${f.status}, +${f.added} -${f.removed}, in ${plural(f.commits, 'commit')})`;
  // The first change from the baseline: the overhead counts each list line as it is written, ", in N
  // commits" included, so a per-file listing stays inside the budget (it ran ~20% over).
  const overhead = (fs: readonly Merged[]) => fs.reduce((m, f) => m + mergedLine(f).length + headLine(f).length + 2, 120);
  let omitted = 0;
  if (overhead(files) > R1X_BUDGET * LIST_SHARE) {
    const byChurn = [...files].sort((x, y) => y.added + y.removed - (x.added + x.removed) || byCodepoint(x.path, y.path));
    const keep: Merged[] = [];
    for (const f of byChurn) {
      if (overhead([...keep, f]) > R1X_BUDGET * LIST_SHARE) break;
      keep.push(f);
    }
    omitted = files.length - keep.length;
    files = keep.sort((x, y) => byCodepoint(x.path, y.path));
  }
  // The "N more files" line is charged too (Qodo PR #286 cb31b072).
  const more = omitted > 0 ? `- [... ${plural(omitted, 'more file')} with smaller changes not shown]` : null;
  const cap = fairCap(files.map((f) => f.body), R1X_BUDGET - overhead(files) - markerCost(files, true) - (more === null ? 0 : more.length + 1));
  const parts = [`### All ${commits.length} commits, shown per file (hunks in commit order)`, 'Files changed:'];
  for (const f of files) parts.push(mergedLine(f));
  if (more !== null) parts.push(more);
  parts.push('');
  for (const f of files) parts.push(section(f, cap));
  parts.push('', ...footer(input));
  return { text: parts.join('\n').trimEnd(), truncated: true, cap };
}

/**
 * The paths a rendered diff names (#208's r1x renderer: `=== <path>` and `=== <path> (renamed from <old>)`
 * sections, `- <path> (<status>, +a -r[, in n commits])` file lines; git's own `diff --git a/x b/y`
 * headers too). A rename line is checked both whole and split, since a path may hold the marker text. Here, beside
 * the renderer, so the bridge's path check and the summary's name check read one list (AGENTS.md Rule 9).
 */
export function renderedPaths(rendered: string): string[] {
  const out: string[] = [];
  for (const line of rendered.split('\n')) {
    const section = /^=== (.+)$/.exec(line)?.[1];
    if (section !== undefined) {
      out.push(section);
      const renamed = /^(.+) \(renamed from (.+)\)$/.exec(section);
      if (renamed) out.push(renamed[1]!, renamed[2]!);
      continue;
    }
    const listed = /^- (.+) \([a-z]+, \+\d+ -\d+(?:, in \d+ commits?)?\)$/.exec(line)?.[1];
    if (listed !== undefined) {
      out.push(listed);
      continue;
    }
    const header = /^diff --git a\/(.+) b\/(.+)$/.exec(line);
    if (header) out.push(header[1]!, header[2]!);
  }
  return out;
}
