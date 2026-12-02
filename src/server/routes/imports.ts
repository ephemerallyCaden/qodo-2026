// #212 (U14): import edges for the connections panel, `GET /api/imports`.
import { API } from '../../core/contract/api.js';
import type { ImportView } from '../../core/contract/imports.js';
import { readImportView } from '../../state/imports.js';
import { notWired, sendJson } from '../http.js';
import { route, type Feature } from './route.js';

export interface ImportOptions {
  /** #212 (U14): the import view, from the same pair as the fog. Without it, `GET /api/imports` answers 501. */
  imports?: () => Promise<ImportView>;
}

export const imports: Feature<ImportOptions> = {
  routes: (o) => [
    route({
      method: 'GET', path: API.imports,
      handle: async (_req, res) => o.imports
        ? sendJson(res, 200, await o.imports())
        : notWired(res, { error: 'import view not available' }),
    }),
  ],
  wire: ({ repoDir }) => ({ imports: () => readImportView(repoDir) }),
};
