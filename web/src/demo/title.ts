// The title's pixels (docs/features/title-logo.md W1–W4): the wordmark, and in the bitmap font the pitch,
// Play, the DEMO label and the settings button, drawn on the view's own grid. The centred hero keeps an empty
// slot of each one's size in its layout; every slot is painted into one canvas the size of the view canvas,
// stacked over the hero, at the slot's place rounded to the nearest line of the view's grid. One layer, not a
// canvas per slot: a fractional CSS offset per canvas drifted a device px at ×3 in Chromium (logo lab). The h1
// keeps its text, "Commet", and the layer is aria-hidden. In a reading font (font-pref.ts) the pitch, Play,
// DEMO and settings are their own DOM text (ui/bitmap.ts paintBitmap, readable-fonts R3) and only the wordmark
// is painted. The reader's text size (accessibility settings S5) grows the text, never the wordmark.
import { FONT_HEIGHT } from '../labels/font.js';
import { fontScale } from '../labels/overlay.js';
import { contrastColour, textPx } from '../settings/a11y.js';
import { UI_COLOURS } from '../ui/colours.js';
import { byId } from '../ui/dom.js';
import { readingFont } from '../ui/font-pref.js';
import { bodyBoxes, panelBox, type Box } from './panel.js';
import { chooseLockup, snapToGrid, textMark, WORDMARK, type Grid, type Lockup, type PixelMark } from './wordmark.js';

const dprNow = () => devicePixelRatio || 1;

/**
 * The least the pitch and Play are drawn, in CSS px per line of FONT_HEIGHT font pixels: the size a reading font
 * gives them (ui/bitmap.ts paintBitmap, FONT_HEIGHT × data-px), so the hero's text is big in every font.
 */
export const PITCH_MIN_CSS = 22, PLAY_MIN_CSS = 28;

/** The pitch's device px per font pixel: the labels' scale (fontScale), but never under PITCH_MIN_CSS a line. */
export const pitchScale = (scale: number, dpr: number): number => Math.max(Math.ceil((PITCH_MIN_CSS * dpr) / FONT_HEIGHT), fontScale(scale));

/** Play's device px per font pixel at 100% text: PLAY_MIN_CSS a line at least, rounded up to whole steps of the view's grid `k`. */
export const playScale = (k: number, dpr: number): number => k * Math.ceil((PLAY_MIN_CSS * dpr) / FONT_HEIGHT / k);

/** `px`, made smaller only as far as a mark `w` font pixels wide needs to fit `room` device px (never under 1). */
export const fitWidth = (px: number, w: number, room: number): number => Math.max(1, Math.min(px, Math.floor(room / w)));

/**
 * DEMO's and settings' device px per font pixel (and Play's, from playScale's `px`): the view's scale `k`, times the
 * reader's text size in whole steps of it, rounded down, so they stay on the view's grid (S5's whole-pixel steps,
 * title-logo W4): 200% doubles them, and 150%, which would put them between grid lines, leaves them at k.
 */
export const sceneTextScale = (k: number, px = textPx(k)): number => k * Math.max(1, Math.floor(px / k));

/** Paints a mark at device (x, y), `px` device px per mark pixel, in runs of one colour. */
function paintMark(ctx: CanvasRenderingContext2D, m: PixelMark, x0: number, y0: number, px: number): void {
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w;) {
      const c = m.px[y * m.w + x];
      let end = x + 1;
      while (end < m.w && m.px[y * m.w + end] === c) end++;
      if (c) {
        ctx.fillStyle = c;
        ctx.fillRect(x0 + x * px, y0 + y * px, (end - x) * px, px);
      }
      x = end;
    }
  }
}

interface Slot { el: HTMLElement; mark: PixelMark; px: number }

/** The still's internal pixels, top row first (View.pixels()), once it's drawn; null before. */
export type StillFrame = () => { width: number; height: number; rgba: ArrayLike<number> } | null;

const SPACE = [1, 3, 5].map((i) => parseInt(UI_COLOURS.space.slice(i, i + 2), 16));

/** The title's pixel layer. `grid` says where the view's grid is now (the view once it's drawn, a prediction before). */
export class TitlePixels {
  private readonly title = byId<HTMLElement>('demo-title');
  private readonly hero: HTMLElement;
  private readonly layer = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D | null;
  /** The panel's own canvas, under the hero (whose controls draw their own fills and frames over it). */
  private readonly backing = document.createElement('canvas');
  private readonly bctx: CanvasRenderingContext2D | null;
  private readonly name = byId<HTMLElement>('demo-name');
  private slots: Slot[] = [];
  private readonly observer: ResizeObserver | null;
  private readonly added: MutationObserver | null;
  /** The lockup painted last (the tests and the page read it as data-lockup on the h1). */
  lockup: Lockup = 'stacked';
  /** The panel round the hero (panel.ts), in internal pixels of the still; null until the still is drawn. */
  panel: Box | null = null;

  constructor(private readonly grid: () => Grid, private readonly still: StillFrame = () => null) {
    this.hero = this.title.querySelector<HTMLElement>('.hero')!;
    this.layer.id = 'title-pixels';
    this.layer.setAttribute('aria-hidden', 'true');
    this.title.append(this.layer);
    this.ctx = this.layer.getContext('2d');
    this.backing.id = 'title-panel';
    this.backing.setAttribute('aria-hidden', 'true');
    this.title.prepend(this.backing);
    this.bctx = this.backing.getContext('2d');
    this.hero.addEventListener('scroll', () => this.draw(), { passive: true });
    // Anything else in the hero changes height with the text size and the reading font, and the hero can gain
    // parts: choose the lockup again then (W2). Every child but the h1, whose height is the lockup's own, is
    // watched, and so is every child added later.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.paint());
    this.observer = observer;
    const watch = (el: Element) => { if (el !== this.name) observer?.observe(el); };
    for (const el of this.hero.children) watch(el);
    this.added = typeof MutationObserver === 'undefined' ? null : new MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes) if (n instanceof Element) watch(n);
      this.paint();
    });
    this.added?.observe(this.hero, { childList: true });
  }

  /** Lays the slots out for the current grid and font, chooses the lockup, and draws. */
  paint(): void {
    const { k } = this.grid(), dpr = dprNow();
    this.hero.style.setProperty('--title-px', `${k / dpr}px`); // the hero's spacing, in internal pixels (demo.css)
    const hosts = [...this.hero.querySelectorAll<HTMLElement>('.bitmap-host[data-scale]')];
    const room = this.room();
    this.slots = [];
    for (const host of hosts) {
      host.querySelector(':scope > .title-slot')?.remove();
      if (readingFont()) continue; // real text in the font (paintBitmap)
      const text = host.dataset['text'] ?? '';
      // Play is space on its teal fill, its backing the button's own; the rest on a space backing, as labels are
      const mark = host.id === 'demo-play' ? textMark(text, UI_COLOURS.space, null)
        : textMark(text, contrastColour(host.classList.contains('accent') ? UI_COLOURS.accent : UI_COLOURS.ink));
      // at the reader's text size: the pitch by whole device px, as every bitmap text (textPx), and only as wide as
      // the window; DEMO, settings and Play by whole grid steps
      const scale = host.dataset['scale'];
      const px = scale === 'scene' ? sceneTextScale(k) : scale === 'play' ? sceneTextScale(k, textPx(playScale(k, dpr)))
        : fitWidth(textPx(pitchScale(k, dpr)), mark.w, Math.floor(room * dpr));
      this.slots.push({ el: this.slot(host, mark, px, true), mark, px });
    }
    // Stacked unless it makes the hero scroll, then side by side when that fits (W2).
    const word = this.slot(this.name, WORDMARK.stacked, k, false);
    const stackedScrolls = this.hero.scrollHeight > this.hero.clientHeight;
    this.lockup = chooseLockup({ stackedScrolls, sideWidth: (WORDMARK.side.w * k) / dpr, room });
    if (this.lockup === 'side') this.slot(this.name, WORDMARK.side, k, false);
    this.name.dataset['lockup'] = this.lockup;
    this.slots.push({ el: this.name.querySelector<HTMLElement>(':scope > .title-slot') ?? word, mark: WORDMARK[this.lockup], px: k });
    this.panel = this.panelNow();
    this.draw();
  }

  /**
   * The panel behind the hero: the hero's box on the still's grid, grown so that no body on the still (its scene
   * pixels and the planets' names on the label canvas) is cut by the panel's edge (panel.ts). Null before the still.
   */
  private panelNow(): Box | null {
    const f = this.still(), g = this.grid(), dpr = dprNow();
    if (!f || f.width * g.k !== g.width || f.height * g.k !== g.height) return null;
    const { width: w, height: h, rgba } = f, occupied = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (rgba[i * 4] !== SPACE[0] || rgba[i * 4 + 1] !== SPACE[1] || rgba[i * 4 + 2] !== SPACE[2]) occupied[i] = 1;
    const labels = document.getElementById('labels') as HTMLCanvasElement | null;
    const lctx = labels && labels.width > 0 && labels.height > 0 ? labels.getContext('2d') : null;
    if (labels && lctx) {
      const lr = labels.getBoundingClientRect(), d = lctx.getImageData(0, 0, labels.width, labels.height).data;
      const sx = lr.width / labels.width, sy = lr.height / labels.height;
      for (let y = 0; y < labels.height; y++) {
        const iy = Math.floor(((lr.top + (y + 0.5) * sy - g.top) * dpr) / g.k);
        if (iy < 0 || iy >= h) continue;
        for (let x = 0; x < labels.width; x++) {
          if (!d[(y * labels.width + x) * 4 + 3]) continue;
          const ix = Math.floor(((lr.left + (x + 0.5) * sx - g.left) * dpr) / g.k);
          if (ix >= 0 && ix < w) occupied[iy * w + ix] = 1;
        }
      }
    }
    // the hero's content (its padding is open space), and one internal pixel round it
    const r = this.hero.getBoundingClientRect(), st = getComputedStyle(this.hero), px = parseFloat;
    const cell = (css: number, from: number) => ((css - from) * dpr) / g.k;
    const hero = { x0: Math.floor(cell(r.left + px(st.paddingLeft), g.left)) - 1, y0: Math.floor(cell(r.top + px(st.paddingTop), g.top)) - 1,
      x1: Math.ceil(cell(r.right - px(st.paddingRight), g.left)) + 1, y1: Math.ceil(cell(r.bottom - px(st.paddingBottom), g.top)) + 1 };
    return panelBox(hero, bodyBoxes(occupied, w, h));
  }

  /** The CSS px the hero's content may span: the title's content box, less the hero's own padding. */
  private room(): number {
    const t = getComputedStyle(this.title), h = getComputedStyle(this.hero), px = parseFloat;
    return this.title.clientWidth - px(t.paddingLeft) - px(t.paddingRight) - px(h.paddingLeft) - px(h.paddingRight);
  }

  /** Draws every slot at its place rounded to the view's grid, clipped to the hero's inner box. */
  draw(): void {
    const g = this.grid(), dpr = dprNow(), ctx = this.ctx;
    for (const canvas of [this.layer, this.backing]) {
      if (canvas.width !== g.width) canvas.width = g.width;
      if (canvas.height !== g.height) canvas.height = g.height;
      canvas.style.left = `${g.left}px`;
      canvas.style.top = `${g.top}px`;
      canvas.style.width = `${g.width / dpr}px`;
      canvas.style.height = `${g.height / dpr}px`;
    }
    const c = this.hero.getBoundingClientRect();
    const b = this.bctx;
    if (b) {
      // the panel in space, on the grid; before the still, the hero's own box
      const p = this.panel;
      b.clearRect(0, 0, g.width, g.height);
      b.fillStyle = UI_COLOURS.space;
      if (p) b.fillRect(p.x0 * g.k, p.y0 * g.k, (p.x1 - p.x0) * g.k, (p.y1 - p.y0) * g.k);
      else b.fillRect((c.left - g.left) * dpr, (c.top - g.top) * dpr, c.width * dpr, c.height * dpr);
    }
    if (!ctx) return;
    ctx.clearRect(0, 0, g.width, g.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect((c.left + this.hero.clientLeft - g.left) * dpr, (c.top + this.hero.clientTop - g.top) * dpr, this.hero.clientWidth * dpr, this.hero.clientHeight * dpr);
    ctx.clip();
    for (const s of this.slots) {
      const r = s.el.getBoundingClientRect();
      paintMark(ctx, s.mark, snapToGrid((r.left - g.left) * dpr, g.k), snapToGrid((r.top - g.top) * dpr, g.k), s.px);
    }
    ctx.restore();
  }

  /** The host's slot: an empty, unspoken block of the mark's CSS size, first (text) or last (the h1, after its name). */
  private slot(host: HTMLElement, mark: PixelMark, px: number, first: boolean): HTMLElement {
    host.querySelector(':scope > .title-slot')?.remove();
    const el = document.createElement('span');
    el.className = 'title-slot';
    el.setAttribute('aria-hidden', 'true');
    el.style.width = `${(mark.w * px) / dprNow()}px`;
    el.style.height = `${(mark.h * px) / dprNow()}px`;
    if (first) host.prepend(el);
    else host.append(el);
    return el;
  }

  /** After Play: the title is hidden for good, so stop following it. */
  stop(): void {
    this.observer?.disconnect();
    this.added?.disconnect();
  }
}
