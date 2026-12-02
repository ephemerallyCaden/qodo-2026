// R5 (#33, #58): the fog view and chart writes, `GET /api/fog` and `POST /api/chart`, through the module
// `commet chart` uses (src/state/chart.ts).
import { API, type ChartResult } from '../../core/contract/api.js';
import type { ChartAction, FogView } from '../../core/contract/fog.js';
import type { FileId } from '../../core/snapshot/types.js';
import { isSha } from '../../core/sha.js';
import { applyChart, readFog } from '../../state/chart.js';
import { FILE_ID } from '../guard.js';
import { notWired, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

export interface ChartOptions {
  /** R5 (#33) fog view. Without it, `GET /api/fog` answers 501. */
  fog?: () => Promise<FogView>;
  /**
   * R5 (#33, #58) chart-state writes. Without it, `POST /api/chart` answers 501. Its result maps to
   * 200 (ok), 409 (an `at` the snapshot doesn't know: refetch) or 400 (any other refusal); a thrown
   * state error is a 500 with its user-facing message only.
   */
  chart?: (action: ChartAction) => Promise<ChartResult>;
}

/**
 * A `ChartAction` with exactly the contract's keys, or null. Anything else is refused, not coerced.
 * Every kind carries `at`, the head the view was showing (#58).
 */
export function parseChartAction(value: unknown): ChartAction | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  const keys = Object.keys(o).sort().join(',');
  const at = o['at'];
  if (!isSha(at)) return null;
  if (o['kind'] === 'chart') {
    const fileId = o['fileId'];
    return keys === 'at,fileId,kind' && typeof fileId === 'string' && FILE_ID.test(fileId)
      ? { kind: 'chart', fileId: fileId as FileId, at } : null;
  }
  if (o['kind'] === 'baseline' || o['kind'] === 'baseline-undo') return keys === 'at,kind' ? { kind: o['kind'], at } : null;
  return null;
}

export const chart: Feature<ChartOptions> = {
  routes: (o) => [
    route({
      method: 'GET', path: API.fog,
      handle: async (_req, res) => o.fog
        ? sendJson(res, 200, await o.fog())
        : notWired(res, { error: 'fog view not available yet: fog lands with R5' }),
    }),
    route({
      method: 'POST', path: API.chart,
      body: { what: 'chart actions', parse: parseChartAction, refused: 'not a chart action' },
      handle: async (_req, res, action) => {
        if (!o.chart) return notWired(res, { ok: false, error: 'chart writes are not implemented yet (R5)' } satisfies ChartResult);
        const result = await o.chart(action);
        // No event here: the write changes chart.json, which the watcher announces to every view, the
        // same as a `commet chart` run while the view is open.
        // 409 Conflict: the action names a head this snapshot doesn't know (#58); the view refetches and asks again.
        sendJson(res, result.ok ? 200 : result.head !== undefined ? 409 : 400, result);
      },
    }),
  ],
  wire: ({ repoDir }) => ({ fog: () => readFog(repoDir), chart: (action) => applyChart(repoDir, action) }),
};
