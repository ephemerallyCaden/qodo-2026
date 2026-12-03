// #211 (R9): co-change pairs and the missing-pair flags still standing after the chart state, `GET /api/cochange`.
import { API } from '../../core/contract/api.js';
import type { CoChangeView } from '../../core/contract/cochange.js';
import { readCoChange } from '../../state/cochange.js';
import { notWired, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

export interface CoChangeOptions {
  /** #211 (R9): the co-change view, from the same pair as the fog. Without it, `GET /api/cochange` answers 501. */
  cochange?: () => Promise<CoChangeView>;
}

export const cochange: Feature<CoChangeOptions> = {
  routes: (o) => [
    route({
      method: 'GET', path: API.cochange,
      handle: async (_req, res) => o.cochange
        ? sendJson(res, 200, await o.cochange())
        : notWired(res, { error: 'co-change view not available' }),
    }),
  ],
  wire: ({ repoDir }) => ({ cochange: () => readCoChange(repoDir) }),
};
