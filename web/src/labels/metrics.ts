// What the layout needs of the label font (provider.ts): a line's width and height in font px. Pure (no DOM), so the
// layout modules that run outside a page (debris/state.ts, under the plain tests) can measure through it. It measures
// in the bitmap font until provider.ts, loaded with the label canvas (overlay.ts), hands it the font now.
import { FONT_HEIGHT, textWidth as bitmapWidth } from './font.js';

export interface LabelMetrics {
  /** Names the font, its size and whether it has loaded: a cache of drawn labels is keyed by it. */
  readonly key: string;
  /** A line's ink width in font px. */
  width(text: string): number;
  /** A line's ink height in font px: the backing adds one font px above it, the line one more below (overlay.ts). */
  readonly height: number;
}

/** The bitmap font's measures (font.ts). */
export const BITMAP_METRICS: LabelMetrics = { key: 'pixel', width: bitmapWidth, height: FONT_HEIGHT };

let current: () => LabelMetrics = () => BITMAP_METRICS;

/** Where the label font now comes from (provider.ts sets it). */
export function measureWith(font: () => LabelMetrics): void {
  current = font;
}

/** A line's width in font px, in the label font now (for the layout that multiplies it by the label scale). */
export const textWidth = (text: string): number => current().width(text);
/** A line's ink height in font px, in the label font now. */
export const textHeight = (): number => current().height;
