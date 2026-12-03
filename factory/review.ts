// Deciding whether a PR's head commit has a finished review (R6). Every function here fails
// closed: anything unreadable, truncated, missing or on another commit is "pending", never clean
// (AGENTS.md "Working with Qodo": a skipped or missing review looks like a clean one).

export const shortSha = (sha: string) => sha.slice(0, 7);

export interface ReviewRun {
  run_id?: number;
  commit_sha: string;
  started_at?: string;
  status: string;
  review_effort?: string;
}

export interface Finding {
  id: string;
  title?: string;
  description?: string;
  action_level?: string;
  category?: string;
  attribution_status?: string;
  /** The commit the finding was raised on. */
  git_sha?: string;
  dismiss_reason?: string | null;
  location?: { file_path?: string; start_line?: number; end_line?: number };
  evidence?: { explanation?: string };
}

export interface QodoOutput {
  runs: ReviewRun[];
  findings: Finding[];
  truncated: boolean;
}

/** The first JSON object in `text` (qodo prints a `trace …` line after it). */
export function firstJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

export function hasTruncation(v: unknown, depth = 0): boolean {
  if (!v || typeof v !== 'object' || depth > 4) return false;
  for (const [k, x] of Object.entries(v)) {
    if (k === 'qar_operation_result_truncated' && x) return true;
    if (hasTruncation(x, depth + 1)) return true;
  }
  return false;
}

/** Parses `qodo read pr-review-session findings --extended --json`; null if it isn't that shape. */
/** Qodo's ids are UUIDs; anything else that isn't one plain token makes the whole read unreadable, never clean. */
export const FINDING_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export function parseQodo(stdout: string): QodoOutput | null {
  const o = firstJson(stdout);
  if (!o || typeof o !== 'object') return null;
  const { review_runs: runs, findings } = o as { review_runs?: unknown; findings?: unknown };
  if (!Array.isArray(runs) || !Array.isArray(findings)) return null;
  const okRun = (r: unknown): r is ReviewRun =>
    !!r && typeof (r as ReviewRun).commit_sha === 'string' && typeof (r as ReviewRun).status === 'string';
  // A plain token only (Qodo PR #239 5dac6bb5): the id goes into the fix prompt outside the data fence.
  const okFinding = (f: unknown): f is Finding => !!f && typeof (f as Finding).id === 'string' && FINDING_ID.test((f as Finding).id);
  if (!runs.every(okRun) || !findings.every(okFinding)) return null;
  return { runs, findings, truncated: hasTruncation(o) };
}

/**
 * Open = neither implemented nor dismissed (by status or reason; a dismissal needs no reason).
 * That covers the statuses seen so far (pending, partial_implementation, not_implemented,
 * focus_areas_edited) and treats any new status as open too.
 */
export const isOpen = (f: Finding) =>
  f.dismiss_reason == null && f.attribution_status !== 'implemented' && f.attribution_status !== 'dismissed';
/**
 * AGENTS.md "Definition of done": action_required = High and remediation_recommended = Medium
 * must both be settled; informational (Low) never blocks and is listed for the human.
 */
export const isHigh = (f: Finding) => f.action_level === 'action_required';
export const isBlocking = (f: Finding) => isOpen(f) && (isHigh(f) || f.action_level === 'remediation_recommended');
const LEVELS = new Set(['action_required', 'remediation_recommended', 'informational']);
/** Distinct levels of open findings outside our mapping ("(none)" if missing); AGENTS.md: stop and ask the human. */
export const unknownLevels = (fs: Finding[]) =>
  [...new Set(fs.filter(isOpen).map((f) => f.action_level ?? '(none)').filter((l) => !LEVELS.has(l)))];

/** The reviewed-commit marker Qodo hides in its "Code Review by Qodo" comment; the last one wins. */
export function qodoMarker(commentBodies: string, slug: string): string | null {
  const esc = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<!-- https://github\\.com/${esc}/commit/([0-9a-f]{40}) -->`, 'g');
  let last: string | null = null;
  for (const m of commentBodies.matchAll(re)) last = m[1]!;
  return last;
}

/**
 * Qodo's Merge Risk tier ("Low", "Medium", "High"…) from the bodies of its PR comments, the last
 * one shown (`<summary>Merge Risk <code>🟡 Medium</code></summary>`), or null. A minimal read: the
 * one place to swap for a fuller gate (factory/gate.ts) later.
 */
export function qodoMergeRisk(commentBodies: string): string | null {
  let last: string | null = null;
  for (const m of commentBodies.matchAll(/<summary>\s*Merge Risk\s*<code>([^<]{1,40})<\/code>/gi)) {
    const words = m[1]!.replace(/[^A-Za-z -]/g, ' ').replace(/\s+/g, ' ').trim();
    if (words) last = words;
  }
  return last;
}

export type QodoState =
  | { kind: 'pending'; why: string; ids?: string[] }
  | { kind: 'skipped'; run: ReviewRun }
  | { kind: 'complete'; run: ReviewRun; findings: Finding[] };

/**
 * Done when, for the head commit: the latest run completed and wasn't skipped, the output isn't
 * truncated, the comment marker names the head, and the finding ids match the previous poll's
 * on a poll at least `settleMs` after the run started (findings land after the marker moves).
 * `prevIds` are the ids from the previous poll if that poll was complete on this head, else null.
 */
export function qodoState(
  q: QodoOutput | null, head: string, marker: string | null, prevIds: string[] | null,
  nowMs: number, firstSeenMs: number, settleMs: number,
): QodoState {
  if (!q) return { kind: 'pending', why: 'qodo output unreadable' };
  const onHead = q.runs.filter((r) => r.commit_sha === head);
  if (!onHead.length) return { kind: 'pending', why: 'no review run on head yet' };
  // Order by started_at; a run without a usable one can't be placed. The newest run (an undated one
  // counting as newest, an unfinished one winning a tie) says whether the review was skipped. The
  // review is the newest completed run, and it counts only if every unfinished run on the head is
  // shown older than it, both dated (Qodo PR #93 6475fa12, PR #417 1fbe938e): an undated pending run
  // never loses to a completed one, nor a dated pending run to an undated completed one.
  const at = (r: ReviewRun) => {
    const t = Date.parse(r.started_at ?? '');
    return Number.isFinite(t) ? t : null;
  };
  const rank = (r: ReviewRun) => at(r) ?? Infinity;
  const newest = (rs: ReviewRun[]) => {
    const top = Math.max(...rs.map(rank));
    const tied = rs.filter((r) => rank(r) === top);
    return tied.find((r) => r.status !== 'completed') ?? tied[0]!;
  };
  const latest = newest(onHead);
  if (latest.review_effort === 'skip') return { kind: 'skipped', run: latest };
  const done = onHead.filter((r) => r.status === 'completed');
  if (!done.length) return { kind: 'pending', why: `run status ${latest.status}` };
  const run = newest(done);
  const older = (u: ReviewRun) => at(u) !== null && at(run) !== null && at(u)! < at(run)!;
  const open = onHead.find((r) => r.status !== 'completed' && !older(r));
  if (open) return { kind: 'pending', why: `run status ${open.status}` };
  if (q.truncated) return { kind: 'pending', why: 'qodo output truncated' };
  if (marker !== head) return { kind: 'pending', why: `comment marker on ${marker ? shortSha(marker) : 'none'}` };
  const ids = q.findings.map((f) => f.id).sort();
  const started = Date.parse(run.started_at ?? '');
  const since = Number.isFinite(started) ? started : firstSeenMs;
  if (nowMs - since < settleMs) return { kind: 'pending', why: 'settling', ids };
  if (!prevIds || prevIds.join(',') !== ids.join(',')) return { kind: 'pending', why: 'finding ids not yet stable', ids };
  return { kind: 'complete', run, findings: q.findings };
}

export interface CheckRun {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
}

export type CiState =
  | { kind: 'pending'; why: string }
  | { kind: 'complete'; runs: CheckRun[]; failed: CheckRun[] };

/** Conclusions GitHub's required status checks accept as passing. */
const PASSING = new Set(['success', 'neutral', 'skipped']);

type CheckRunsPage = { check_runs?: unknown; total_count?: unknown };

/** The pages of `gh api --paginate --slurp` (an array), or one page; null if unreadable. */
function checkRunPages(text: string): CheckRunsPage[] | null {
  try {
    const v = JSON.parse(text) as unknown;
    const pages = (Array.isArray(v) ? v : [v]) as CheckRunsPage[];
    return pages.every((p) => !!p && typeof p === 'object' && Array.isArray(p.check_runs)) ? pages : null;
  } catch {
    const o = firstJson(text) as CheckRunsPage | null;
    return o && Array.isArray(o.check_runs) ? [o] : null;
  }
}

/**
 * CI is clean when every check run on the head completed and passed, across every page (Qodo
 * PR #93 34599baa: a PR with over 100 runs never finished). Zero runs, or fewer distinct runs
 * than the API's `total_count`, is pending: an unseen run is not a passing one.
 */
export function ciState(checkRunsJson: string): CiState {
  const pages = checkRunPages(checkRunsJson);
  if (!pages) return { kind: 'pending', why: 'check runs unreadable' };
  const byId = new Map<number, CheckRun>();
  for (const r of pages.flatMap((p) => p.check_runs as CheckRun[])) byId.set(r.id, r);
  const runs = [...byId.values()];
  const total = Math.max(0, ...pages.map((p) => (typeof p.total_count === 'number' ? p.total_count : 0)));
  if (!runs.length) return { kind: 'pending', why: 'no check runs yet' };
  if (total > runs.length) return { kind: 'pending', why: `only ${runs.length} of ${total} check runs visible` };
  const open = runs.filter((r) => r.status !== 'completed');
  if (open.length) return { kind: 'pending', why: `${open.length} check run(s) ${open[0]!.status}` };
  return { kind: 'complete', runs, failed: runs.filter((r) => !PASSING.has(r.conclusion ?? '')) };
}
