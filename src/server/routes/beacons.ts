// #79 (R10): captain's log beacons, `GET /api/beacons` and `POST /api/beacon`, in .git/commet/beacons.json
// through the module `commet beacon` uses (src/state/beacons.ts).
import { API } from '../../core/contract/api.js';
import { beaconTextProblem } from '../../core/beacons.js';
import type { BeaconAction, BeaconResult, BeaconView } from '../../core/contract/beacons.js';
import { isSha } from '../../core/sha.js';
import type { FileId } from '../../core/snapshot/types.js';
import { applyBeacon, readBeacons } from '../../state/beacons.js';
import { FILE_ID } from '../guard.js';
import { notWired, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

export interface BeaconOptions {
  /** #79 (R10): the beacon view. Without it, `GET /api/beacons` answers 501. */
  beacons?: () => Promise<BeaconView>;
  /**
   * #79 (R10): one note left on a file. Without it, `POST /api/beacon` answers 501. Its result maps to
   * 200, 409 (an `at` the snapshot doesn't know: refetch) or 400, as a chart write's does.
   */
  beacon?: (action: BeaconAction) => Promise<BeaconResult>;
}

/**
 * A `BeaconAction` (#79) with exactly the contract's keys, or null: a file id, the head the view
 * shows and a string note. The note's own rule (length, one plain line) is beaconTextProblem's.
 */
export function parseBeaconAction(value: unknown): BeaconAction | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  if (Object.keys(o).sort().join(',') !== 'at,fileId,text') return null;
  const { at, fileId, text } = o;
  return isSha(at) && typeof fileId === 'string' && FILE_ID.test(fileId) && typeof text === 'string'
    ? { fileId: fileId as FileId, at, text } : null;
}

export const beacons: Feature<BeaconOptions> = {
  routes: (o) => [
    /**
     * #79: one note. The text is user input: checked here, and again where it's stored, against one
     * rule (beaconTextProblem), refused rather than rewritten, and only ever echoed back as JSON data.
     */
    route({
      method: 'POST', path: API.beacon,
      body: { what: 'beacons', parse: parseBeaconAction, refused: 'not a beacon' },
      handle: async (_req, res, action) => {
        const problem = beaconTextProblem(action.text);
        if (problem) return sendJson(res, 400, { ok: false, error: problem });
        if (!o.beacon) return notWired(res, { ok: false, error: 'beacon writes are not available' } satisfies BeaconResult);
        const result = await o.beacon(action);
        // No event here either: the watcher announces the beacons.json change to every view.
        sendJson(res, result.ok ? 200 : result.head !== undefined ? 409 : 400, result);
      },
    }),
    route({
      method: 'GET', path: API.beacons,
      handle: async (_req, res) => o.beacons
        ? sendJson(res, 200, await o.beacons())
        : notWired(res, { error: 'beacon view not available' }),
    }),
  ],
  wire: ({ repoDir }) => ({ beacons: () => readBeacons(repoDir), beacon: (action) => applyBeacon(repoDir, action) }),
};
