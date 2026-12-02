// #213 AC 2: whether the view offers to debrief a new agent session (the debrief notice), switched off from the
// notice itself. `commet open` picks a new port, so a new origin, every launch, so browser storage can't keep it:
// the answer lives in `.git/commet/notices.json`, served at `GET /api/notices` and set at `POST /api/notices-set`,
// as the tour's seen flag is (contract/tour.ts). It holds one boolean and nothing about the repo or the user.

export const NOTICES_SCHEMA = 'notices.1';

/** `GET /api/notices`, and the file's own shape: `debrief` is true (offered) until it is switched off. */
export interface NoticesView { schemaVersion: typeof NOTICES_SCHEMA; debrief: boolean }

/** `POST /api/notices-set`, exactly this body: the debrief notice on or off. */
export interface NoticesAction { debrief: boolean }

/** The largest `POST /api/notices-set` body, in bytes: `{"debrief":false}` is 17. */
export const NOTICES_BODY_MAX = 64;

/** 200 with the stored view, or 400 with a fixed reason (not a notices action). */
export type NoticesResult = { ok: true; notices: NoticesView } | { ok: false; error: string };

/** A NoticesView with exactly its keys, or null: anything else is refused, never coerced. Shared by the state file and the view. */
export function asNoticesView(v: unknown): NoticesView | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (Object.keys(o).sort().join(',') !== 'debrief,schemaVersion') return null;
  return o['schemaVersion'] === NOTICES_SCHEMA && typeof o['debrief'] === 'boolean' ? { schemaVersion: NOTICES_SCHEMA, debrief: o['debrief'] } : null;
}
