// The guided start's AI step (onboarding O1, U11). AI features (quizzes, summaries) run through the
// user's own coding agent only after a one-time, per-repo opt-in recorded locally (CONSTITUTION
// principle 1's understanding-mode exception), and every other feature works without it. The opt-in's
// consent store comes with the agent bridge (#202); until it lands this step asks nothing and says AI
// is off. Wiring it is this one function: read the repo's consent, and only while it is unset and
// there is someone to ask (`ask`; with --yes the default, no), ask once and record the answer.
import type { Ask } from './roots.js';

export interface AiStep {
  /** `<git-common-dir>`, where the consent will be recorded. */
  commonDir: string;
  /** The terminal, or the --yes stand-in that takes each default; absent without a terminal (nothing is asked). */
  ask: Ask | undefined;
  /** Prints one line. */
  say: (line: string) => void;
}

/** Says where the AI opt-in stands, asking first when it is unset (once #202's store exists). */
export function offerAi(step: AiStep): Promise<void> {
  step.say('AI features (quizzes, summaries): off for now; turn them on later in the view.');
  return Promise.resolve();
}
