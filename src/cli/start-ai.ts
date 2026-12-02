// The guided start's AI step (onboarding O1, U11). AI features (quizzes, summaries) run through the
// user's own coding agent only after a one-time, per-repo opt-in recorded locally (CONSTITUTION
// principle 1's understanding-mode exception), and every other feature works without it. The consent
// lives in the agent bridge's `agent.json` (#202, docs/contracts/agent-bridge.md §3–4). While it is
// unset and a real terminal can answer, this asks once ([y/N]: Enter is no) and records the answer;
// under --yes or with no terminal it doesn't read, ask or record anything, and says how to turn the
// features on later. Like the hooks step, it never stops the map: AI state that can't be read or saved
// is one line, and the start goes on (Qodo 8aee7f85). Nothing here runs the agent.
import { agentStatus, setAgentConsent } from '../agent/bridge.js';
import { CommetError } from '../core/errors.js';
import type { AgentConsent, AgentStatus } from '../core/contract/agent.js';
import { REASON_TEXT } from './agent.js';
import type { Ask } from './roots.js';

export interface AiStep {
  /** The state dir, `<git-common-dir>/commet`: the bridge's `dir`, where its agent.json lives. */
  dir: string;
  /** A real terminal, or absent: under --yes or with no terminal nothing is asked and nothing recorded. */
  ask: Ask | undefined;
  /** Prints one line. */
  say: (line: string) => void;
  /** Test seam: the bridge's status and consent (default: src/agent/bridge.ts). */
  bridge?: { agentStatus(dir: string): Promise<AgentStatus>; setAgentConsent(dir: string, consent: AgentConsent): Promise<AgentStatus> };
}

const LABEL = 'AI features (quizzes, summaries)';
const HOW_ON = 'turn them on with `commet agent on`, or in the view';

/** The one question, and what it is about, in plain words (as the view's consent card says it). */
export const AI_QUESTION = 'Turn on AI features for this repo? [y/N] ';
export const aiExplanation = (s: Pick<AgentStatus, 'model' | 'dailyCap'>): string[] => [
  'Commet can ask your own coding agent (your Claude Code, run with no tools) to write quiz questions and teammate summaries.',
  "  Sent, only when you start one: the chosen file's committed text, or a teammate's diffs, to your agent CLI under your own login.",
  "  Never sent: files that look like secrets (.env, keys, credential files), text matching known key formats, files the scan leaves out, and commit authors' names, emails and commit messages.",
  "  Everything else in the committed text you choose is sent as is, so don't start an AI mission on a file that holds a password or personal data. Commet itself uploads nothing.",
  `  Model ${s.model}, at most ${s.dailyCap} calls a day. Everything else works without it; \`commet agent on|off\` changes it any time.`,
];

const onLine = (s: AgentStatus) => `${LABEL}: on, through your own agent CLI (model ${s.model}, at most ${s.dailyCap} calls a day)`
  + `${s.available || !s.reason ? '' : `; not ready: ${REASON_TEXT[s.reason]}`}; \`commet agent off\` turns them off`;

/** What --yes and no terminal say: nothing is read, so nothing is claimed about whether they are on. */
export const NOT_ASKED = `${LABEL}: not asked here; \`commet agent status\` says whether they're on, and ${HOW_ON}`;

/** One plain line for AI state that couldn't be read or saved: a CommetError's own text (no paths), else nothing more. */
const unusable = (e: unknown) => (e instanceof CommetError
  ? `AI settings couldn't be read: ${e.message}; the map opens without them`
  : "AI settings couldn't be read or saved; the map opens without them (`COMMET_DEBUG=1 commet agent status` shows why)");

/** Says where the AI opt-in stands, asking first when it is unset and a real terminal can answer. Never throws. */
export async function offerAi(step: AiStep): Promise<void> {
  if (!step.ask) return step.say(NOT_ASKED);
  const ask = step.ask;
  const bridge = step.bridge ?? { agentStatus, setAgentConsent };
  try {
    const s = await bridge.agentStatus(step.dir);
    if (s.consent === 'granted') return step.say(onLine(s));
    if (s.consent === 'declined') return step.say(`${LABEL}: off, as you chose; ${HOW_ON}`);
    for (const line of aiExplanation(s)) step.say(line);
    const answer = await ask(AI_QUESTION);
    // End of input is no answer: nothing is recorded, so the next start asks again.
    if (answer === null) return step.say(`${LABEL}: off for now; ${HOW_ON}`);
    if (!/^y(?:es)?$/i.test(answer.trim())) {
      await bridge.setAgentConsent(step.dir, 'declined');
      return step.say(`${LABEL}: off; ${HOW_ON}`);
    }
    step.say(onLine(await bridge.setAgentConsent(step.dir, 'granted')));
  } catch (e) {
    step.say(unusable(e));
  }
}
