// The view's side of the agent bridge (#202): the status and the one-time opt-in, through the local
// server's gated routes, with the per-launch token. Kept apart from DataClient, so the quiz and summary
// UIs add their own calls without touching each other's.
import { TOKEN_HEADER } from '../../../src/core/contract/api.js';
import { AGENT_API, type AgentConsent, type AgentStatus } from '../../../src/core/contract/agent.js';
import { httpError, parseChecked, ViewError } from '../data/client.js';
import { checkAgentStatus } from './check.js';

export interface AgentClient {
  status(): Promise<AgentStatus>;
  consent(consent: AgentConsent): Promise<AgentStatus>;
}

export function agentClient(token: string): AgentClient {
  const init = { headers: { [TOKEN_HEADER]: token }, cache: 'no-store', credentials: 'same-origin', redirect: 'error' } as const;
  const call = async (path: string, extra: RequestInit = {}): Promise<AgentStatus> => {
    let res: Response;
    try {
      res = await fetch(path, { ...init, ...extra });
    } catch {
      throw new ViewError(`Couldn't reach the Commet server for ${path}.`, ['Is `commet open` still running?']);
    }
    const body = await res.text().catch(() => '');
    if (!res.ok) throw httpError(path, res.status, body);
    return parseChecked(body, 'agent status', path, checkAgentStatus);
  };
  return {
    status: () => call(AGENT_API.agent),
    consent: (consent) => call(AGENT_API.agentConsent, {
      method: 'POST', headers: { ...init.headers, 'content-type': 'application/json' }, body: JSON.stringify({ consent }),
    }),
  };
}

/**
 * The demo's: recorded responses, nothing sent anywhere, so no opt-in to ask for. The status says
 * `recorded`, and the view labels what it shows "recorded".
 */
export const recordedAgentClient = (model = 'haiku', dailyCap = 40): AgentClient => {
  const status: AgentStatus = { ok: true, consent: 'granted', available: true, capLeft: dailyCap, dailyCap, model, recorded: true };
  return { status: async () => status, consent: async () => status };
};
