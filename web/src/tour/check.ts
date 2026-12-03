// The view's checks of the tour routes' answers (onboarding O5): a TourView with exactly its keys, and a
// TourResult. Anything else is refused, as every other answer is.
import { asTourView, type TourResult, type TourView } from '../../../src/core/contract/tour.js';
import type { Checked } from '../model/validate.js';

const SHAPE = 'expected { schemaVersion: "tour.1", seen: true or false }';

export function checkTour(v: unknown): Checked<TourView> {
  const t = asTourView(v);
  return t ? { ok: true, value: t } : { ok: false, errors: [SHAPE] };
}

export function checkTourResult(v: unknown): Checked<TourResult> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return { ok: false, errors: ['expected an object'] };
  const o = v as Record<string, unknown>;
  const keys = Object.keys(o).sort().join(',');
  if (o['ok'] === true && keys === 'ok,tour') {
    const t = asTourView(o['tour']);
    return t ? { ok: true, value: { ok: true, tour: t } } : { ok: false, errors: [`tour: ${SHAPE}`] };
  }
  if (o['ok'] === false && keys === 'error,ok' && typeof o['error'] === 'string') return { ok: true, value: { ok: false, error: o['error'] } };
  return { ok: false, errors: ['expected { ok: true, tour } or { ok: false, error }'] };
}
