// Today's mission (#205, U7): one suggested file quiz a day, on your foggiest area or the one others changed
// most recently. Pure and deterministic: the same day, head and fog give the same pick, and a new day or a
// new head may give another (seeded by sha256(day, head)). The day is the server's local date, passed in;
// nothing here reads a clock, and nothing of it reaches snapshot.json or layout.json (Rule 3). No streak,
// no score: a mission done today says so, and a day without one says nothing (AGENTS.md Rule 6).
import { byCodepoint } from './canonical-json.js';
import type { DailyPick, DailyWhy } from './contract/daily.js';
import type { FogLevel } from './contract/fog.js';
import { u32 } from './hash.js';
import type { DirId, FileId } from './snapshot/types.js';

/** A day as the server's local date. */
export const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * One file as the pick sees it: where it is counted, its level, and (fogged only) the seq of its newest
 * unreviewed change by someone else, never the oldest (Qodo adf90fc9).
 */
export interface DailyFile { fileId: FileId; path: string; home: DirId | null; state: FogLevel; newestSeq: number | null }

/** A body's mastery as #210 gives it: its share understood by weight, and its "start here" order (drawn, not clear, not trivial). */
export interface DailyBody { share: number; start: readonly FileId[] }

/** How many of the least understood bodies the day's seed chooses among, so the pick moves day to day. */
export const FOGGIEST_SPREAD = 3;

/**
 * The day's mission, always the top of a body's "start here" list (#210): never a trivial or undrawn file, and
 * a body with an empty list is never a candidate (Qodo dcaaefad).
 * - `foggiest`: the FOGGIEST_SPREAD candidates with the smallest share understood, more files not yet clear
 *   first, then by id;
 * - `changed`: the candidate holding the fogged file whose newest unreviewed change is the newest of all.
 * The seed picks the kind (one in two, when a candidate has a fogged file) and which of the foggiest. Linear in
 * the files (Qodo e506c76a): one pass counts every body. Null when no body has anything left to start on.
 */
export function pickDaily(day: string, head: string, files: readonly DailyFile[], mastery: ReadonlyMap<DirId | null, DailyBody>): DailyPick | null {
  const seed = u32(`daily\0${day}\0${head}`);
  const paths = new Map<FileId, string>();
  const open = new Map<DirId | null, number>();
  let newest: DailyFile | null = null;
  for (const f of files) {
    paths.set(f.fileId, f.path);
    if (!(mastery.get(f.home)?.start.length)) continue; // nothing to start on there
    if (f.state !== 'clear') open.set(f.home, (open.get(f.home) ?? 0) + 1);
    if (f.state === 'fogged' && f.newestSeq !== null
      && (!newest || f.newestSeq > newest.newestSeq! || (f.newestSeq === newest.newestSeq && byCodepoint(f.path, newest.path) < 0))) newest = f;
  }
  const key = (h: DirId | null) => h ?? '';
  const candidates = [...mastery].filter(([home, b]) => b.start.length > 0 && b.start.some((id) => paths.has(id)) && open.has(home))
    .map(([home, b]) => ({ home, share: b.share, open: open.get(home)!, top: b.start.find((id) => paths.has(id))! }));
  if (candidates.length === 0) return null;
  const foggiest = candidates.sort((a, b) => a.share - b.share || b.open - a.open || byCodepoint(key(a.home), key(b.home))).slice(0, FOGGIEST_SPREAD);
  const why: DailyWhy = newest && seed % 2 === 1 ? 'changed' : 'foggiest';
  const body = why === 'changed' ? candidates.find((c) => c.home === newest!.home)! : foggiest[(seed >>> 1) % foggiest.length]!;
  return { fileId: body.top, path: paths.get(body.top)!, home: body.home, why };
}
