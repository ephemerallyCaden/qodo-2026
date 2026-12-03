// The side card's width handle (follow-up D, the human 2026-12-03: "you should be able to resize the UI window and
// there should be more space for the code"): a vertical separator on the inner (map-side) edge of whichever right-docked
// card shows (the review card, or the mission, drill or chain card in its place). Drag it, or focus it and use the
// arrow keys (Shift for bigger steps, Home and End for the ends); in click-only mode it has two buttons instead of a
// drag. The width is kept in the prefs record (`cardWidth`, prefs.ts; never in test mode) and drawn by card.css as
// --card-w, clamped there to at least the card's 440 px and at most 70% of the window. This module also publishes
// --card-max, which keeps the card off the corner HUD (#uncharted) when they share the top band. Palette colours only.
import { cardMax, clampCardWidth, INSET, sideCardWidth, sideCrowded } from './card-width.js';
import { CARD_WIDTH_MIN, getPref, setPref, subscribe } from './prefs.js';

/** The right-docked cards, the one on top first: a mission, drill or chain card stands in the review card's place. */
export const SIDE_CARDS = ['mission', 'drill', 'chain', 'panel'] as const;
export type SideCard = (typeof SIDE_CARDS)[number];
/**
 * The side cards that open only when asked for: one opened while crowded closes the connections panel (the latest
 * asked for wins). The review card also opens when the focus moves (Panel.select: following a connections row, a
 * planet click), which is no ask for it, so its opening closes nothing: it stays stepped aside, and its own openers
 * close the connections panel themselves (closeCrowding: live.ts closeCards, a star click on the map).
 */
const ASKED_FOR: readonly SideCard[] = ['mission', 'drill', 'chain'];
/** One arrow-key step, CSS px; Shift takes four. */
export const STEP = 16;
/** At this window width and narrower the side cards are bottom sheets (style.css #panel, mission.css), CSS px. */
const SHEET_MAX = 720;

/** The text size's factor (settings S5): the card's own minimum grows with it, as card.css's does. */
const textK = (): number => Number(getPref('textSize')) / 100;

export interface CardResizeHost {
  /** The card's width changed: the map redraws so its labels clear it again (#198), and docked panels re-dock. */
  changed(): void;
  /**
   * A mission, drill or chain card opened while the connections panel stood in its place (no room for both,
   * data-side-crowded), or the review card is about to open on the reader's ask where it would (closeCrowding): the
   * connections panel closes, so the card just asked for shows (ASKED_FOR). Absent: nothing closes it.
   */
  crowdedOut?(): void;
}

/** What makes each side card draw its wider code default (card.css's :has rules). */
const CODE: Readonly<Record<SideCard, string>> = { mission: '.file, .cite', drill: '.file, .diff', chain: '.lines', panel: 'pre.diff' };

/** Whether the connections panel (#212) shows now. */
const connectionsOpen = (): boolean => { const c = document.getElementById('connections'); return c !== null && !c.hidden; };

/**
 * The side cards' top edge as card.css places them (style.css #panel, mission.css, chain.css: --hud-bottom + 8 px, set
 * by ui/hud.ts; 48 px without a HUD), never as drawn: a card stepped aside (data-side-crowded) draws nothing.
 */
const cardTopEdge = (): number => {
  const v = parseFloat(document.documentElement.style.getPropertyValue('--hud-bottom'));
  return (Number.isFinite(v) ? v : 48) + 8;
};

export class CardResize {
  readonly handle: HTMLElement;
  private card: HTMLElement | null = null;
  /** Watches each side card's size (and so its showing and hiding), and the corner HUD's; null where the page has none. */
  private watch: ResizeObserver | null = null;
  /** The side cards already watched: each once, whenever it was made. */
  private readonly watched = new Set<HTMLElement>();
  /** Opening and closing each side card (its `hidden`): an asked-for one opened while the connections panel crowds it out wins. */
  private shows: MutationObserver | null = null;
  /** No room beside the side card for a readable connections panel (sideCrowded), as of the last place(). */
  private tight = false;
  /** No room beside the side card for a readable connections panel: while that is open, the card steps aside (card.css). */
  get crowded(): boolean { return this.tight; }
  private drag: { pointer: number; right: number } | null = null;

  constructor(private readonly host: CardResizeHost) {
    const h = document.createElement('div');
    h.id = 'card-resize';
    h.tabIndex = 0;
    h.hidden = true;
    h.setAttribute('role', 'separator');
    h.setAttribute('aria-orientation', 'vertical');
    h.setAttribute('aria-label', 'Card width: drag, or use the left and right arrow keys');
    const step = (sign: 1 | -1, word: string) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'step';
      b.textContent = sign > 0 ? '<' : '>';
      b.setAttribute('aria-label', `Make the card ${word}`);
      b.tabIndex = -1; // the separator itself takes the keys; these are for click-only mode
      b.addEventListener('click', () => this.set(this.width() + sign * STEP * 4, true));
      return b;
    };
    h.append(step(1, 'wider'), step(-1, 'narrower'));
    h.addEventListener('keydown', (e) => this.key(e as KeyboardEvent));
    h.addEventListener('pointerdown', (e) => this.down(e as PointerEvent));
    h.addEventListener('pointermove', (e) => this.move(e as PointerEvent));
    h.addEventListener('pointerup', (e) => this.up(e as PointerEvent));
    h.addEventListener('pointercancel', (e) => this.up(e as PointerEvent));
    document.body.append(h);
    this.handle = h;
    const place = () => this.place();
    if (typeof ResizeObserver === 'function') {
      this.watch = new ResizeObserver(place);
      const corner = document.getElementById('uncharted');
      if (corner) this.watch.observe(corner);
    }
    // The mission, drill and chain cards are made on first use, after this: a card added to the page is watched from
    // then on (place() observes it), so the handle follows its edge rather than staying where the review card was.
    if (typeof MutationObserver === 'function') {
      new MutationObserver(place).observe(document.body, { childList: true });
      this.shows = new MutationObserver((records) => {
        this.place();
        const asked = records.some((m) => !(m.target as HTMLElement).hidden && ASKED_FOR.some((id) => document.getElementById(id) === m.target));
        if (asked && this.tight && connectionsOpen()) this.host.crowdedOut?.();
      });
    }
    globalThis.addEventListener?.('resize', place);
    subscribe((key) => { if (key === 'cardWidth' || key === 'textSize') { this.place(); this.host.changed(); } });
    this.place();
  }

  /** The bounds now: the card's own minimum at this text size, and the most the window and the corner HUD leave. */
  bounds(): { min: number; max: number } {
    const vw = globalThis.innerWidth || 1280;
    const c = document.getElementById('uncharted')?.getBoundingClientRect();
    // the corner HUD counts only when it shares the card's band from the top (it is fixed at the top left): the top
    // card.css gives the card, so a card stepped aside, drawn as nothing, is bounded as it would be drawn (#440 review);
    // never under a bottom sheet, which is nowhere near that band
    const beside = vw > SHEET_MAX && c && c.width > 0 && c.bottom > cardTopEdge() ? c.right : null;
    const min = Math.min(Math.round(CARD_WIDTH_MIN * textK()), vw - 2 * INSET);
    return { min, max: Math.max(min, cardMax(vw, beside)) };
  }

  /** The card's width now: as drawn, else the kept one, else the minimum. */
  width(): number {
    const r = this.card?.getBoundingClientRect();
    return r && r.width > 0 ? Math.round(r.width) : getPref('cardWidth') ?? this.bounds().min;
  }

  /** Sets the width, clamped; `keep` writes it to the prefs record (a drag keeps it once, when it ends). */
  set(w: number, keep: boolean): void {
    const { min, max } = this.bounds();
    const v = clampCardWidth(w, min, max);
    if (keep) setPref('cardWidth', Math.max(CARD_WIDTH_MIN, v));
    else document.documentElement.style.setProperty('--card-w', `${v}px`);
    this.place();
    this.host.changed();
  }

  /**
   * Whether a side card, opened now, would leave no room beside it for a readable connections panel, so card.css would
   * step it aside while that is open: at its wider code default (the diff the review card's openers ask for), with the
   * kept width and the bounds now. The same for every side card: card.css gives them one width rule.
   */
  wouldCrowd(): boolean { return this.crowds(true, this.bounds().max); }

  /**
   * Before the review card opens on the reader's ask (live.ts closeCards' openers, a star click on the map): closes the
   * open connections panel (host.crowdedOut) when the card, once open, would leave it no room, so the card asked for
   * shows (the latest asked for wins). The card may still be closed, and nothing crowded yet, so this asks wouldCrowd,
   * never crowded.
   */
  closeCrowding(): void {
    if (connectionsOpen() && this.wouldCrowd()) this.host.crowdedOut?.();
  }

  /** Whether a side card, `code` open in it, leaves no room beside it for a readable connections panel (sideCrowded). */
  private crowds(code: boolean, max: number): boolean {
    const vw = globalThis.innerWidth || 1280;
    return sideCrowded(vw, sideCardWidth({ viewport: vw, k: textK(), code, kept: getPref('cardWidth'), max }), textK());
  }

  /** Puts the handle on the shown card's inner edge, and says its value; hidden with no card. */
  place(): void {
    const { max } = this.bounds();
    document.documentElement.style.setProperty('--card-max', `${max}px`);
    this.card = null;
    for (const id of SIDE_CARDS) {
      const c = document.getElementById(id);
      if (!c || this.watched.has(c)) continue;
      this.watched.add(c);
      this.watch?.observe(c);
      this.shows?.observe(c, { attributes: true, attributeFilter: ['hidden'] });
    }
    // The card the reader has open (its own `hidden`, whatever card.css shows now) and the width card.css gives it:
    // with no room beside it for a readable connections panel, the card steps aside while that is open (card.css).
    const open = SIDE_CARDS.find((id) => { const c = document.getElementById(id); return c !== null && !c.hidden; });
    this.tight = open !== undefined && this.crowds(document.getElementById(open)!.querySelector(CODE[open]) !== null, max);
    if (this.tight) document.documentElement.dataset['sideCrowded'] = '';
    else delete document.documentElement.dataset['sideCrowded'];
    for (const id of SIDE_CARDS) {
      const c = document.getElementById(id);
      const r = c && !c.hidden ? c.getBoundingClientRect() : null;
      if (r && r.width > 0 && r.height > 0) { this.card = c; break; }
    }
    const h = this.handle;
    const r = this.card?.getBoundingClientRect();
    // the side card's drawn width, for what docks beside it (style.css #connections), 0 with none on show
    document.documentElement.style.setProperty('--side-card-w', `${r ? Math.ceil(r.width) : 0}px`);
    h.hidden = !r;
    if (!r) return;
    h.style.left = `${Math.round(r.left) - 6}px`;
    h.style.top = `${Math.round(r.top)}px`;
    h.style.height = `${Math.round(r.height)}px`;
    const b = this.bounds();
    h.setAttribute('aria-valuemin', String(b.min));
    h.setAttribute('aria-valuemax', String(b.max));
    h.setAttribute('aria-valuenow', String(this.width()));
  }

  private key(e: KeyboardEvent): void {
    const big = e.shiftKey ? 4 : 1;
    const { min, max } = this.bounds();
    const to = e.key === 'ArrowLeft' ? this.width() + STEP * big : e.key === 'ArrowRight' ? this.width() - STEP * big
      : e.key === 'Home' ? min : e.key === 'End' ? max : null;
    if (to === null) return;
    e.preventDefault();
    this.set(to, true);
  }

  private down(e: PointerEvent): void {
    if (!this.card || e.button !== 0) return;
    e.preventDefault();
    this.drag = { pointer: e.pointerId, right: this.card.getBoundingClientRect().right };
    this.handle.setPointerCapture?.(e.pointerId);
  }

  private move(e: PointerEvent): void {
    if (!this.drag || e.pointerId !== this.drag.pointer) return;
    this.set(this.drag.right - e.clientX, false);
  }

  private up(e: PointerEvent): void {
    if (!this.drag || e.pointerId !== this.drag.pointer) return;
    const right = this.drag.right;
    this.drag = null;
    this.set(right - e.clientX, true);
  }
}
