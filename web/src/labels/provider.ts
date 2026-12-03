// The label canvas's font (readable-fonts follow-up, "a font provider that measures and draws"): the bitmap font,
// or in the reader's reading font (OpenDyslexic or plain, ui/font-pref.ts) real canvas text, at native resolution
// and still outside the pixel pass (AGENTS.md Rule 4's reading-font exception). Every place that lays a label out
// (placement, panel avoidance, the co-change rails, debris) measures it here, so a label in a reading font is as
// wide as it's drawn and never overlaps or clips. Sizes are in font px: device px per font px is the label scale
// (overlay.ts fontScale). The bitmap is exactly the font.ts glyphs; a reading font's size follows the text size
// (accessibility settings S5). Text is only ever drawn as glyphs, never parsed as HTML.
import { getPref, subscribe, type TextSize, type UiFont } from '../ui/prefs.js';
import { FONT_HEIGHT, rasterText } from './font.js';
import { BITMAP_METRICS, measureWith, type LabelMetrics } from './metrics.js';

export { textHeight, textWidth } from './metrics.js';

export interface LabelFont extends LabelMetrics {
  /** Draws a line's ink, its top-left at (x, y) device px, `width(text)` font px wide, at px device px per font px. */
  ink(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, colour: string): void;
}

/** The bitmap font (font.ts), drawn as whole device-pixel blocks: exactly the label canvas before reading fonts. */
export const BITMAP: LabelFont = {
  ...BITMAP_METRICS,
  ink(ctx, text, x0, y0, px, colour) {
    const mask = rasterText(text);
    ctx.fillStyle = colour;
    for (let y = 0; y < mask.h; y++) {
      let run = -1;
      for (let x = 0; x <= mask.w; x++) {
        const on = x < mask.w && mask.bits[y * mask.w + x] === 1;
        if (on && run < 0) run = x;
        if (!on && run >= 0) { ctx.fillRect(x0 + run * px, y0 + y * px, (x - run) * px, px); run = -1; }
      }
    }
  },
};

/** What a reading font needs of a 2D context: measuring, and drawing for `ink`. */
export type TextContext = Pick<CanvasRenderingContext2D, 'font' | 'measureText'>;

/** The size text is measured at, in px: big, so a width scaled down to a label's size keeps its fraction. */
const REF = 100;
/** Glyphs reaching the font's highest and lowest ink, for a line's height (accents above caps aside). */
const REACH = 'HÅbdfghjklpqty|/()[]{}_';
/** Most widths kept per font; past this the cache starts over. */
const MAX_WIDTHS = 1024;

/**
 * A reading font as a label font: `family` is a CSS font-family list, `size` the reader's text size. Its em is the
 * bitmap's line, FONT_HEIGHT font px, at 100% (the UI's reading-font text is as big, font-pref.ts uiText), scaled by
 * the text size. `measure` measures (a canvas context); `ready` is false while the font file is still loading, so a
 * label measured in a fallback is drawn again when it has.
 */
export function readingFont(family: string, size: TextSize, measure: TextContext, ready = true): LabelFont {
  const em = (FONT_HEIGHT * Number(size)) / 100;
  const k = em / REF; // font px per measured px
  const font = (px: number) => `${px}px ${family}`;
  measure.font = font(REF);
  const reach = measure.measureText(REACH);
  const ascent = reach.actualBoundingBoxAscent, descent = reach.actualBoundingBoxDescent;
  const height = Math.ceil((ascent + descent) * k);
  // where ink starts left of the pen (a negative side bearing), and how wide it is, in measured px
  const extent = (text: string) => {
    measure.font = font(REF);
    const m = measure.measureText(text);
    const left = Math.max(0, m.actualBoundingBoxLeft);
    return { left, w: left + Math.max(m.width, m.actualBoundingBoxRight) };
  };
  const widths = new Map<string, number>();
  const width = (text: string): number => {
    let w = widths.get(text);
    if (w === undefined) {
      if (widths.size >= MAX_WIDTHS) widths.clear();
      widths.set(text, (w = text === '' ? 0 : extent(text).w * k));
    }
    return w;
  };
  return {
    key: `${family}|${size}|${ready ? 'ready' : 'loading'}`,
    width,
    height,
    ink(ctx, text, x, y, px, colour) {
      if (text === '') return;
      const left = extent(text).left * k * px, w = width(text) * px; // measured first: `measure` may be this context
      ctx.font = font(em * px);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.fillStyle = colour;
      // never wider than it was measured: a size whose rounding differs by a fraction is pressed to fit, not clipped
      ctx.fillText(text, x + left, y + ascent * k * px, Math.max(1, w - left));
    },
  };
}

/** The font each reading font's CSS uses: the page's `--ui-font` (style.css), as html[data-font] sets it. */
const cssFamily = (): string => getComputedStyle(document.documentElement).getPropertyValue('--ui-font').trim();

let measurer: CanvasRenderingContext2D | null = null;
let shown: { font: UiFont; size: TextSize; family: string; ready: boolean; label: LabelFont } | null = null;
const listeners = new Set<() => void>();
const changed = () => { for (const l of listeners) l(); };

/**
 * The label font now: the bitmap in the pixel font, else the reading font at the text size. A reading font still
 * loading is measured and drawn in its fallback, and onLabelFont's listeners are called once it has loaded.
 */
export function labelFont(): LabelFont {
  const font = getPref('font');
  if (font === 'pixel') return BITMAP;
  const size = getPref('textSize');
  if (shown && shown.font === font && shown.size === size && shown.ready) return shown.label;
  const family = shown && shown.font === font ? shown.family : cssFamily();
  if (!family) return BITMAP; // no reading font on the page (its stylesheet isn't loaded)
  const probe = `${REF}px ${family}`;
  const ready = document.fonts.check(probe);
  if (shown && shown.font === font && shown.size === size && shown.ready === ready) return shown.label;
  measurer ??= document.createElement('canvas').getContext('2d');
  if (!measurer) return BITMAP;
  shown = { font, size, family, ready, label: readingFont(family, size, measurer, ready) };
  if (!ready) void document.fonts.load(probe).then(changed, () => {}); // a font that fails to load stays in its fallback
  return shown.label;
}

measureWith(labelFont); // the layout's measures (metrics.ts textWidth, textHeight) are the label font's from here on

/**
 * Calls `redraw` whenever the labels' font changes: the reader picks another font or text size, or a reading font
 * finishes loading. The label canvas's own cache is keyed by the font, so a redraw is all it needs.
 */
export function onLabelFont(redraw: () => void): () => void {
  listeners.add(redraw);
  const off = subscribe((key) => { if (key === 'font' || key === 'textSize') redraw(); });
  return () => { listeners.delete(redraw); off(); };
}
