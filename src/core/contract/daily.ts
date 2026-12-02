// Today's mission (#205, U7): `GET /api/daily`, behind the R14 gates like every route. The day is the
// server's local date (the view never reads a clock, Rule 3); the pick is src/core/daily.ts's, kept for the
// day in `.git/commet/daily.json` so finishing it doesn't move it. Nothing here reaches snapshot.json or
// layout.json. No streak and no count of days: only whether today's is done (AGENTS.md Rule 6).
import type { DirId, FileId, Sha } from '../snapshot/types.js';

/** Why a body was picked: it is the least understood, or someone else changed it last. */
export type DailyWhy = 'foggiest' | 'changed';

/** Today's mission: a file quiz on `fileId`, counted on `home` (null: the star). */
export interface DailyPick { fileId: FileId; path: string; home: DirId | null; why: DailyWhy }

export const DAILY_API = '/api/daily';
export const DAILY_FILE = 'daily.json';

export interface DailyView {
  schemaVersion: 'daily.1';
  /** The server's local date, YYYY-MM-DD. */
  day: string;
  head: Sha;
  /** Null when every file is clear. */
  mission: DailyPick | null;
  /** Today's mission is done: its file is clear (a quiz on it passed). */
  done: boolean;
}

/**
 * `daily.json`: the day's pick, and the head it was picked at. `done` once its quiz was seen passed: it stays
 * done for that day even when a later change mists the file again (Qodo d3f136c7).
 */
export interface DailyState { schemaVersion: 'daily-state.1'; day: string; head: Sha; mission: DailyPick; done?: true }
