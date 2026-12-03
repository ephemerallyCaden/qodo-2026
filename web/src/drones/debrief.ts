// The agent debrief (#213, U15): a mission on what one of your own agent sessions changed, started from its
// drone's panel or from a one-time notice when a new session appears. Pure: no DOM. Only real sessions of
// yours are debriefable: never an inferred pseudo-session (AGENTS.md Rule 6), and teammates have no drones
// (their agent logs never reach this machine, R6). The questions, the grading and what a pass clears are the
// server's (src/server/quiz.ts startDebrief), as for every mission.
import type { DroneSession } from '../../../src/core/contract/drones.js';
import type { FogView } from '../../../src/core/contract/fog.js';
import type { FileId } from '../../../src/core/snapshot/types.js';
import type { MissionTarget } from '../mission/text.js';
import { plain, utc } from './select.js';

export const DEBRIEF_BUTTON = 'quiz me on what this session changed';
/** The mark a debriefed session's panel row and label carry (the label only once every file is clear). */
export const DEBRIEFED = 'debriefed';

/** Whether a session can be debriefed: a real session (never inferred) with files at HEAD (a placed drone). */
export const debriefable = (s: Pick<DroneSession, 'inferred' | 'home'>): boolean => !s.inferred && s.home !== null;

/** The mission for a session: "Debrief: claude-code session on src/core, ended 2026-12-02 14:40:00 UTC". */
export function debriefTarget(s: DroneSession, homeName: string): Extract<MissionTarget, { mode: 'debrief' }> {
  return { mode: 'debrief', session: s.key, title: `${plain(s.tool, 24)} session on ${plain(homeName, 60)}, ended ${utc(s.endedAt)}` };
}

/**
 * What a session's mark says, from the fog alone (Rule 1: no reassuring mark without evidence): "debriefed" once
 * every file it edited at HEAD is clear (a quiz passed on this version of each); after a debrief of it that
 * cleared only some (`cleared`, the server's answer), how many of those are still clear of its files; else
 * nothing. Its files unknown, an empty list, no fog or a file the fog doesn't list prove nothing. A file cleared
 * at the session's newest commit and changed by a later one is not clear at HEAD, so it never counts (Qodo cd19b254).
 */
export type DebriefMark = { kind: 'debriefed' } | { kind: 'partly'; cleared: number; total: number } | null;

export function debriefMark(files: readonly FileId[] | null, cleared: ReadonlySet<FileId> | null, fog: Pick<FogView, 'files'> | null): DebriefMark {
  if (!files || files.length === 0 || !fog) return null;
  const level = new Map(fog.files.map((f) => [f.fileId, f.state]));
  const clear = files.filter((id) => level.get(id) === 'clear');
  if (clear.length === files.length) return { kind: 'debriefed' };
  const still = cleared ? clear.filter((id) => cleared.has(id)).length : 0;
  return still > 0 ? { kind: 'partly', cleared: still, total: files.length } : null;
}

/** The panel's line for a mark (Qodo 06a6df48: never more than it is), or null for none. */
export function markText(m: DebriefMark): string | null {
  if (m === null) return null;
  if (m.kind === 'debriefed') return `${DEBRIEFED}: what it changed has been quizzed and cleared`;
  return `${DEBRIEFED}: ${m.cleared} of ${m.total} ${m.total === 1 ? 'file' : 'files'} cleared`;
}

/**
 * Which session the notice offers after a drone refresh, or null. `seen` holds every session key this visit
 * has drawn before (the first load fills it and offers nothing: those sessions aren't new); a session is new
 * once, offered at most once, and only when it's debriefable. The newest-ended new one wins (ties by key).
 */
export function noticeFor(sessions: readonly DroneSession[], seen: ReadonlySet<string> | null): DroneSession | null {
  if (seen === null) return null;
  const fresh = sessions.filter((s) => !seen.has(s.key) && debriefable(s));
  fresh.sort((a, b) => (a.endedAt < b.endedAt ? 1 : a.endedAt > b.endedAt ? -1 : a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return fresh[0] ?? null;
}

/** What the notice waits out: an open mission (it never interrupts one), the help legend or a tour card (it never covers them). */
export interface NoticeBlockers { missionOpen: boolean; helpOpen: boolean; tourOpen: boolean }

/** Whether the notice may show now: only while nothing it waits out is open. */
export const noticeAllowed = (o: NoticeBlockers): boolean => !o.missionOpen && !o.helpOpen && !o.tourOpen;

/** The notice's words: what's new and where, and what pressing it does. */
export function noticeText(s: DroneSession, homeName: string): string {
  return `A new ${plain(s.tool, 24)} session changed files on ${plain(homeName, 60)}. Debrief it: a short quiz on what it changed.`;
}
