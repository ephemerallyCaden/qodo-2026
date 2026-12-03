// The mission panel's words (#203), pure so tests read exactly what the user reads. Tone (the human,
// 2026-12-02): in-world for a mission's start and its win, plain for everything else. Reasons an AI call
// can't run come from the bridge's own plain list (web/src/agent/reasons.ts).
import type { AgentReason, NotSendableWhy } from '../../../src/core/contract/agent.js';
import type { QuizMode, QuizStartResult } from '../../../src/core/contract/quiz.js';
import type { FileId, SessionKey } from '../../../src/core/snapshot/types.js';
import { reasonText } from '../agent/reasons.js';

/** What a mission is about: one file (a file or change quiz), or an agent session's files (a debrief). */
export type MissionTarget =
  | { mode: 'file' | 'change'; fileId: FileId; path: string }
  | { mode: 'debrief'; session: SessionKey; title: string };

/** The mission's title, in-world: "Mission: chart cli/args.ts". */
export function missionTitle(t: MissionTarget, mode: QuizMode = t.mode): string {
  if (t.mode === 'debrief') return `Debrief: ${t.title}`;
  return mode === 'change' ? `Mission: chart what changed in ${t.path}` : `Mission: chart ${t.path}`;
}

/** The loading line while the agent writes the questions (about 30 s, §7). */
export const loadingText = (t: MissionTarget): string =>
  `Your agent is writing questions about ${t.mode === 'debrief' ? 'what this session changed' : t.path}. This takes about 30 seconds.`;

/** The win, in-world: "Fog cleared over cli/args.ts". */
export const winText = (paths: readonly string[]): string =>
  paths.length === 0 ? 'Fog cleared.' : `Fog cleared over ${paths.length <= 3 ? paths.join(', ') : `${paths.slice(0, 3).join(', ')} and ${paths.length - 3} more`}`;

/** Not passed: what the rule asks, and that a retry asks fresh questions. */
export const notYetText = 'Not cleared yet. To clear a file, answer a hard question and a find-the-line question right. Retry for fresh questions.';

/** The rule, shown with the first question so nobody has to guess it. */
export const RULE_TEXT = 'Clears with a hard question and a find-the-line question answered right, in 3 to 5 questions.';

export const DIFFICULTY = ['', 'easy', 'medium', 'hard'] as const;

/** The repo moved on while the mission was open. */
export const MOVED_START = 'The repository changed before the mission started. The map has been updated; start it again.';
export const MOVED_QUIZ = 'The repo changed during the quiz, so nothing was cleared. Start the mission again on the new version.';

const WHY: Record<NotSendableWhy, string> = {
  secret: 'This file looks like it holds a secret, so it is never sent to an agent.',
  excluded: 'The scan leaves this file out (generated, vendored, binary or a link), so it is never sent to an agent.',
  'too-large': 'This file is too large to send to an agent (over 64 KiB or 1,500 lines).',
  empty: 'This file is empty (or only blank lines), so there is nothing to ask about.',
};

/** A file a mission can go on to instead: the demo's next file with recorded questions. */
export interface NextFile { fileId: FileId; path: string }

/** Why a mission couldn't start, plainly, with the next step (and, in the demo, the next file that has questions). Null for an ok start. */
export function startProblem(r: QuizStartResult, from?: string): { text: string; next: string; retry: boolean; file?: NextFile } | null {
  if (r.ok) return null;
  switch (r.error) {
    case 'unknown-head': return { text: MOVED_START, next: '', retry: true };
    case 'unavailable': {
      const t = reasonText(r.reason as AgentReason);
      return { text: t.text, next: t.next, retry: r.reason !== 'unasked' && r.reason !== 'declined' && r.reason !== 'not-sendable' };
    }
    case 'not-sendable': return { text: WHY[r.why], next: 'Pick another file, or review its diff instead.', retry: false };
    case 'not-found': return { text: 'That file or session is no longer in the repository at this head.', next: 'Pick another one.', retry: false };
    case 'no-change': return { text: 'Nothing changed in this file since you last cleared it.', next: '', retry: false };
    case 'no-questions': return { text: 'Every question about this version was flagged as wrong.', next: 'Retry to ask your agent for fresh ones.', retry: true };
    case 'not-recorded': {
      // One short line and a way on: the first file with questions after this one (by path), else the first.
      const files = r.fileIds?.map((fileId, i) => ({ fileId, path: r.files[i]! })) ?? [];
      const file = files.find((f) => from !== undefined && f.path > from) ?? files[0];
      return file ? { text: 'This demo has questions for a few files only.', next: '', retry: false, file }
        : { text: `This demo has recorded questions for a few files only: ${r.files.join(', ')}.`, next: 'Open one in the review panel and start a mission on that file.', retry: false };
    }
  }
}

/** The progress line for assistive tech: "question 2 of up to 5: 1 right, 0 wrong". */
export function progressText(index: number, max: number, marks: readonly boolean[]): string {
  const right = marks.filter(Boolean).length;
  return `question ${index} of up to ${max}: ${right} right, ${marks.length - right} wrong`;
}
