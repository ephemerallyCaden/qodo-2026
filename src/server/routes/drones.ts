// #80, #148: the drone view and one agent session's own files and timeline, from the same
// snapshot/layout pair as the fog (src/state/chart.ts).
import { API } from '../../core/contract/api.js';
import type { DroneDetailQuery, DroneDetailResult, DroneView } from '../../core/contract/drones.js';
import { isSha } from '../../core/sha.js';
import type { SessionKey } from '../../core/snapshot/types.js';
import { readDroneDetail, readDrones } from '../../state/chart.js';
import { exactQuery, SESSION_KEY } from '../guard.js';
import { notWired, readStatus, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

export interface DroneOptions {
  /** #80: the drone view, from the same snapshot/layout pair as the fog. Without it, `GET /api/drones` answers 501. */
  drones?: () => Promise<DroneView>;
  /** #148: one agent session's files and timeline, from the same pair. Without it, `GET /api/drone-detail` answers 501. */
  droneDetail?: (q: DroneDetailQuery) => Promise<DroneDetailResult>;
}

/** `GET /api/drone-detail` parameters (#148): a session key and the head the view shows. Null for anything else. */
export function parseDroneDetailQuery(target: string): DroneDetailQuery | null {
  const q = exactQuery(target, ['key', 'at']);
  return q && SESSION_KEY.test(q.key) && isSha(q.at) ? { key: q.key as SessionKey, at: q.at } : null;
}

export const drones: Feature<DroneOptions> = {
  routes: (o) => [
    route({
      method: 'GET', path: API.drones,
      handle: async (_req, res) => o.drones
        ? sendJson(res, 200, await o.drones())
        : notWired(res, { error: 'drone view not available' }),
    }),
    // #148: one session's detail. The query is checked before anything is read; refusals are fixed text.
    route({
      method: 'GET', path: API.droneDetail,
      query: { parse: parseDroneDetailQuery, refused: 'expected exactly key=<session key> and at=<full commit id>' },
      handle: async (_req, res, q) => {
        if (!o.droneDetail) return notWired(res);
        const r = await o.droneDetail(q);
        sendJson(res, readStatus(r), r);
      },
    }),
  ],
  wire: ({ repoDir }) => ({ drones: () => readDrones(repoDir), droneDetail: (q) => readDroneDetail(repoDir, q) }),
};
