// Incident drills (#206, U6): the routes. The agent plants a small bug in a copy of one file (bridge kind
// `drill`, docs/contracts/agent-bridge.md §5); the server keeps that copy in memory only, never in the repo.
// The user reads a symptom and an error, then points at the planet, the file and the line. Each step has one
// optional hint; "hints used" is shown during the drill and never stored, and nothing is timed or scored
// (CONSTITUTION principle 2: no per-person scores). Finding the line clears the file's fog through the
// quiz module's pass (src/server/quiz.ts, the one writer of quiz passes).
import type { AgentDrill, AgentNotFound, AgentUnavailable, NotSendable } from './agent.js';
import type { ChartUnknownHead } from './fog.js';
import type { DirId, FileId, Sha } from '../snapshot/types.js';

export const DRILL_API = {
  start: '/api/drill/start',
  answer: '/api/drill/answer',
  hint: '/api/drill/hint',
  file: '/api/drill/file',
} as const;

/** Where the search is: the planet (a body: a planet's id, or the star), then the file, then the line. */
export type DrillStep = 'planet' | 'file' | 'line';
export const DRILL_STEPS: readonly DrillStep[] = ['planet', 'file', 'line'];

/** `POST /api/drill/start`: the head the view shows. */
export interface DrillStartBody { at: Sha }

/** A drill as the view sees it: never the file, the line or the patch until it's found (or given up). */
export interface DrillView {
  drillId: string;
  symptom: string;
  error: string;
  step: DrillStep;
  /** Hints asked for so far in this drill (shown, never stored). */
  hintsUsed: number;
  /** The demo only: a recorded drill. */
  recorded?: true;
}

export type DrillStartResult =
  | ({ ok: true } & DrillView)
  | ChartUnknownHead | AgentUnavailable | NotSendable
  | { ok: false; error: 'no-target'; head?: undefined };

/** The planet step names a body (`star` for the root files), the file step a file, the line step a line of the bugged copy; `reveal` gives up. */
export type DrillAnswerBody =
  | { drillId: string; step: 'planet'; home: DirId | 'star' }
  | { drillId: string; step: 'file'; fileId: FileId }
  | { drillId: string; step: 'line'; line: number }
  | { drillId: string; step: 'reveal' };

/** After the drill: the real file, the planted change against it as a diff, and what it did. */
export interface DrillDone {
  found: boolean;
  fileId: FileId;
  path: string;
  /** The real file at the drill's head, as it was read (never the bugged copy): shown read-only with the change (#206 AC3). */
  lines: string[];
  /** The planted change: HEAD's lines `startLine..` (`before`) that the drill replaced with `after`. */
  change: { startLine: number; before: string[]; after: string[] };
  /** The lines that were the bug, in the bugged copy. */
  bug: { startLine: number; endLine: number };
  explanation: string;
  /** Cleared by finding it (never by giving up). */
  cleared: FileId[];
}

/** A file to pick at the file step. */
export interface DrillChoice { fileId: FileId; path: string }

/**
 * `files`, only on the right planet: the files drawn on it in the scan the drill started from, by path (the
 * file step's choices, never a later scan's). `done`, once found or given up.
 */
export type DrillAnswerResult =
  | { ok: true; correct: boolean; step: DrillStep; files?: DrillChoice[]; done?: DrillDone }
  | ChartUnknownHead | AgentNotFound;

/** `POST /api/drill/hint`: the current step's hint. */
export interface DrillHintBody { drillId: string }
export type DrillHintResult = { ok: true; step: DrillStep; hint: string; hintsUsed: number } | AgentNotFound;

/** `GET /api/drill/file?drillId=`: the bugged copy, read-only, once the file step is answered (it would give the file away before). */
export type DrillFileResult = { ok: true; fileId: FileId; path: string; lines: string[] } | AgentNotFound;

/**
 * A recorded drill for the public demo (bridge §10): one showcase file at its head and the bug the real
 * bridge planted in it, as checked (`npm run demo:record-quiz`). The demo runs the drill in the page,
 * labelled "recorded"; the bugged copy is derived there, never stored.
 */
export interface DemoDrill { schemaVersion: 'demo-drill.1'; fileId: FileId; path: string; blobSha: string; lines: string[]; model: string; drill: AgentDrill }
