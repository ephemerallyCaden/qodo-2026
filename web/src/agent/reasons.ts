// Plain words for why an AI feature can't run (#202 AgentReason), each with the next step. Pure: the
// quiz and summary UIs, the consent card and their tests share it. Explanations stay plain (the human,
// 2026-12-02: plain for explanations, in-world for mission starts and wins).
import type { AgentReason, AgentStatus } from '../../../src/core/contract/agent.js';

export interface ReasonText { text: string; next: string }

export function reasonText(reason: AgentReason, status?: Pick<AgentStatus, 'dailyCap'>): ReasonText {
  switch (reason) {
    case 'unasked': return { text: 'AI missions are off for this repo.', next: 'Turn them on to let your own agent write the questions.' };
    case 'declined': return { text: 'You turned AI missions off for this repo.', next: 'Turn them on again here, or run `commet agent on`.' };
    case 'not-installed': return { text: 'No agent CLI was found on this computer.', next: 'Install Claude Code, then try again.' };
    case 'not-logged-in': return { text: "Your agent CLI isn't logged in.", next: 'Run `claude` in a terminal and log in, then try again.' };
    case 'too-old': return { text: "Your Claude Code is too old for Commet's safe mode.", next: 'Update Claude Code, then try again.' };
    case 'cap-reached': return {
      text: status ? `Today's cap of ${status.dailyCap} agent calls is used.` : "Today's cap of agent calls is used.",
      next: 'It resets tomorrow. `commet agent on --cap <n>` raises it.',
    };
    case 'timeout': return { text: 'The agent took too long to answer.', next: 'Try again.' };
    case 'invalid-output': return { text: "The agent's answer couldn't be used.", next: 'Try again: it asks for fresh questions.' };
    case 'agent-error': return { text: 'The agent call failed.', next: 'Try again, or run `claude` in a terminal to check it works.' };
    case 'not-sendable': return { text: 'This file is never sent to an agent: it holds a secret, the scan leaves it out, or it is too large.', next: 'Pick another file, or review its diff instead.' };
  }
}
