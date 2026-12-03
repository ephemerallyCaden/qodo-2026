// #208 (U9): one teammate's AI summary on demand, `POST /api/summary`: their window diffs, rendered,
// through the agent bridge (docs/contracts/agent-bridge.md §7).
import { AGENT_API, AGENT_TIMEOUT_MS, type SummaryBody, type SummaryResult } from '../../core/contract/agent.js';
import { isSha } from '../../core/sha.js';
import type { PersonId } from '../../core/snapshot/types.js';
import { teammateSummary } from '../../agent/bridge.js';
import { readTeammateSummary } from '../../state/teammate-summary.js';
import { PERSON_ID } from '../guard.js';
import { notWired, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

/** At most this many summaries are read and written at once (#208); past it, 503. The bridge runs one agent call at a time anyway. */
const MAX_SUMMARIES = 2;
/**
 * One summary gets this long (its git reads, and the bridge's call and one retry) before it's dropped with a
 * 503, so stalled ones can't hold every slot (Qodo PR #286 67cb7dcb).
 */
export const SUMMARY_TIMEOUT_MS = 2 * AGENT_TIMEOUT_MS.summary + 30_000;

export interface SummaryOptions {
  /**
   * #208: one teammate's AI summary, written by the user's own agent (agent bridge §7). Without it,
   * `POST /api/summary` answers 501. Its result maps to 200 (a summary, or a refusal the view explains:
   * the agent unavailable, nothing sendable), 409 (another head) or 404 (not a teammate). `signal` aborts
   * when the client goes away or SUMMARY_TIMEOUT_MS passes, and must stop git and stop waiting on the agent.
   */
  summary?: (body: SummaryBody, signal: AbortSignal) => Promise<SummaryResult>;
  /** Test seam: how long one summary may take (default SUMMARY_TIMEOUT_MS). */
  summaryTimeoutMs?: number;
}

/**
 * A `SummaryBody` (#208) with exactly the contract's keys, or null: a person id and the head the view
 * shows. Anything else is refused, not coerced.
 */
export function parseSummaryBody(value: unknown): SummaryBody | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  if (Object.keys(o).sort().join(',') !== 'at,person') return null;
  const { at, person } = o;
  return isSha(at) && typeof person === 'string' && PERSON_ID.test(person)
    ? { person: person as PersonId, at } : null;
}

export const summary: Feature<SummaryOptions> = {
  routes: (o) => {
    let summaries = 0;
    return [
      /**
       * #208: one teammate's summary. POST only: it costs the user's agent calls and writes the bridge's cache,
       * so nothing generates it on a GET or a prefetch. The body is checked before anything is read; no query,
       * as the agent consent route (Qodo PR #286 e8740aea).
       */
      route({
        method: 'POST', path: AGENT_API.summary, noQuery: true,
        body: { what: 'summary requests', parse: parseSummaryBody, refused: 'expected exactly person=<person id> and at=<full commit id>' },
        handle: async (_req, res, body) => {
          if (!o.summary) return notWired(res);
          if (summaries >= MAX_SUMMARIES) return sendJson(res, 503, { ok: false, error: 'a summary is already being written; try again' });
          summaries++;
          const abort = new AbortController();
          const timer = setTimeout(() => abort.abort(new Error('summary timed out')), o.summaryTimeoutMs ?? SUMMARY_TIMEOUT_MS);
          // The client went away before the answer: stop git, stop waiting, and free the slot.
          const gone = () => abort.abort(new Error('client went away'));
          res.on('close', gone);
          try {
            const r = await o.summary(body, abort.signal);
            sendJson(res, r.ok ? 200 : r.error === 'unknown-head' ? 409 : r.error === 'not-found' ? 404 : 200, r);
          } catch (e) {
            if (!abort.signal.aborted) throw e;
            if (!res.destroyed) sendJson(res, 503, { ok: false, error: 'the summary took too long; try again' });
          } finally {
            summaries--;
            clearTimeout(timer);
            res.off('close', gone);
          }
        },
      }),
    ];
  },
  wire: ({ repoDir, stateDir }) => ({ summary: (b, signal) => readTeammateSummary(repoDir, b, (input) => teammateSummary(stateDir, input), signal) }),
};
