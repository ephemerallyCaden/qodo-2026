// Onboarding O5: the first-run tour's "seen" flag, `GET /api/tour` and `POST /api/tour-seen`, in the
// state dir (src/state/tour.ts; docs/contracts/phase2.md "First-run tour").
import { API } from '../../core/contract/api.js';
import { TOUR_BODY_MAX, type TourResult, type TourSeenAction, type TourView } from '../../core/contract/tour.js';
import { markTourSeen, readTour } from '../../state/tour.js';
import { notWired, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

export interface TourOptions {
  /** Onboarding O5: whether this repo's first-run tour was seen. Without it, `GET /api/tour` answers 501. */
  tour?: () => Promise<TourView>;
  /** Onboarding O5: records the tour as seen. Without it, `POST /api/tour-seen` answers 501 (after its body is checked). */
  tourSeen?: () => Promise<TourView>;
}

/** A `TourSeenAction` (onboarding O5): exactly `{ "seen": true }`, or null. Nothing else is taken, not even `false`. */
export function parseTourSeenAction(value: unknown): TourSeenAction | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  return Object.keys(o).join(',') === 'seen' && o['seen'] === true ? { seen: true } : null;
}

export const tour: Feature<TourOptions> = {
  routes: (o) => [
    // No query, as the agent routes.
    route({
      method: 'GET', path: API.tour, noQuery: true,
      handle: async (_req, res) => o.tour ? sendJson(res, 200, await o.tour()) : notWired(res, { error: 'tour state not available' }),
    }),
    /**
     * The tour ended, so it isn't started on its own again. No query string, and the body is exactly
     * `{"seen":true}` (at most TOUR_BODY_MAX bytes), refused otherwise; nothing it sent is echoed back.
     */
    route({
      method: 'POST', path: API.tourSeen, noQuery: true,
      body: { what: 'tour actions', limit: TOUR_BODY_MAX, parse: parseTourSeenAction, refused: 'not a tour action' },
      handle: async (_req, res) => {
        if (!o.tourSeen) return notWired(res, { ok: false, error: 'tour state not available' } satisfies TourResult);
        sendJson(res, 200, { ok: true, tour: await o.tourSeen() } satisfies TourResult);
      },
    }),
  ],
  wire: ({ stateDir }) => ({ tour: () => readTour(stateDir), tourSeen: () => markTourSeen(stateDir) }),
};
