// R13: the stale work and one piece's own panel, from the same pair as the fog.
import { API } from '../../core/contract/api.js';
import type { DebrisDetailQuery, DebrisDetailResult, DebrisView } from '../../core/contract/debris.js';
import { isSha } from '../../core/sha.js';
import type { DebrisId } from '../../core/snapshot/types.js';
import { readDebrisDetail, readDebrisView } from '../../state/debris.js';
import { exactQuery } from '../guard.js';
import { notWired, readStatus, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

/** A debris item id: `x_` and 12 hex (R13). */
const DEBRIS_ID = /^x_[0-9a-f]{12}$/;

export interface DebrisOptions {
  /** R13: the debris, from the same pair as the fog. Without it, `GET /api/debris` answers 501. */
  debris?: () => Promise<DebrisView>;
  /** R13: one piece's panel, from the same pair. Without it, `GET /api/debris-detail` answers 501. */
  debrisDetail?: (q: DebrisDetailQuery) => Promise<DebrisDetailResult>;
}

/** `GET /api/debris-detail` parameters (R13): a debris id and the head the view shows. Null for anything else. */
export function parseDebrisDetailQuery(target: string): DebrisDetailQuery | null {
  const q = exactQuery(target, ['id', 'at']);
  return q && DEBRIS_ID.test(q.id) && isSha(q.at) ? { id: q.id as DebrisId, at: q.at } : null;
}

export const debris: Feature<DebrisOptions> = {
  routes: (o) => [
    route({
      method: 'GET', path: API.debris,
      handle: async (_req, res) => o.debris
        ? sendJson(res, 200, await o.debris())
        : notWired(res, { error: 'debris view not available' }),
    }),
    // R13: one piece's panel. The query is checked before anything is read; refusals are fixed text.
    route({
      method: 'GET', path: API.debrisDetail,
      query: { parse: parseDebrisDetailQuery, refused: 'expected exactly id=<debris id> and at=<full commit id>' },
      handle: async (_req, res, q) => {
        if (!o.debrisDetail) return notWired(res);
        const r = await o.debrisDetail(q);
        sendJson(res, readStatus(r), r);
      },
    }),
  ],
  wire: ({ repoDir }) => ({ debris: () => readDebrisView(repoDir), debrisDetail: (q) => readDebrisDetail(repoDir, q) }),
};
