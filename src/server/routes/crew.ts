// #207: the crew (human authors in the window) and one member's own panel, from the same pair as the fog.
import { API } from '../../core/contract/api.js';
import type { CrewDetailQuery, CrewDetailResult, CrewView } from '../../core/contract/crew.js';
import { isSha } from '../../core/sha.js';
import type { PersonId } from '../../core/snapshot/types.js';
import { readCrew, readCrewDetail } from '../../state/crew.js';
import { exactQuery, PERSON_ID } from '../guard.js';
import { notWired, readStatus, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

export interface CrewOptions {
  /** #207: the crew, from the same pair as the fog. Without it, `GET /api/crew` answers 501. */
  crew?: () => Promise<CrewView>;
  /** #207: one crew member's panel, from the same pair. Without it, `GET /api/crew-detail` answers 501. */
  crewDetail?: (q: CrewDetailQuery) => Promise<CrewDetailResult>;
}

/** `GET /api/crew-detail` parameters (#207): a person id and the head the view shows. Null for anything else. */
export function parseCrewDetailQuery(target: string): CrewDetailQuery | null {
  const q = exactQuery(target, ['person', 'at']);
  return q && PERSON_ID.test(q.person) && isSha(q.at) ? { person: q.person as PersonId, at: q.at } : null;
}

export const crew: Feature<CrewOptions> = {
  routes: (o) => [
    route({
      method: 'GET', path: API.crew,
      handle: async (_req, res) => o.crew
        ? sendJson(res, 200, await o.crew())
        : notWired(res, { error: 'crew view not available' }),
    }),
    // #207: one crew member's panel. The query is checked before anything is read; refusals are fixed text.
    route({
      method: 'GET', path: API.crewDetail,
      query: { parse: parseCrewDetailQuery, refused: 'expected exactly person=<person id> and at=<full commit id>' },
      handle: async (_req, res, q) => {
        if (!o.crewDetail) return notWired(res);
        const r = await o.crewDetail(q);
        sendJson(res, readStatus(r), r);
      },
    }),
  ],
  wire: ({ repoDir }) => ({ crew: () => readCrew(repoDir), crewDetail: (q) => readCrewDetail(repoDir, q) }),
};
