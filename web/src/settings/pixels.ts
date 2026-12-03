// The pixel size: the pixel pass's internal height (art-direction §3, model/pixels.ts), 120 to 480 rows, which the
// HUD's "pixels" slider set until the human's mockup B moved it into the settings dialog's Reading pane. It's a
// setting of this page only, as it was in the HUD: not in the prefs record, back to its default on a reload or a Reset.
// Live mode follows it (live.ts); test mode never shows the dialog, so its pixel pass is as it was.
import { PIXEL_HEIGHT } from '../model/pixels.js';
import { el } from './controls.js';
import { addSection } from './sections.js';

let height: number = PIXEL_HEIGHT.default;
const listeners: ((h: number) => void)[] = [];

/** The internal height now, in rows. */
export const pixelHeightNow = (): number => height;

/** Calls `fn` with the internal height at every change. */
export function onPixelHeight(fn: (h: number) => void): void { listeners.push(fn); }

let slider: HTMLInputElement | null = null;
let shown: HTMLElement | null = null;
const show = () => {
  if (slider) slider.value = String(height);
  if (shown) shown.textContent = String(height);
};
const set = (h: number) => {
  height = h;
  show();
  for (const fn of listeners) fn(h);
};

addSection({
  pane: 'reading',
  order: 0,
  build() {
    const row = el('label', 'row slide');
    const input = el('input');
    input.id = 'pixel';
    input.type = 'range';
    input.min = String(PIXEL_HEIGHT.min);
    input.max = String(PIXEL_HEIGHT.max);
    input.step = '1';
    const value = el('span', 'value');
    value.setAttribute('aria-hidden', 'true'); // the slider says its own value
    const control = el('span', 'control');
    control.append(input, value);
    row.append(el('span', 'label', 'Pixel size'), control);
    slider = input;
    shown = value;
    input.addEventListener('input', () => set(Number(input.value)));
    show();
    return row;
  },
  sync: show,
  reset: () => {
    if (height !== PIXEL_HEIGHT.default) set(PIXEL_HEIGHT.default);
    return [];
  },
});
