// Today's mission (#205, U7): one suggested file quiz a day, on your foggiest area or the one others changed
// most recently. Pure and deterministic: the same day, head and fog give the same pick, and a new day or a
// new head may give another (seeded by sha256(day, head)). The day is the server's local date, passed in;
// nothing here reads a clock, and nothing of it reaches snapshot.json or layout.json (Rule 3). No streak,
// no score: a mission done today says so, and a day without one says nothing (AGENTS.md Rule 6).
import { byCodepoint } from './canonical-json.js';
import type { FogLevel } from './contract/fog.js';
import { u32 } from './hash.js';
import type { DirId, FileId } from './snapshot/types.js';

/** A day as the server's local date. */
export const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** One file as the pick sees it: where it is counted, its level, and the seq of its oldest unreviewed change (fogged only). */
export interface DailyFile { fileId: FileId; path: string; home: DirId | null; state: FogLevel; sinceSeq: number | null }

/** Why a body was picked: it is the least understood, or someone else changed it last. */
export type DailyWhy = 'foggiest' | 'changed';

export interface DailyPick { fileId: FileId; path: string; home: DirId | null; why: DailyWhy }

/** How many of the least understood bodies the day's seed chooses among, so the pick moves day to day. */
export const FOGGIEST_SPREAD = 3;

/**
 * The day's mission. Bodies (planets, and the star as `null`) with a file not yet clear are candidates:
 * - `foggiest`: the FOGGIEST_SPREAD with the smallest share understood (clear ÷ files; `mastery` instead
 *   when given, #210's clear weight ÷ weight), more files not clear first, then by id;
 * - `changed`: the body of the fogged file whose unreviewed change is newest.
 * The seed picks the kind (one in two, when anything is fogged) and which of the foggiest. Within the body,
 * the file is the top of its "start here" order when given (#210), else fogged before misted, then by path.
 * Null when every file is clear.
 */
export function pickDaily(day: string, head: string, files: readonly DailyFile[],
  mastery?: ReadonlyMap<DirId | null, { share: number; start: readonly FileId[] }>): DailyPick | null {
  const seed = u32(`daily\0${day}\0${head}`);
  const bodies = new Map<DirId | null, DailyFile[]>();
  for (const f of files) bodies.set(f.home, [...(bodies.get(f.home) ?? []), f]);
  const open = [...bodies].filter(([, fs]) => fs.some((f) => f.state !== 'clear'));
  if (open.length === 0) return null;
  const share = (home: DirId | null, fs: readonly DailyFile[]) => mastery?.get(home)?.share ?? fs.filter((f) => f.state === 'clear').length / fs.length;
  const key = (h: DirId | null) => h ?? '';
  const foggiest = [...open].sort(([a, x], [b, y]) => share(a, x) - share(b, y)
    || y.filter((f) => f.state !== 'clear').length - x.filter((f) => f.state !== 'clear').length || byCodepoint(key(a), key(b))).slice(0, FOGGIEST_SPREAD);
  let newest: DailyFile | null = null;
  for (const f of files) {
    if (f.state !== 'fogged' || f.sinceSeq === null) continue;
    if (!newest || f.sinceSeq > newest.sinceSeq! || (f.sinceSeq === newest.sinceSeq && byCodepoint(f.path, newest.path) < 0)) newest = f;
  }
  const why: DailyWhy = newest && seed % 2 === 1 ? 'changed' : 'foggiest';
  const home = why === 'changed' ? newest!.home : foggiest[(seed >>> 1) % foggiest.length]![0];
  const mine = bodies.get(home)!.filter((f) => f.state !== 'clear');
  const start = mastery?.get(home)?.start.map((id) => mine.find((f) => f.fileId === id)).find((f) => f !== undefined);
  const rank: Record<FogLevel, number> = { fogged: 0, haze: 1, clear: 2 };
  const file = start ?? [...mine].sort((a, b) => rank[a.state] - rank[b.state] || byCodepoint(a.path, b.path))[0]!;
  return { fileId: file.fileId, path: file.path, home, why };
}
