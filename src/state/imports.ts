// GET /api/imports (#212, U14): the snapshot's import edges, external counts and unread files, with the path
// and home of each file they name, from the same snapshot/layout pair as the fog (#64's check).
import type { ImportView } from '../core/contract/imports.js';
import { CommetError, EXIT } from '../core/errors.js';
import { importsProblem, importView } from '../core/imports/index.js';
import { openFogSource } from './chart.js';

const DAMAGED = 'state error: .git/commet/snapshot.json is damaged or from another commet version; run `commet scan`';

/** The import view for the latest snapshot. A damaged record is a state error (a 500 with this message), never guessed around. */
export async function readImportView(repoDir: string): Promise<ImportView> {
  const { base } = await openFogSource(repoDir);
  if (base.snapshot.imports !== undefined && importsProblem(base.snapshot.imports, base) !== null) throw new CommetError(DAMAGED, EXIT.state);
  return importView(base);
}
