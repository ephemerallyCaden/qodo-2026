// The title card's pixels (docs/features/title-logo.md W1–W4): the wordmark, and in the bitmap font the
// pitch, the DEMO label and Play, drawn on the view's own grid. The card keeps an empty slot of each one's
// size in its layout; every slot is painted into one canvas the size of the view canvas, stacked over the
// card, at the slot's place rounded to the nearest line of the view's grid. One layer, not a canvas per
// slot: a fractional CSS offset per canvas drifted a device px at ×3 in Chromium (logo lab). The h1 keeps
// its text, "Commet", and the layer is aria-hidden. In a reading font (font-pref.ts) the pitch, DEMO and
// Play are their own DOM text (ui/bitmap.ts paintBitmap, readable-fonts R3) and only the wordmark is painted.
// The reader's text size (accessibility settings S5) grows the text, never the wordmark.
import { fontScale } from '../labels/overlay.js';
import { contrastColour, textPx } from '../settings/a11y.js';
import { UI_COLOURS } from '../ui/colours.js';
import { byId } from '../ui/dom.js';
import { readingFont } from '../ui/font-pref.js';
import { chooseLockup, snapToGrid, textMark, WORDMARK, type Grid, type Lockup, type PixelMark } from './wordmark.js';

const dprNow = () => devicePixelRatio || 1;

/** The pitch's device px per font pixel (title-logo D3): the labels' scale (fontScale), but never under 2 CSS px. */
export const pitchScale = (scale: number, dpr: number): number => Math.max(Math.round(2 * dpr), fontScale(scale));

/**
 * DEMO's and Play's device px per font pixel: the view's scale `k`, times the reader's text size in whole steps of
 * it, rounded down, so they stay on the view's grid (S5's whole-pixel steps, title-logo W4): 200% doubles them, and
 * 150%, which would put them between grid lines, leaves them at k.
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

/** The title's pixel layer. `grid` says where the view's grid is now (the view once it's drawn, a prediction before). */
export class TitlePixels {
  private readonly title = byId<HTMLElement>('demo-title');
  private readonly card: HTMLElement;
  private readonly layer = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly name = byId<HTMLElement>('demo-name');
  private slots: Slot[] = [];
  private readonly observer: ResizeObserver | null;
  private readonly added: MutationObserver | null;
  /** The lockup painted last (the tests and the page read it as data-lockup on the h1). */
  lockup: Lockup = 'stacked';

  constructor(private readonly grid: () => Grid) {
    this.card = this.title.querySelector<HTMLElement>('.card')!;
    this.layer.id = 'title-pixels';
    this.layer.setAttribute('aria-hidden', 'true');
    this.title.append(this.layer);
    this.ctx = this.layer.getContext('2d');
    this.card.addEventListener('scroll', () => this.draw(), { passive: true });
    // Anything else in the card changes height with the text size and the reading font, and the card can gain
    // parts (an accessibility settings link): choose the lockup again then (W2). Every child but the h1, whose
    // height is the lockup's own, is watched, and so is every child added later.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.paint());
    this.observer = observer;
    const watch = (el: Element) => { if (el !== this.name) observer?.observe(el); };
    for (const el of this.card.children) watch(el);
    this.added = typeof MutationObserver === 'undefined' ? null : new MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes) if (n instanceof Element) watch(n);
      this.paint();
    });
    this.added?.observe(this.card, { childList: true });
  }

  /** Lays the slots out for the current grid and font, chooses the lockup, and draws. */
  paint(): void {
    const { k } = this.grid(), dpr = dprNow();
    this.card.style.setProperty('--title-px', `${k / dpr}px`); // the card's spacing, in internal pixels (demo.css)
    const hosts = [...this.card.querySelectorAll<HTMLElement>('.bitmap-host[data-scale]')];
    this.slots = [];
    for (const host of hosts) {
      host.querySelector(':scope > .title-slot')?.remove();
      if (readingFont()) continue; // real text in the font (paintBitmap)
      // at the reader's text size: the pitch by whole device px, as every bitmap text (textPx), DEMO and Play by whole grid steps
      const px = host.dataset['scale'] === 'scene' ? sceneTextScale(k) : textPx(pitchScale(k, dpr));
      const mark = textMark(host.dataset['text'] ?? '', contrastColour(host.classList.contains('accent') ? UI_COLOURS.accent : UI_COLOURS.ink));
      this.slots.push({ el: this.slot(host, mark, px, true), mark, px });
    }
    // Stacked unless it makes the card scroll, then side by side when that fits (W2).
    const word = this.slot(this.name, WORDMARK.stacked, k, false);
    const stackedScrolls = this.card.scrollHeight > this.card.clientHeight;
    const style = getComputedStyle(this.card);
    const room = this.card.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    this.lockup = chooseLockup({ stackedScrolls, sideWidth: (WORDMARK.side.w * k) / dpr, room });
    if (this.lockup === 'side') this.slot(this.name, WORDMARK.side, k, false);
    this.name.dataset['lockup'] = this.lockup;
    this.slots.push({ el: this.name.querySelector<HTMLElement>(':scope > .title-slot') ?? word, mark: WORDMARK[this.lockup], px: k });
    this.draw();
  }

  /** Draws every slot at its place rounded to the view's grid, clipped to the card's inner box. */
  draw(): void {
    const g = this.grid(), dpr = dprNow(), ctx = this.ctx;
    if (this.layer.width !== g.width) this.layer.width = g.width;
    if (this.layer.height !== g.height) this.layer.height = g.height;
    this.layer.style.left = `${g.left}px`;
    this.layer.style.top = `${g.top}px`;
    this.layer.style.width = `${g.width / dpr}px`;
    this.layer.style.height = `${g.height / dpr}px`;
    if (!ctx) return;
    ctx.clearRect(0, 0, g.width, g.height);
    const c = this.card.getBoundingClientRect();
    ctx.save();
    ctx.beginPath();
    ctx.rect((c.left + this.card.clientLeft - g.left) * dpr, (c.top + this.card.clientTop - g.top) * dpr, this.card.clientWidth * dpr, this.card.clientHeight * dpr);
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
