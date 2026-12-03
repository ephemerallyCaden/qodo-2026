// Fog of war (#33, R5). Pure: fogView(snapshot, chart state, path history) gives the contract's
// FogView. The snapshot keys commit files by path, and file ids are path ids, so a rename changes a
// file's id. The PathHistory (src/core/renames.ts) ties a change, or a chart, to the file it now
// belongs to. Without it, or where it can't be followed, a file errs to fogged with
// `lineage-unknown` (Rule 1).
import { byCodepoint } from '../canonical-json.js';
import type { UnseenFile } from '../contract/api.js';
import type { BodyMastery, ChartAction, ChartUnknownHead, FileFog, FogCounts, FogReason, FogView, QuizPass, StartFile } from '../contract/fog.js';
import { sha256Hex } from '../hash.js';
import { fileWeight, startHere } from '../mastery.js';
import type { PathHistory, Unrowed } from '../renames.js';
import type { Commit, CommitFile, DirId, FileEntry, FileId, PersonId, Sha, SnapshotV02 } from '../snapshot/types.js';
import { folderHome, isTestData, planetHome, type Home, type LineageCommit } from '../structure.js';
import { byEntry, type ChartEntry, type ChartState } from './chart-state.js';

export { emptyChart, parseChartAction, parseChartState, type ChartEntry, type ChartState } from './chart-state.js';

/** The snapshot's file id for a path (`f_` + sha256(path)[:12], as `commet scan` assigns it). */
export const fileIdOf = (path: string): FileId => `f_${sha256Hex(path).slice(0, 12)}`;

/** Why a commit's change isn't yours; empty when it is (a human-class commit by one of selfPersonIds). */
export function reasonsOf(c: Commit | undefined, self: ReadonlySet<PersonId>): FogReason[] {
  if (!c) return ['unknown'];
  const out: FogReason[] = [];
  const cls = c.attribution.class;
  if (cls === 'agent' || cls === 'mixed' || cls === 'unknown') out.push(cls);
  else if (!self.has(c.author)) out.push('teammate');
  if (c.attribution.selfCommittedAgentWritten) out.push('self-committed-agent-written');
  return out;
}

/**
 * Where each file is counted: its planet's DirId, or null for the star. A planet is a folder holding
 * a surface file, by planetHome, the rule #18's layout uses too (#71 C8): with no `roots` a top-level
 * folder, so `test/` never is (#23), and with roots also each root's subfolders. A matched test is a
 * moon of its target's planet. Root files, files directly inside a root, unmatched tests, tests of
 * either and test data are on the star. A surface file whose planet folder has no dirs[] entry is
 * counted on the star, not dropped. `roots` are the layout's (`source.roots`).
 */
export function homes(s: SnapshotV02, roots: readonly string[] = []): Map<FileId, DirId | null> {
  const dirIds = new Map(s.dirs.map((d) => [d.path, d.id]));
  const own = new Map(s.files.map((f) => [f.id, planetHome(f.path, roots)]));
  const planets = new Set([...own.values()].flatMap((h) => h?.path ?? []));
  const planetAt = (home: Home | null | undefined) => (home && planets.has(home.path) ? dirIds.get(home.path) ?? null : null);
  const dirById = new Map(s.dirs.map((d) => [d.id, d]));
  const homeOf = (f: FileEntry): DirId | null => {
    const mine = own.get(f.id);
    if (mine) return planetAt(mine);
    if (!f.isTest || f.testOf === null) return null;
    if (own.has(f.testOf as FileId)) return planetAt(own.get(f.testOf as FileId));
    const dir = dirById.get(f.testOf as DirId);
    return dir ? planetAt(folderHome(dir.path, roots)) : null;
  };
  return new Map(s.files.map((f) => [f.id, homeOf(f)]));
}

/**
 * Changes in `commits` (the lineage log behind a PathHistory, first entry at `firstSeq`) that the
 * snapshot's commit at that seq has no row for, on paths the scan doesn't exclude.
 */
export function unrowedChanges(s: SnapshotV02, commits: LineageCommit[], firstSeq: number, excluded: (path: string) => boolean = () => false): Unrowed[] {
  const bySeq = new Map(s.commits.map((c) => [c.seq, new Set(c.files.map((r) => r[0]))]));
  const out: Unrowed[] = [];
  commits.forEach((c, i) => {
    const rows = bySeq.get(firstSeq + i);
    // A commit missing from the snapshot is a gap, which fogBase handles.
    if (!rows) return;
    for (const ch of c.changes) if (ch.status !== 'D' && !excluded(ch.path) && !rows.has(ch.path)) out.push({ seq: firstSeq + i, path: ch.path });
  });
  return out;
}

/** One commit that touched a file under one of its names. `content`: false for a pure rename or mode change (0 lines either way). */
interface Touch { seq: number; reasons: FogReason[]; content: boolean }
/**
 * File `file` had id `id`, at `path`, in the state after each commit `from`..`to`. A name the file
 * already had before the window starts at the window's first seq minus one.
 */
interface Name { file: number; from: number; to: number; path: string }

/**
 * Everything fog needs that doesn't depend on chart state, so a chart write only re-runs fogFrom.
 * Build it once per (snapshot, history) with fogBase.
 */
export interface FogBase {
  readonly snapshot: SnapshotV02;
  /** snapshot.files sorted by id: the order of every per-file array. */
  readonly files: readonly FileEntry[];
  readonly home: ReadonlyMap<FileId, DirId | null>;
  /**
   * No usable path history: renames can't be followed, so every touch may hide older changes, and a change with no
   * row in the snapshot can't be seen at all.
   */
  readonly degraded: boolean;
  /** The window's first seq; null when it holds no commit. */
  readonly firstSeq: number | null;
  readonly seqOf: ReadonlyMap<Sha, number>;
  /** SHA for every seq a file's fog can point at (a gap in the window points at the commit after it). */
  readonly shaAt: ReadonlyMap<number, Sha>;
  readonly touches: readonly (readonly Touch[])[];
  /** Per file: seqs past which its history can't be followed. */
  readonly unknownAt: readonly (readonly number[])[];
  /** Which file carried each id, and when. */
  readonly names: ReadonlyMap<FileId, readonly Name[]>;
  /** #210 (U12): per file, its weight (fileWeight: size, content changes in the window, co-change partners). */
  readonly weights: readonly number[];
  /**
   * #210: per file, whether a "start here" list may suggest it: a file the map draws (when the layout's drawn
   * files are known) and never test data, which is counted on the star and never drawn.
   */
  readonly startable: readonly boolean[];
}

const isContent = (row: CommitFile) => row[1] + row[2] > 0;

function bySeqOf<T extends { seq: number }>(items: readonly T[]): Map<number, T[]> {
  const out = new Map<number, T[]>();
  for (const x of items) {
    const list = out.get(x.seq);
    if (list) list.push(x);
    else out.set(x.seq, [x]);
  }
  return out;
}

/**
 * Walks the window back from HEAD. Before commit `seq` is undone, byPath and curId name each file
 * as it was just after that commit, which is how a chart taken at that commit names it. `history`
 * must cover the snapshot's window; anything else counts as no history. `roots` are the content
 * roots of the layout beside the snapshot (#71), so fog counts the planets the view draws.
 */
export function fogBase(snapshot: SnapshotV02, history: PathHistory | null, roots: readonly string[] = [], drawn: ReadonlySet<FileId> | null = null): FogBase {
  const files = [...snapshot.files].sort((a, b) => byCodepoint(a.id, b.id));
  const self = new Set<PersonId>(snapshot.repo.selfPersonIds);
  const bySeq = new Map(snapshot.commits.map((c) => [c.seq, c]));
  const seqOf = new Map(snapshot.commits.map((c) => [c.sha, c.seq]));
  let [minSeq, headSeq] = [Infinity, -1];
  for (const c of snapshot.commits) [minSeq, headSeq] = [Math.min(minSeq, c.seq), Math.max(headSeq, c.seq)];
  const usable = history !== null && bySeq.get(headSeq)?.sha === snapshot.repo.head && history.from <= minSeq && history.to === headSeq;
  const renamesAt = bySeqOf(usable ? history.renames : []);
  const birthsAt = bySeqOf(usable ? history.births : []);
  const unrowedAt = bySeqOf(usable ? history.unrowed ?? [] : []);

  const shaAt = new Map<number, Sha>();
  const touches: Touch[][] = files.map(() => []);
  const unknownAt: number[][] = files.map(() => []);
  const names = new Map<FileId, Name[]>();
  const byPath = new Map(files.map((f, i) => [f.path, i]));
  const curId = files.map((f) => f.id);
  const curPath = files.map((f) => f.path);
  const nameTo = files.map(() => headSeq);
  const endName = (i: number, from: number) => {
    const list = names.get(curId[i]!) ?? [];
    list.push({ file: i, from, to: nameTo[i]!, path: curPath[i]! });
    names.set(curId[i]!, list);
  };

  let after: Sha | undefined;
  for (let seq = headSeq; seq >= minSeq; seq--) {
    const c = bySeq.get(seq);
    if (!c) {
      // A gap in the window (the date filter skipped a commit): what it changed isn't known.
      shaAt.set(seq, after!);
      for (const i of byPath.values()) unknownAt[i]!.push(seq);
    } else {
      shaAt.set(seq, (after = c.sha));
      const reasons = reasonsOf(c, self);
      for (const row of c.files) {
        const i = byPath.get(row[0]);
        if (i === undefined) continue; // a path no file at HEAD had after this commit
        touches[i]!.push({ seq, reasons, content: isContent(row) });
        // Without history any touch may be a rename hiding older changes.
        if (!usable) unknownAt[i]!.push(seq);
      }
      // What a change without a row did isn't visible, so it counts as a content change.
      for (const u of unrowedAt.get(seq) ?? []) {
        const i = byPath.get(u.path);
        if (i !== undefined) touches[i]!.push({ seq, reasons, content: true });
      }
    }
    // Undo the commit: a birth ends a file's history, a rename moves it back to its old name.
    for (const b of birthsAt.get(seq) ?? []) {
      const i = byPath.get(b.path);
      if (i === undefined) continue;
      byPath.delete(b.path);
      endName(i, seq);
      if (b.unsure) unknownAt[i]!.push(seq);
    }
    const moves: [from: string, file: number][] = [];
    for (const r of renamesAt.get(seq) ?? []) {
      const i = byPath.get(r.to);
      if (i === undefined) continue;
      byPath.delete(r.to);
      endName(i, seq);
      moves.push([r.from, i]);
    }
    for (const [from, i] of moves) {
      const j = byPath.get(from);
      if (j !== undefined) {
        // Two files claim one old name (inconsistent history): neither can be followed past here.
        unknownAt[i]!.push(seq);
        unknownAt[j]!.push(seq);
        byPath.delete(from);
        endName(j, seq);
        continue;
      }
      byPath.set(from, i);
      curId[i] = fileIdOf(from);
      curPath[i] = from;
      nameTo[i] = seq - 1;
    }
  }
  // Still here after undoing the window's first commit: the file had this name before the window too.
  for (const i of byPath.values()) endName(i, minSeq - 1);
  return { snapshot, files, home: homes(snapshot, roots), degraded: !usable, firstSeq: headSeq < 0 ? null : minSeq, seqOf, shaAt, touches, unknownAt, names,
    weights: weightsOf(snapshot, files),
    startable: files.map((f) => !isTestData(f.path) && (drawn === null || drawn.has(f.id))) };
}

/**
 * #210 (U12): each file's weight from the snapshot alone (Rule 3: a rename history that can't be read
 * never changes it, Qodo 17d3f38b): its lines at HEAD, the window's commits whose row changed its content
 * under its path at HEAD (a change under an older name isn't counted) and its co-change partners at HEAD
 * (#211, renames followed by the scan; none in a snapshot from before it).
 */
function weightsOf(snapshot: SnapshotV02, files: readonly FileEntry[]): number[] {
  const partners = new Map<FileId, Set<FileId>>();
  const link = (a: FileId, b: FileId) => { const s = partners.get(a); if (s) s.add(b); else partners.set(a, new Set([b])); };
  for (const p of snapshot.cochange?.pairs ?? []) { link(p.a, p.b); link(p.b, p.a); }
  const at = new Map(files.map((f, i) => [f.path, i]));
  const changed = files.map(() => new Set<number>());
  for (const c of snapshot.commits) {
    for (const row of c.files) {
      const i = at.get(row[0]);
      if (i !== undefined && isContent(row)) changed[i]!.add(c.seq);
    }
  }
  return files.map((f, i) => fileWeight({ path: f.path, loc: f.loc, changes: changed[i]!.size, links: partners.get(f.id)?.size ?? 0 }));
}

/** The HEAD file a chart entry reviewed and the entry's seq; null when it can't be placed in the window. */
function place(base: FogBase, e: ChartEntry): { file: number; seq: number } | null {
  const seq = base.seqOf.get(e.at);
  if (seq === undefined) return null; // before the window or off HEAD's first-parent line: reviews nothing in it
  const name = base.names.get(e.fileId)?.find((n) => n.from <= seq && seq <= n.to);
  return name ? { file: name.file, seq } : null;
}

/** The id at HEAD of the file a chart entry reviewed, or null when it can't be placed (see place). */
export function chartedFileId(base: FogBase, e: ChartEntry): FileId | null {
  const p = place(base, e);
  return p ? base.files[p.file]!.id : null;
}

/**
 * One file's level (#201). `through` is the seq it's reviewed through (charts, baseline and quizzes;
 * -1: nothing yet) and `cleared` the seq of its latest quiz pass placed in the window (-1: none).
 * - History that can't be followed past `through` (a window gap, an unsure birth, a name two files
 *   claim) fogs it with `lineage-unknown` whatever else holds: no chart or quiz can be tied to the
 *   file across it (Rule 1).
 * - With a quiz pass: clear while no content change (anyone's, yours too, AC3) and no history it can't
 *   follow came after it, else haze, never fogged: the change re-hazes it until a quiz on it clears it
 *   again (U2). Lost history that a later chart or baseline covers is seen, not understood (Rule 1).
 * - Without one: fogged while a content change that isn't yours is newer than `through`, else haze.
 * - Without usable lineage, "no change in the window" isn't evidence (a change can hide behind a rename, or have no
 *   row), so a file with no review record at all (`through` -1) is fogged `lineage-unknown` from the window's start,
 *   never haze (#414, Rule 1).
 */
function fileFog(base: FogBase, i: number, through: number, cleared: number): FileFog {
  const fileId = base.files[i]!.id;
  const why = new Set<FogReason>();
  let since = Infinity;
  const fog = (seq: number, reasons: FogReason[]) => {
    for (const r of reasons) why.add(r);
    since = Math.min(since, seq);
  };
  let lost = false;
  let lostSinceClear = false;
  for (const seq of base.unknownAt[i]!) {
    if (seq > cleared) lostSinceClear = true;
    if (seq > through) {
      fog(seq, ['lineage-unknown']);
      lost = true;
    }
  }
  let changedSinceClear = false;
  for (const x of base.touches[i]!) {
    if (!x.content) continue;
    if (x.seq > cleared) changedSinceClear = true;
    if (x.reasons.length > 0 && x.seq > through) fog(x.seq, x.reasons);
  }
  if (base.degraded && through < 0 && why.size === 0 && base.firstSeq !== null) {
    fog(base.firstSeq, ['lineage-unknown']);
    lost = true;
  }
  if (!lost && cleared >= 0) return { fileId, state: changedSinceClear || lostSinceClear ? 'haze' : 'clear', reasons: [], since: null };
  if (why.size === 0) return { fileId, state: 'haze', reasons: [], since: null };
  return { fileId, state: 'fogged', reasons: [...why].sort(byCodepoint), since: base.shaAt.get(since)! };
}

interface Reviewed {
  baseline: { sha: Sha; seq: number } | null;
  /** Per file: the seq it's reviewed through by its charts, quizzes or the baseline (-1: nothing yet). */
  reviewed: number[];
  /** Per file: the seq of its latest quiz pass placed in the window (-1: none). */
  cleared: number[];
  /** Whether any chart or quiz entry is placed at a file in the window. */
  charted: boolean;
}

/** The latest baseline in the window, and per file what it's reviewed through and cleared at. */
function reviewedThrough(base: FogBase, chart: ChartState): Reviewed {
  let baseline: { sha: Sha; seq: number } | null = null;
  for (const sha of chart.baselines) {
    const seq = base.seqOf.get(sha);
    if (seq !== undefined && seq > (baseline?.seq ?? -1)) baseline = { sha, seq };
  }
  const reviewed = base.files.map(() => baseline?.seq ?? -1);
  const cleared = base.files.map(() => -1);
  let charted = false;
  for (const e of chart.charts) {
    const p = place(base, e);
    if (!p) continue;
    reviewed[p.file] = Math.max(reviewed[p.file]!, p.seq);
    charted = true;
  }
  for (const e of chart.clears) {
    const p = place(base, e);
    if (!p) continue;
    // A passed quiz reviewed the file as of `at` too, so it covers what a chart there would.
    reviewed[p.file] = Math.max(reviewed[p.file]!, p.seq);
    cleared[p.file] = Math.max(cleared[p.file]!, p.seq);
    charted = true;
  }
  return { baseline, reviewed, cleared, charted };
}

/** Per file of `base.files`, the seq it is reviewed through by its charts, quizzes or the baseline (-1: nothing yet), for #211's missing-pair flags. */
export const reviewedSeqs = (base: FogBase, chart: ChartState): readonly number[] => reviewedThrough(base, chart).reviewed;

/** The fog view for `chart` on a prepared base. */
export function fogFrom(base: FogBase, chart: ChartState): FogView {
  const { baseline, reviewed, cleared, charted } = reviewedThrough(base, chart);
  const files = base.files.map((_, i) => fileFog(base, i, reviewed[i]!, cleared[i]!));
  /** A body's counts, and (#210) its weights and the files it ranks for "start here". */
  interface Body { counts: FogCounts; weight: number; clearWeight: number; files: StartFile[] }
  const zero = (): Body => ({ counts: { total: 0, fogged: 0, haze: 0, clear: 0 }, weight: 0, clearWeight: 0, files: [] });
  const planets = new Map<DirId, Body>();
  for (const id of base.home.values()) if (id !== null && !planets.has(id)) planets.set(id, zero());
  const star = zero();
  files.forEach((f, i) => {
    const id = base.home.get(f.fileId);
    const body = id ? planets.get(id)! : star;
    const weight = base.weights[i]!;
    body.counts.total++;
    body.counts[f.state]++;
    body.weight += weight;
    if (f.state === 'clear') body.clearWeight += weight;
    else if (base.startable[i]) body.files.push({ fileId: f.fileId, path: base.files[i]!.path, state: f.state, weight });
  });
  const mastery = (b: Body): BodyMastery => ({ weight: b.weight, clearWeight: b.clearWeight, start: startHere(b.files) });
  const sorted = [...planets].sort((a, b) => byCodepoint(a[0], b[0]));
  return {
    schemaVersion: 'fog.2',
    head: base.snapshot.repo.head,
    baseline: baseline?.sha ?? null,
    charted,
    files,
    planets: sorted.map(([dirId, b]) => ({ dirId, ...b.counts })),
    star: star.counts,
    mastery: {
      files: files.map((f, i) => ({ fileId: f.fileId, weight: base.weights[i]! })),
      planets: sorted.map(([dirId, b]) => ({ dirId, ...mastery(b) })),
      star: mastery(star),
    },
  };
}

/**
 * The fog view (contract `fog.2`, #201). A file is fogged while any change to it since its last
 * chart (or the baseline) isn't yours: agent, mixed, teammate, unknown, or committed by you but
 * written by an agent. Only content changes count, so a pure rename never fogs. Otherwise it is haze
 * (seen), or clear (understood) when a quiz on its current content was passed. `history` is the
 * PathHistory for the snapshot's window, or null when it couldn't be read.
 */
export const fogView = (snapshot: SnapshotV02, chart: ChartState, history: PathHistory | null, roots: readonly string[] = []): FogView =>
  fogFrom(fogBase(snapshot, history, roots), chart);

/**
 * Where a file's unseen diff starts (#75): the first-parent parent of its oldest unseen change. That
 * is the snapshot's commit just below the change (`{ sha }`), or, below the window's first commit,
 * that commit's parent, which the snapshot doesn't hold (`{ parentOf }`; there is none at the root).
 * Never `since^`: for a window gap `since` is the commit after the gap, so its parent would leave the
 * gap's own change out.
 */
export type RangeStart = { sha: Sha } | { parentOf: Sha };

/**
 * One file's unseen range, from the server's own fog (never the client's): GET /api/diff diffs
 * `start..head` over `path`, plus `oldPath`, the path the file had at `start` when that differs (a
 * rename inside the range; null when it's the same or the file didn't exist yet). `since` and
 * `start` are null when nothing is unseen.
 */
export interface UnseenRange { path: string; oldPath: string | null; since: Sha | null; start: RangeStart | null }

/** The unseen range of the file `fileId` names at HEAD, or null when no file at HEAD has that id. */
export function unseenRange(base: FogBase, chart: ChartState, fileId: FileId): UnseenRange | null {
  const i = base.files.findIndex((f) => f.id === fileId);
  if (i < 0) return null;
  const path = base.files[i]!.path;
  const r = reviewedThrough(base, chart);
  const { since } = fileFog(base, i, r.reviewed[i]!, r.cleared[i]!);
  if (since === null) return { path, oldPath: null, since: null, start: null };
  // For a gap, `since` is the commit just above it (shaAt), with only gaps between: the latest commit
  // below `since` is the latest below the gap too.
  const sinceSeq = base.seqOf.get(since)!;
  let below: Commit | null = null;
  let first: Commit | null = null;
  for (const c of base.snapshot.commits) {
    if (c.seq < sinceSeq && c.seq > (below?.seq ?? -Infinity)) below = c;
    if (c.seq < (first?.seq ?? Infinity)) first = c;
  }
  // A fogged file has a change in the window, so the window has a first commit.
  const [start, startSeq]: [RangeStart, number] = below ? [{ sha: below.sha }, below.seq] : [{ parentOf: first!.sha }, first!.seq - 1];
  const n = [...base.names.values()].flat().find((x) => x.file === i && x.from <= startSeq && startSeq <= x.to);
  // An old path another file now holds isn't diffed: git would show that file's change too. Without it
  // the file shows whole, as added: more than unseen, never less (PR #108 r1 #12).
  const taken = n !== undefined && base.files.some((f) => f.path === n.path);
  return { path, oldPath: n && n.path !== path && !taken ? n.path : null, since, start };
}

/**
 * GET /api/unseen (#75): every fogged file counted on planet `home` (null: the star), surface overflow
 * included, with its path, sorted by path. Null when the base has no such planet.
 */
export function unseenFiles(base: FogBase, chart: ChartState, home: DirId | null): UnseenFile[] | null {
  if (home !== null && ![...base.home.values()].includes(home)) return null;
  const { reviewed, cleared } = reviewedThrough(base, chart);
  const out: UnseenFile[] = [];
  base.files.forEach((f, i) => {
    if ((base.home.get(f.id) ?? null) !== home) return;
    const fog = fileFog(base, i, reviewed[i]!, cleared[i]!);
    if (fog.state === 'fogged') out.push({ fileId: f.id, path: f.path, since: fog.since!, reasons: fog.reasons });
  });
  return out.sort((a, b) => byCodepoint(a.path, b.path));
}

export type ChartApplied = { ok: true; chart: ChartState } | ChartUnknownHead | { ok: false; error: string; head?: undefined };

/**
 * Applies one ChartAction (the only write vocabulary). Everything is recorded at `action.at`, the
 * head the user saw (#58), so it never covers a change newer than what they were shown: no check
 * against the current head is needed. `at` must be a commit this snapshot's window knows, else
 * `unknown-head`. `chart` records the file's id as of `at` (it must lead to a file at HEAD) and drops
 * older charts of the same file, which the new one covers. `baseline` pushes `at`; `baseline-undo`
 * pops the last baseline and touches nothing else.
 */
export function applyChartAction(base: FogBase, chart: ChartState, action: ChartAction): ChartApplied {
  if (!base.seqOf.has(action.at)) return { ok: false, error: 'unknown-head', head: base.snapshot.repo.head };
  if (action.kind === 'baseline') return { ok: true, chart: { ...chart, baselines: [...chart.baselines, action.at] } };
  if (action.kind === 'baseline-undo') {
    if (chart.baselines.length === 0) return { ok: false, error: 'no baseline to undo' };
    return { ok: true, chart: { ...chart, baselines: chart.baselines.slice(0, -1) } };
  }
  const charts = withEntry(base, chart.charts, { fileId: action.fileId, at: action.at });
  return charts ? { ok: true, chart: { ...chart, charts } } : { ok: false, error: 'no such file at that head' };
}

/**
 * `list` with `entry` in, dropping older entries of the same file, which the new one covers. Null
 * when `entry` doesn't lead to a file at HEAD.
 */
function withEntry(base: FogBase, list: readonly ChartEntry[], entry: ChartEntry): ChartEntry[] | null {
  const mine = place(base, entry);
  if (!mine) return null;
  const kept = list.filter((e) => {
    if (byEntry(e, entry) === 0) return false;
    const p = place(base, e);
    return !p || p.file !== mine.file || p.seq > mine.seq;
  });
  return [...kept, entry].sort(byEntry);
}

/**
 * Records a passed quiz (#201): the file `pass.fileId` names as of `pass.at` is understood as of that
 * commit, so it is clear until its content changes again (then haze). Recorded at `at` like a chart
 * (#58), so it never covers a change the quiz didn't ask about. Not a ChartAction: only the quiz
 * (#203) calls it, after checking the answers (AGENTS.md Rule 6). `at` must be a commit this window
 * knows, else `unknown-head`; the file must lead to one at HEAD.
 */
export function applyQuizPass(base: FogBase, chart: ChartState, pass: QuizPass): ChartApplied {
  if (!base.seqOf.has(pass.at)) return { ok: false, error: 'unknown-head', head: base.snapshot.repo.head };
  const clears = withEntry(base, chart.clears, { fileId: pass.fileId, at: pass.at });
  return clears ? { ok: true, chart: { ...chart, clears } } : { ok: false, error: 'no such file at that head' };
}

/** What changed in a file since its latest quiz pass (#203, U2): diff `base..head` over `path`, plus `oldPath` as in UnseenRange. */
export interface ChangeSinceClear { path: string; oldPath: string | null; base: Sha }

/**
 * The change quiz's range (#203, U2): for a file that was cleared and has since dropped back to haze, the
 * commit of its latest quiz pass and its path there. Null when no file at HEAD has that id, it was never
 * cleared in the window, it is still clear (nothing changed), or it is fogged (a change nobody reviewed
 * comes first: review, then a quiz on the whole file).
 */
export function changeSinceClear(base: FogBase, chart: ChartState, fileId: FileId): ChangeSinceClear | null {
  const i = base.files.findIndex((f) => f.id === fileId);
  if (i < 0) return null;
  const r = reviewedThrough(base, chart);
  const cleared = r.cleared[i]!;
  if (cleared < 0 || fileFog(base, i, r.reviewed[i]!, cleared).state !== 'haze') return null;
  const path = base.files[i]!.path;
  const n = [...base.names.values()].flat().find((x) => x.file === i && x.from <= cleared && cleared <= x.to);
  const taken = n !== undefined && base.files.some((f) => f.path === n.path);
  return { path, oldPath: n && n.path !== path && !taken ? n.path : null, base: base.shaAt.get(cleared)! };
}
