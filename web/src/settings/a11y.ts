// The accessibility settings' own keys in the prefs record (docs/features/accessibility-settings.md S5–S8, S11; the
// record is web/src/ui/prefs.ts, which checks each key on its own): text size, spacing, high-contrast UI and the
// motion controls, plus what the UI's text needs of them. The font key is readable-fonts'. The page-wide keys are
// html data attributes that the settings stylesheet reads, set only away from their default, so with every setting
// at its default the page is exactly as it was (S10). Live mode follows the motion keys (live.ts).
import { UI_COLOURS } from '../ui/colours.js';
import { getPref, setPref, subscribe, type Contrast, type PrefKey, type Prefs, type Spacing, type TextSize } from '../ui/prefs.js';

export { CONTRASTS, SPACINGS, TEXT_SIZES, type Contrast, type Spacing, type TextSize } from '../ui/prefs.js';

/** One key of the prefs record: its value now, a change (applied, saved, told), and a listener for its changes. */
export interface Pref<T> { get(): T; set(v: T): boolean; subscribe(fn: (v: T) => void): () => void }

/** One key of the record as a Pref (a tier 2 section's module makes its own with it). */
export function pref<K extends PrefKey>(key: K): Pref<Prefs[K]> {
  return {
    get: () => getPref(key),
    set: (v) => setPref(key, v),
    subscribe: (fn) => subscribe((k, prefs) => { if (k === key) fn(prefs[key]); }),
  };
}

export const textSize: Pref<TextSize> = pref('textSize');
export const spacing: Pref<Spacing> = pref('spacing');
export const contrast: Pref<Contrast> = pref('contrast');
/** S8: null follows the system's prefers-reduced-motion; true or false is the reader's choice, which wins over it. */
export const reduceMotion: Pref<boolean | null> = pref('reduceMotion');
/** S8: holds every layer still (orbits, spin, drones, debris drift); the camera still glides. */
export const pauseAnimation: Pref<boolean> = pref('pauseAnimation');
/** S8: no one-shot events (fog fronts and the planet-clear pulse, debris sweeps); the loop runs on. */
export const noFlashes: Pref<boolean> = pref('noFlashes');

/**
 * The UI's bitmap text scale at a text size: device px per font px, whole numbers so it stays crisp (S5). The
 * default is `px` itself; a larger size is at least one device px more.
 */
export function textPx(px: number, size: TextSize = textSize.get()): number {
  return size === '100' ? px : Math.max(px + 1, Math.round((px * Number(size)) / 100));
}

/**
 * A UI text colour under high contrast (S7): the dim secondary text, 6.9:1 on space, is drawn in the cloud's
 * cream instead (14:1), so every UI text is at least 7:1. Any other colour is already.
 */
export function contrastColour(colour: string, high: boolean = contrast.get() === 'high'): string {
  return high && colour === UI_COLOURS.dim ? UI_COLOURS.dimHigh : colour;
}
