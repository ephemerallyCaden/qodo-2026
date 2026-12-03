// #213 AC 2: whether the debrief notice is offered: `.git/commet/notices.json`, `{ schemaVersion: 'notices.1',
// debrief }`, local to this clone like all state, as the tour's seen flag (src/state/tour.ts). Canonical JSON,
// mode 0600, written atomically through the state I/O, which refuses symlinks. A missing file means offered. A
// damaged one is a state error (exit 5), refused and never reset. It holds one boolean: nothing about the repo or
// the user (Rule 2).
import { join } from 'node:path';
import { canonicalJson } from '../core/canonical-json.js';
import { asNoticesView, NOTICES_SCHEMA, type NoticesView } from '../core/contract/notices.js';
import { CommetError, EXIT } from '../core/errors.js';
import { readStateBytes, writeAtomic } from './io.js';

export const NOTICES_FILE = 'notices.json';
/** A real file is a few dozen bytes; anything this big isn't one. */
const MAX_NOTICES_BYTES = 1024;

const damaged = (why: string) => new CommetError(`state error: .git/commet/${NOTICES_FILE} is unreadable (${why}); `
  + 'move it aside to have new agent sessions offered for a debrief again', EXIT.state);

/** Whether the debrief notice is offered; offered when there is no file yet. A damaged or symlinked file is refused. */
export async function readNotices(dir: string): Promise<NoticesView> {
  const bytes = await readStateBytes(dir, NOTICES_FILE);
  if (bytes === null) return { schemaVersion: NOTICES_SCHEMA, debrief: true };
  if (bytes.length > MAX_NOTICES_BYTES) throw damaged('too large');
  let v: unknown;
  try {
    v = JSON.parse(bytes.toString('utf8'));
  } catch {
    throw damaged('not JSON');
  }
  const view = asNoticesView(v);
  if (!view) throw damaged(`expected { "schemaVersion": "${NOTICES_SCHEMA}", "debrief": true or false }`);
  return view;
}

/**
 * Switches the debrief notice on or off (atomic, 0600) and answers the stored view. The file is read first, so a
 * damaged one is refused here too, never overwritten. Setting what is stored writes nothing.
 */
export async function setNotices(dir: string, debrief: boolean): Promise<NoticesView> {
  const had = await readNotices(dir);
  if (had.debrief === debrief) return had;
  const next: NoticesView = { schemaVersion: NOTICES_SCHEMA, debrief };
  writeAtomic(join(dir, NOTICES_FILE), canonicalJson(next));
  return next;
}
