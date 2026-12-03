// Labels and UI text at native resolution, outside the pixel pass (art-direction §3): the bitmap
// font drawn as whole device-pixel blocks on a 2D canvas laid over the view, or the reader's reading font
// (provider.ts) drawn as canvas text there. Text is only ever drawn as glyphs, never parsed as HTML.
import { contrastColour } from '../settings/a11y.js';
import { UI_COLOURS } from '../ui/colours.js';
import { BITMAP, labelFont, type LabelFont } from './provider.js';
import type { Rect } from './place.js';

export interface Label {
  text: string;
  /** Anchor in device px of the label canvas. */
  x: number;
  y: number;
  align: 'left' | 'centre';
  colour: string;
}

/** Device px per font pixel for an upscale factor: labels grow with the image, never blur. */
export const fontScale = (upscale: number): number => Math.max(1, Math.floor(upscale / 2));
/** Line height in device px, in the label font now (provider.ts). */
export const lineHeight = (px: number, font: LabelFont = labelFont()): number => (font.height + 2) * px;

/** The box a label covers when drawn, its backing included, in device px of the label canvas. */
export function labelBox(label: Pick<Label, 'text' | 'x' | 'y' | 'align'>, px: number, font: LabelFont = labelFont()): Rect {
  const w = font.width(label.text) * px;
  return { x: (label.align === 'centre' ? label.x - w / 2 : label.x) - px, y: label.y - px, w: w + 2 * px, h: lineHeight(px, font) };
}

/**
 * Labels placed one by one, the first (the nearest planet's) kept where it is: in a reading font each later one that
 * would cover one before it moves up or down, as little as it can, to just clear of them, clear of `covers` (the open
 * panels) and inside the frame's H, since a reading font's lines are taller and wider than the bitmap's and two
 * planets' names could meet. One with no such place stays put. In the bitmap font they all stay exactly where placed.
 */
export function keepApart<T extends { x: number; y: number }>(labels: readonly T[], text: (l: T) => string, px: number, covers: readonly Rect[], H: number,
  font: LabelFont = labelFont()): T[] {
  if (font === BITMAP) return [...labels];
  const meets = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const boxes: Rect[] = [];
  return labels.map((l) => {
    const at = (y: number) => labelBox({ text: text(l), x: l.x, y, align: 'centre' }, px, font);
    const clear = (y: number) => { const b = at(y); return b.y >= 0 && b.y + b.h <= H && !boxes.some((o) => meets(b, o)) && !covers.some((c) => meets(b, c)); };
    const h = at(l.y).h;
    let y = l.y;
    if (boxes.some((o) => meets(at(l.y), o))) {
      // just below or just above each label placed (its backing starts a font px above its text)
      const ys = boxes.flatMap((o) => [o.y + o.h + px, o.y - h + px]).sort((a, b) => Math.abs(a - l.y) - Math.abs(b - l.y));
      y = ys.find(clear) ?? l.y;
    }
    boxes.push(at(y));
    return y === l.y ? l : { ...l, y };
  });
}

/**
 * The parts of the label canvas under these elements (the open panels, DOM laid over it), in its device
 * px (#169). A hidden element covers nothing.
 */
export function coveredBy(canvas: HTMLCanvasElement, els: readonly HTMLElement[]): Rect[] {
  const c = canvas.getBoundingClientRect();
  if (c.width === 0 || c.height === 0) return [];
  const kx = canvas.width / c.width, ky = canvas.height / c.height;
  return els.flatMap((e) => {
    const r = e.hidden ? null : e.getBoundingClientRect();
    return r && r.width > 0 && r.height > 0 ? [{ x: (r.left - c.left) * kx, y: (r.top - c.top) * ky, w: r.width * kx, h: r.height * ky }] : [];
  });
}

/** Draws one line of text: a backing (space, or a card's teal action; one font px of padding), then its ink in `font`. */
export function drawText(ctx: CanvasRenderingContext2D, label: Label, px: number, font: LabelFont = labelFont(), backing: string = UI_COLOURS.space): void {
  const w = font.width(label.text) * px;
  if (w === 0) return;
  const x0 = Math.round(label.align === 'centre' ? label.x - w / 2 : label.x);
  const y0 = Math.round(label.y);
  ctx.fillStyle = backing;
  ctx.fillRect(x0 - px, y0 - px, Math.ceil(w) + 2 * px, (font.height + 1) * px);
  font.ink(ctx, label.text, x0, y0, px, label.colour);
}

/** Most cached label bitmaps; past this the cache starts over (labels come and go with the view). */
const MAX_CACHED = 256;

/** The label canvas: same device size as the view canvas, stacked over it. */
export class LabelLayer {
  private readonly ctx: CanvasRenderingContext2D;
  /** One bitmap per text, colour, scale and font, so a frame blits labels instead of re-rasterising them. */
  private readonly cache = new Map<string, HTMLCanvasElement>();
  /** What the canvas shows now; an identical label set skips the redraw (a still frame, or orbits that moved no label a device px). */
  private shown = '';
  px = 1;

  constructor(readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
  }

  resize(deviceW: number, deviceH: number, cssW: string, cssH: string, upscale: number): void {
    if (this.canvas.width !== deviceW) this.canvas.width = deviceW;
    if (this.canvas.height !== deviceH) this.canvas.height = deviceH;
    this.canvas.style.width = cssW;
    this.canvas.style.height = cssH;
    this.px = fontScale(upscale);
    this.ctx.imageSmoothingEnabled = false;
    this.shown = ''; // resizing cleared the canvas
  }

  draw(labels: readonly Label[]): void {
    const px = this.px, font = labelFont();
    const placed = labels.map((l) => {
      const w = font.width(l.text) * px;
      return { l, x: Math.round(l.align === 'centre' ? l.x - w / 2 : l.x) - px, y: Math.round(l.y) - px };
    });
    const key = `${px}|${font.key}\n${placed.map(({ l, x, y }) => `${x},${y},${l.colour},${l.text}`).join('\n')}`;
    if (key === this.shown) return;
    this.shown = key;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const { l, x, y } of placed) {
      const id = `${px}|${font.key}|${l.colour}|${l.text}`;
      let bmp = this.cache.get(id);
      if (!bmp) {
        if (this.cache.size >= MAX_CACHED) this.cache.clear();
        this.cache.set(id, (bmp = bitmap(l.text, px, l.colour, font)));
      }
      this.ctx.drawImage(bmp, x, y);
    }
  }
}

/** One line of text with its backing (space, or a card's teal action: ui/card.ts), drawn at (px, px) on a canvas just big enough for it. */
function bitmap(text: string, px: number, colour: string, font: LabelFont, backing: string = UI_COLOURS.space): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(font.width(text) * px) + 2 * px);
  c.height = (font.height + 2) * px;
  const ctx = c.getContext('2d');
  if (ctx) drawText(ctx, { text, x: px, y: px, align: 'left', colour }, px, font, backing);
  return c;
}
/** A small canvas holding one line of bitmap-font text, for HUD controls; its accessible name lives in the DOM. */
export function textCanvas(text: string, px: number, dpr: number, colour: string, backing?: string): HTMLCanvasElement {
  const c = bitmap(text, px, contrastColour(colour), BITMAP, backing); // high contrast (accessibility settings S7): no dim UI text
  c.style.width = `${c.width / dpr}px`;
  c.style.height = `${c.height / dpr}px`;
  c.setAttribute('aria-hidden', 'true');
  return c;
}
