// Onboarding O5 (docs/features/onboarding.md): whether this repo's first-run tour has been seen. The view
// shows the tour once per repo and remembers that across launches. `commet open` picks a new port, so a
// new origin, every launch, so browser storage can't remember it: the answer lives in
// `.git/commet/tour.json`, served at `GET /api/tour` and set at `POST /api/tour-seen`. It holds one
// boolean and nothing about the repo or the user.

export const TOUR_SCHEMA = 'tour.1';

/** `GET /api/tour`, and the file's own shape: `seen` is false until the tour has ended once (finished or skipped). */
export interface TourView { schemaVersion: typeof TOUR_SCHEMA; seen: boolean }

/**
 * `POST /api/tour-seen`, exactly this body: the tour ended and isn't started on its own again. There is
 * no way to unsee it from the view: the help control replays it without one.
 */
export interface TourSeenAction { seen: true }

/** The largest `POST /api/tour-seen` body, in bytes: `{"seen":true}` is 13. */
export const TOUR_BODY_MAX = 64;

/** 200 with the stored view, or 400 with a fixed reason (not a tour action). */
export type TourResult = { ok: true; tour: TourView } | { ok: false; error: string };

/** A TourView with exactly its keys, or null: anything else is refused, never coerced. Shared by the state file and the view. */
export function asTourView(v: unknown): TourView | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (Object.keys(o).sort().join(',') !== 'schemaVersion,seen') return null;
  return o['schemaVersion'] === TOUR_SCHEMA && typeof o['seen'] === 'boolean' ? { schemaVersion: TOUR_SCHEMA, seen: o['seen'] } : null;
}
