// #202 (U11): the agent bridge's status and the one-time opt-in, `GET /api/agent` and
// `POST /api/agent/consent` (docs/contracts/agent-bridge.md §7), in .git/commet/agent.json.
import { agentStatus, setAgentConsent } from '../../agent/bridge.js';
import { AGENT_API, type AgentConsent, type AgentStatus } from '../../core/contract/agent.js';
import { notWired, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

export interface AgentOptions {
  /**
   * #202 (U11): the agent bridge's status and the one-time opt-in, through src/agent/bridge.ts. Without
   * it, `GET /api/agent` and `POST /api/agent/consent` answer 501. The status carries no path.
   */
  agent?: { status: () => Promise<AgentStatus>; consent: (consent: AgentConsent) => Promise<AgentStatus> };
}

/** `POST /api/agent/consent` (#202): exactly `{ consent: 'granted' | 'declined' }`, or null. */
export function parseAgentConsent(value: unknown): AgentConsent | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  if (Object.keys(o).join() !== 'consent') return null;
  return o['consent'] === 'granted' || o['consent'] === 'declined' ? o['consent'] : null;
}

export const agent: Feature<AgentOptions> = {
  routes: (o) => [
    route({
      method: 'GET', path: AGENT_API.agent, noQuery: true,
      handle: async (_req, res) => o.agent ? sendJson(res, 200, await o.agent.status()) : notWired(res, { ok: false, error: 'agent bridge not available' }),
    }),
    /**
     * #202: the one-time opt-in, from the view's consent card. A write: same gates as every route, plus
     * an exact `{ consent }` JSON body (a form post can't send application/json without a preflight,
     * which no CORS header ever answers).
     */
    route({
      method: 'POST', path: AGENT_API.agentConsent, noQuery: true,
      body: { what: 'consent answers', parse: parseAgentConsent, refused: 'expected exactly {"consent": "granted"|"declined"}' },
      handle: async (_req, res, consent) => {
        if (!o.agent) return notWired(res, { ok: false, error: 'agent bridge not available' });
        sendJson(res, 200, await o.agent.consent(consent));
      },
    }),
  ],
  wire: ({ stateDir }) => ({ agent: { status: () => agentStatus(stateDir), consent: (c) => setAgentConsent(stateDir, c) } }),
};
