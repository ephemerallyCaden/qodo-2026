// Bitmap-font text for DOM hosts (live-demo L3, onboarding O6): an element's `data-text` drawn in the bitmap
// font outside the pixel pass, with its own text kept as its accessible name. In the reader's reading font
// (font-pref.ts, readable-fonts R3) it is real text instead. Text only ever goes in through textContent.
import { FONT_HEIGHT } from '../labels/font.js';
import { textCanvas } from '../labels/overlay.js';
import { textPx } from '../settings/a11y.js';
import { UI_COLOURS } from './colours.js';
import { readingFont } from './font-pref.js';

const dprNow = () => devicePixelRatio || 1;

/**
 * Draws an element's `data-text` in the bitmap font at `data-px` CSS px per font pixel, in the accent
 * colour for `.accent`, and keeps its own text as its accessible name (screen-reader only). In a reading
 * font it is DOM text the bitmap's height instead, said and present once: a control (a button or link) shows
 * the same short words, named by its own text (aria-label); anything else shows its own text, its name. A
 * `.logo` stays bitmap in every font. The name is kept as `data-name` from the first draw. A host with
 * `data-scale` (the demo title card's) gets its name here and, in the bitmap font, its pixels from
 * demo/title.ts, on the view's grid (title-logo W4).
 */
export function paintBitmap(el: HTMLElement, dpr = dprNow()): void {
  const text = el.dataset['text'];
  if (!text) return;
  const cssPx = Number(el.dataset['px'] ?? 2);
  const base = Math.max(1, Math.round(cssPx * dpr));
  // the reader's text size (accessibility settings S5), in whole device px; the wordmark is a logo and keeps its size
  const px = el.classList.contains('logo') ? base : textPx(base);
  const name = el.dataset['name'] ?? (el.dataset['name'] = el.querySelector(':scope > .sr')?.textContent ?? el.textContent ?? '');
  if (el.dataset['named'] !== undefined) { el.removeAttribute('aria-label'); delete el.dataset['named']; } // only a name this set
  if (readingFont() && !el.classList.contains('logo')) {
    const control = el instanceof HTMLButtonElement || el instanceof HTMLAnchorElement;
    el.textContent = control ? text : name;
    if (control && name !== text && !el.hasAttribute('aria-label')) { el.setAttribute('aria-label', name); el.dataset['named'] = ''; }
    el.style.fontSize = `${(FONT_HEIGHT * cssPx * px) / base}px`;
    return;
  }
  el.style.fontSize = '';
  if (!el.querySelector(':scope > .sr')) {
    const sr = document.createElement('span');
    sr.className = 'sr';
    sr.textContent = name;
    el.replaceChildren(sr);
  }
  el.querySelector(':scope > canvas.bitmap')?.remove();
  if (el.dataset['scale']) return; // the title card's: drawn on the view's grid by demo/title.ts (title-logo W4)
  const c = textCanvas(text, px, dpr, el.classList.contains('accent') ? UI_COLOURS.accent : UI_COLOURS.ink);
  c.classList.add('bitmap');
  el.prepend(c);
}

/** Every bitmap-text element under `root`, drawn again (at load, and when the device pixel ratio changes). */
export function paintAll(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>('.bitmap-host')) paintBitmap(el);
}
