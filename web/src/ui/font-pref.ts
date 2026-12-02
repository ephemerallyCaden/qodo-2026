// The reader's UI font (docs/features/readable-fonts.md): the bitmap font (the default), or one of two reading fonts,
// OpenDyslexic or the system sans-serif, for people who find the pixel font hard to read. It's a reader's choice, not
// a proven aid. The choice is the prefs record's `font` key (prefs.ts), shown as `html[data-font]`, which switches the
// DOM text's `--ui-font` (style.css). The bitmap-drawn UI text (HUD, review panel, directory toggle, error screen, the
// demo's page) is drawn through uiText, and its hosts redraw on onFontChange. Planet and scene labels on the label
// canvas stay bitmap in every font. Text only ever goes in through textContent.
import { FONT_HEIGHT } from '../labels/font.js';
import { textCanvas } from '../labels/overlay.js';
import { getPref, subscribe, type UiFont } from './prefs.js';

export { FONTS, type UiFont } from './prefs.js';

/** Each font's name, as a control says it. */
export const FONT_NAMES: Readonly<Record<UiFont, string>> = { pixel: 'pixel', dyslexic: 'OpenDyslexic', plain: 'plain' };

/** The font the page shows now. */
export const uiFont = (): UiFont => getPref('font');

/** True when UI text is real text in a reading font, not the bitmap font. */
export const readingFont = (): boolean => uiFont() !== 'pixel';

/** Calls `redraw` after every change of font, for the hosts of bitmap-drawn text. */
export function onFontChange(redraw: (font: UiFont) => void): void {
  subscribe((key, prefs) => { if (key === 'font') redraw(prefs.font); });
}

/**
 * One line of UI text at the label scale (device px per font px): the bitmap font, or in a reading font the same
 * words as DOM text the bitmap's height, on the same space backing. Hidden from assistive tech, since its host names
 * itself in DOM text (an `.sr` span), unless `spoken`: in a reading font the words are then the name itself, said once.
 */
export function uiText(text: string, px: number, dpr: number, colour: string, spoken = false): HTMLElement {
  if (!readingFont()) return textCanvas(text, px, dpr, colour);
  const s = document.createElement('span');
  s.className = 'ui-text';
  s.textContent = text;
  s.style.color = colour;
  s.style.fontSize = `${(FONT_HEIGHT * px) / dpr}px`;
  s.style.padding = `${px / dpr}px`;
  if (!spoken) s.setAttribute('aria-hidden', 'true');
  return s;
}
