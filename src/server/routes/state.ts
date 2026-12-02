// The scan's own files, served as their bytes: `GET /api/snapshot` and `GET /api/layout` (R14).
import type { ServerResponse } from 'node:http';
import { API } from '../../core/contract/api.js';
import { readStateBytes } from '../../state/io.js';
import { NO_SNAPSHOT, STATE_FILES } from '../files.js';
import { send, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

const NO_LAYOUT = 'layout not available yet: run `commet scan` to write it';

export interface StateOptions {
  /** `<git-common-dir>/commet`, already checked by `stateDir()`. */
  stateDir: string;
}

export const state: Feature<StateOptions> = {
  routes: (o) => {
    const sendState = async (res: ServerResponse, name: string, missing: string): Promise<void> => {
      const body = await readStateBytes(o.stateDir, name);
      if (body === null) return sendJson(res, 404, { error: missing });
      send(res, 200, body, 'application/json; charset=utf-8');
    };
    return [
      route({ method: 'GET', path: API.snapshot, handle: async (_req, res) => sendState(res, STATE_FILES.snapshot, NO_SNAPSHOT) }),
      route({ method: 'GET', path: API.layout, handle: async (_req, res) => sendState(res, STATE_FILES.layout, NO_LAYOUT) }),
    ];
  },
  wire: ({ stateDir }) => ({ stateDir }),
};
