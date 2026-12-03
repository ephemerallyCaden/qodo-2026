// Incident drills (#206, U6): POST /api/drill/start, /answer and /hint, and GET /api/drill/file. The agent
// plants a small bug in a copy of one file (the bridge's `drill` kind, checked by `checkDrill`); the copy
// lives in this server's memory only and is never written to the work tree, the index, the git dir or a
// state file. The user finds the planet, then the file, then the line, with one hint per step; hints used
// (the steps a hint was asked on) are counted for the drill shown and never stored, and nothing is timed or scored (CONSTITUTION 2).
// Finding the line clears the file through the quiz module's `recordPasses`, the one writer of quiz passes.
import { randomBytes } from 'node:crypto';
import { bugged } from '../core/agent-check.js';
import type { AgentDrill, DrillInput, DrillResult, NotSendableWhy } from '../core/contract/agent.js';
import type { DrillAnswerBody, DrillAnswerResult, DrillChoice, DrillDone, DrillFileResult, DrillHintBody, DrillHintResult, DrillStartBody, DrillStartResult, DrillStep } from '../core/contract/drill.js';
import type { FogBase } from '../core/fog/index.js';
import { u32 } from '../core/hash.js';
import type { DirId, FileId, Sha } from '../core/snapshot/types.js';
import type { HeadBlob } from '../agent/send.js';
import { currentFog, openFogSource } from '../state/chart.js';
import { recordPasses } from './quiz.js';

export interface DrillDeps {
  /** The worktree `commet open` serves. */
  repoDir: string;
  /** The bridge's drill call (§4/§5), bound to the agent context. */
  plan(input: DrillInput): Promise<DrillResult>;
  /** A file at commit `at` under §9's rules (src/agent/send.ts headBlob): the drill's own head, never a HEAD that moved (Qodo ab1a9bc7). */
  readFile(path: string, at: Sha): Promise<HeadBlob>;
  /** Test seam: a new drill id. */
  newId?: () => string;
}

export interface DrillRoutes {
  start(body: DrillStartBody): Promise<DrillStartResult>;
  answer(body: DrillAnswerBody): Promise<DrillAnswerResult>;
  hint(body: DrillHintBody): Promise<DrillHintResult>;
  file(drillId: string): Promise<DrillFileResult>;
}

/** Drills kept at once; past it the oldest is dropped. */
export const MAX_DRILLS = 16;
/** Files tried for a target before the drill gives up (each one not sendable is skipped). */
const MAX_TRIES = 8;

interface Drill {
  at: Sha;
  fileId: FileId;
  path: string;
  home: DirId | null;
  /** The files drawn on `home` in the scan the drill started from: the file step's choices (Qodo 3e8785be). */
  choices: DrillChoice[];
  /** HEAD's lines and the planted bug: the bugged copy is derived, never stored anywhere but here. */
  lines: string[];
  plan: AgentDrill;
  step: DrillStep;
  /** The steps a hint was asked on: one hint a step, counted once however often it is asked (Qodo d05fca7c). */
  hinted: Set<DrillStep>;
}

const STEP_INDEX: Record<DrillStep, number> = { planet: 0, file: 1, line: 2 };

const NOT_SENDABLE: readonly NotSendableWhy[] = ['secret', 'excluded', 'too-large', 'empty'];
/** The bridge's not-sendable detail as §9's reason (it always is one; anything else reads as left out). */
const notSendableWhy = (detail: string | undefined): NotSendableWhy => NOT_SENDABLE.find((w) => w === detail) ?? 'excluded';

/** The files the map draws on a body (a planet, or the star: null), by path: the file step's choices. */
function choicesOn(base: FogBase, home: DirId | null): DrillChoice[] {
  return base.files.filter((f, i) => base.startable[i] && (base.home.get(f.id) ?? null) === home)
    .map((f) => ({ fileId: f.id, path: f.path }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

export function drillRoutes(deps: DrillDeps): DrillRoutes {
  const drills = new Map<string, Drill>();
  /** Per head: drills started, so the next one plants a different bug (a new round, or another file). */
  const rounds = new Map<Sha, number>();
  const newId = deps.newId ?? (() => randomBytes(16).toString('base64url'));

  const done = (d: Drill, found: boolean, cleared: FileId[]): DrillDone => ({
    found, fileId: d.fileId, path: d.path, lines: [...d.lines], bug: { ...d.plan.bug }, explanation: d.plan.explanation, cleared,
    change: { startLine: d.plan.patch.startLine, before: d.lines.slice(d.plan.patch.startLine - 1, d.plan.patch.endLine), after: [...d.plan.patch.lines] },
  });

  return {
    async start(body) {
      // One scan throughout (Qodo 3e8785be): the head, the candidates, the target's body and the file step's
      // choices all come from this one fog source, never a second read that a scan may publish between.
      const src = await openFogSource(deps.repoDir);
      const head = src.base.snapshot.repo.head;
      if (body.at !== head) return { ok: false, error: 'unknown-head', head };
      // The candidates: every body's "start here" files (#210, learningOrder: drawn, not clear, not trivial).
      const fog = await currentFog(src);
      const candidates = [...fog.mastery.planets.flatMap((p) => p.start), ...fog.mastery.star.start];
      if (candidates.length === 0) return { ok: false, error: 'no-target' };
      const round = rounds.get(head) ?? 0;
      rounds.set(head, round + 1);
      const first = u32(`drill\0${head}\0${round}`) % candidates.length;
      let refused: Extract<HeadBlob, { error: 'not-sendable' }> | null = null;
      for (let k = 0; k < Math.min(MAX_TRIES, candidates.length); k++) {
        const f = candidates[(first + k) % candidates.length]!;
        const sent = await deps.readFile(f.path, head);
        if (!sent.ok) { if (sent.error === 'not-sendable') refused ??= sent; continue; }
        const got = await deps.plan({ fileId: f.fileId, path: f.path, blobSha: sent.blobSha, lines: sent.lines, round });
        // The bridge's own reason (its detail), never a stand-in for it (Qodo affa4c45).
        if (!got.ok) return got.reason === 'not-sendable' ? { ok: false, error: 'not-sendable', why: notSendableWhy(got.detail) } : { ok: false, error: 'unavailable', reason: got.reason, ...(got.detail ? { detail: got.detail } : {}) };
        const drillId = newId();
        const home = src.base.home.get(f.fileId) ?? null;
        const d: Drill = { at: head, fileId: f.fileId, path: f.path, home, choices: choicesOn(src.base, home), lines: sent.lines, plan: got.drill, step: 'planet', hinted: new Set() };
        drills.set(drillId, d);
        while (drills.size > MAX_DRILLS) drills.delete(drills.keys().next().value!);
        return { ok: true, drillId, symptom: got.drill.symptom, error: got.drill.error, step: 'planet', hintsUsed: 0 };
      }
      return refused ?? { ok: false, error: 'no-target' };
    },

    async answer(body) {
      const d = drills.get(body.drillId);
      if (!d) return { ok: false, error: 'not-found' };
      if (body.step === 'reveal') {
        drills.delete(body.drillId);
        return { ok: true, correct: false, step: d.step, done: done(d, false, []) };
      }
      // Only the current step is answered: an answer to another (a replay, a stale view) is refused.
      if (body.step !== d.step) return { ok: false, error: 'not-found' };
      let correct: boolean;
      if (body.step === 'planet') correct = (body.home === 'star' ? null : body.home) === d.home;
      else if (body.step === 'file') correct = body.fileId === d.fileId;
      else correct = Number.isInteger(body.line) && body.line >= d.plan.bug.startLine && body.line <= d.plan.bug.endLine;
      if (!correct) return { ok: true, correct, step: d.step };
      if (d.step === 'planet') {
        d.step = 'file';
        return { ok: true, correct, step: 'file', files: d.choices.map((c) => ({ ...c })) };
      }
      if (d.step === 'file') {
        d.step = 'line';
        return { ok: true, correct, step: 'line' };
      }
      // Found: the drill is over before anything is awaited, so a second answer can't clear it twice.
      drills.delete(body.drillId);
      const w = await recordPasses(deps.repoDir, [{ fileId: d.fileId, at: d.at }]);
      return w.ok ? { ok: true, correct, step: 'line', done: done(d, true, [d.fileId]) } : w;
    },

    async hint(body) {
      const d = drills.get(body.drillId);
      if (!d) return { ok: false, error: 'not-found' };
      d.hinted.add(d.step);
      return { ok: true, step: d.step, hint: d.plan.hints[STEP_INDEX[d.step]]!, hintsUsed: d.hinted.size };
    },

    async file(drillId) {
      const d = drills.get(drillId);
      // Before the file step is answered, the file's name and lines would give the answer away.
      if (!d || d.step !== 'line') return { ok: false, error: 'not-found' };
      return { ok: true, fileId: d.fileId, path: d.path, lines: bugged(d.lines, d.plan) };
    },
  };
}
