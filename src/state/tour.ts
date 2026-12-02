// The first-run tour's "seen" flag (onboarding O5): `.git/commet/tour.json`, `{ schemaVersion: 'tour.1',
// seen }`, local to this clone like all state. Canonical JSON, mode 0600, written atomically through the
// state I/O, which refuses symlinks. A missing file means not seen. A damaged one is a state error
// (exit 5), refused and never reset. It holds one boolean: nothing about the repo or the user (Rule 2).
import { join } from 'node:path';
import { canonicalJson } from '../core/canonical-json.js';
import { asTourView, TOUR_SCHEMA, type TourView } from '../core/contract/tour.js';
import { CommetError, EXIT } from '../core/errors.js';
import { readStateBytes, writeAtomic } from './io.js';

export const TOUR_FILE = 'tour.json';
/** A real file is a few dozen bytes; anything this big isn't one. */
const MAX_TOUR_BYTES = 1024;

const damaged = (why: string) => new CommetError(`state error: .git/commet/${TOUR_FILE} is unreadable (${why}); `
  + 'move it aside to see the first-run tour again', EXIT.state);

/** Whether the tour was seen; not seen when there is no file yet. A damaged or symlinked file is refused. */
export async function readTour(dir: string): Promise<TourView> {
  const bytes = await readStateBytes(dir, TOUR_FILE);
  if (bytes === null) return { schemaVersion: TOUR_SCHEMA, seen: false };
  if (bytes.length > MAX_TOUR_BYTES) throw damaged('too large');
  let v: unknown;
  try {
    v = JSON.parse(bytes.toString('utf8'));
  } catch {
    throw damaged('not JSON');
  }
  const view = asTourView(v);
  if (!view) throw damaged(`expected { "schemaVersion": "${TOUR_SCHEMA}", "seen": true or false }`);
  return view;
}

/**
 * Records that the tour was seen (atomic, 0600) and answers the stored view. The file is read first, so a
 * damaged one is refused here too, never overwritten. A second call writes nothing.
 */
export async function markTourSeen(dir: string): Promise<TourView> {
  const had = await readTour(dir);
  if (had.seen) return had;
  const seen: TourView = { schemaVersion: TOUR_SCHEMA, seen: true };
  writeAtomic(join(dir, TOUR_FILE), canonicalJson(seen));
  return seen;
}
