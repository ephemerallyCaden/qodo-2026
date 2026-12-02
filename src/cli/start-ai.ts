// The guided start's AI step (onboarding O1, U11). AI features (quizzes, summaries) run through the
// user's own coding agent only after a one-time, per-repo opt-in recorded locally (CONSTITUTION
// principle 1's understanding-mode exception), and every other feature works without it. The consent
// lives in the agent bridge's `agent.json` (#202, docs/contracts/agent-bridge.md §3–4); until the
// bridge lands this step asks nothing and says AI is off. Wiring it is this one function:
// `agentStatus(step.dir)`; when its consent is 'unasked' and there is someone to ask, ask once
// ([y/N]; with --yes the default, no) and record the answer with `setAgentConsent(step.dir, …)`;
// otherwise say where it stands and that the view can change it.
import type { Ask } from './roots.js';

export interface AiStep {
  /** The state dir, `<git-common-dir>/commet`: the bridge's `dir`, where its agent.json lives. */
  dir: string;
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
