// #205: today's mission, `GET /api/daily`, for the server's local date (the view never reads a clock).
import { localDay } from '../../agent/bridge.js';
import { DAILY_API, type DailyView } from '../../core/contract/daily.js';
import { readDaily } from '../../state/daily.js';
import { notWired, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

export interface DailyOptions {
  /** #205: today's mission (src/state/daily.ts). Without it, `GET /api/daily` answers 501. */
  daily?: () => Promise<DailyView>;
}

export const daily: Feature<DailyOptions> = {
  routes: (o) => [
    route({
      method: 'GET', path: DAILY_API, noQuery: true,
      handle: async (_req, res) => o.daily ? sendJson(res, 200, await o.daily()) : notWired(res, { error: 'daily mission not available' }),
    }),
  ],
  wire: ({ repoDir }) => ({ daily: () => readDaily(repoDir, localDay()) }),
};
