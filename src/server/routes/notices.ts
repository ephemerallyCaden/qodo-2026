// #213 AC 2: the debrief notice's switch, `GET /api/notices` and `POST /api/notices-set`, in the state dir
// (src/state/notices.ts), as the tour's flag: no query, and the body checked before the state is read.
import { API } from '../../core/contract/api.js';
import { NOTICES_BODY_MAX, type NoticesAction, type NoticesResult, type NoticesView } from '../../core/contract/notices.js';
import { readNotices, setNotices } from '../../state/notices.js';
import { notWired, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

export interface NoticesOptions {
  /** #213: whether the debrief notice is offered, and its switch. Without it, `GET /api/notices` and `POST /api/notices-set` answer 501. */
  notices?: { read(): Promise<NoticesView>; set(debrief: boolean): Promise<NoticesView> };
}

/** A `NoticesAction` (#213): exactly `{ "debrief": true|false }`, or null. */
export function parseNoticesAction(value: unknown): NoticesAction | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  return Object.keys(o).join(',') === 'debrief' && typeof o['debrief'] === 'boolean' ? { debrief: o['debrief'] } : null;
}

export const notices: Feature<NoticesOptions> = {
  routes: (o) => [
    route({
      method: 'GET', path: API.notices, noQuery: true,
      handle: async (_req, res) => o.notices ? sendJson(res, 200, await o.notices.read()) : notWired(res, { error: 'notices state not available' }),
    }),
    route({
      method: 'POST', path: API.noticesSet, noQuery: true,
      body: { what: 'notices actions', limit: NOTICES_BODY_MAX, parse: parseNoticesAction, refused: 'not a notices action' },
      handle: async (_req, res, action) => {
        if (!o.notices) return notWired(res, { ok: false, error: 'notices state not available' } satisfies NoticesResult);
        sendJson(res, 200, { ok: true, notices: await o.notices.set(action.debrief) } satisfies NoticesResult);
      },
    }),
  ],
  wire: ({ stateDir }) => ({ notices: { read: () => readNotices(stateDir), set: (on) => setNotices(stateDir, on) } }),
};
