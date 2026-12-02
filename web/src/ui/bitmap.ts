// Bitmap-font text for DOM hosts (live-demo L3, onboarding O6): an element's `data-text` drawn in the bitmap
// font outside the pixel pass, with its own text kept as its accessible name. Text only ever goes in through
// textContent.
import { textCanvas } from '../labels/overlay.js';
import { UI_COLOURS } from './colours.js';

const dprNow = () => devicePixelRatio || 1;

/**
 * Draws an element's `data-text` in the bitmap font at `data-px` CSS px per font pixel, in the accent
 * colour for `.accent`, and keeps its own text as its accessible name (screen-reader only).
 */
export function paintBitmap(el: HTMLElement, dpr = dprNow()): void {
  const text = el.dataset['text'];
  if (!text) return;
  const px = Math.max(1, Math.round(Number(el.dataset['px'] ?? 2) * dpr));
  if (!el.querySelector(':scope > .sr')) {
    const sr = document.createElement('span');
    sr.className = 'sr';
    sr.textContent = el.textContent;
    el.replaceChildren(sr);
  }
  el.querySelector(':scope > canvas.bitmap')?.remove();
  const c = textCanvas(text, px, dpr, el.classList.contains('accent') ? UI_COLOURS.accent : UI_COLOURS.ink);
  c.classList.add('bitmap');
  el.prepend(c);
}

/** Every bitmap-text element under `root`, drawn again (at load, and when the device pixel ratio changes). */
export function paintAll(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>('.bitmap-host')) paintBitmap(el);
}
