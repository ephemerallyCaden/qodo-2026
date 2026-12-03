// The tour's card (onboarding O4, O7): one step's title and words, its place in the tour, and Back, Next (Finish
// on the last) and Skip. Crisp DOM outside the pixel pass (principle 4): bitmap-font title and buttons with
// their names in DOM text, the words in plain DOM text, palette colours only; text only ever goes in through
// textContent. A dialog that holds the keyboard while it's open: Tab and Shift+Tab cycle its buttons, Escape
// skips, ← and → step, Enter and Space press the focused button; closing hands focus back to where it was.
import { byId } from '../ui/dom.js';
import { paintBitmap } from '../ui/bitmap.js';
import { filledText } from '../ui/chrome-icons.js';
import { UI_COLOURS } from '../ui/colours.js';
import { readingFont } from '../ui/font-pref.js';
import { bodyPx } from '../ui/hud.js';
import { FOG_ICONS, HEALTH_ICONS, iconCanvas, THING_ICONS, type PixelIcon } from '../ui/icons.js';
import type { Box } from './place.js';
import type { TourStep } from './steps.js';

/** What the card's buttons and keys do. */
export interface CardActions { next(): void; back(): void; skip(): void }

/** The card as the tour drives it (TourCard; a fake in the tests). */
export interface CardLike {
  readonly open: boolean;
  /** Where it was last put, null before that. */
  readonly at: Box | null;
  /** Shows a step, the first one taking the keyboard from wherever it was. */
  show(step: TourStep, index: number, count: number): void;
  /** Hides it and gives the keyboard back to where it was before the tour (`fallback` when that's gone). */
  hide(fallback: () => void): void;
  /** Its size as laid out, CSS px. */
  size(): { w: number; h: number };
  moveTo(at: Box): void;
  /** The bitmap text scale (device px per font px), as the HUD's. */
  scale(px: number, dpr: number): void;
}

/**
 * Map chrome C: the welcome card teaches the glyphs with the legend's own pictures, one tile each, instead of a
 * paragraph of definitions. Each tile's words are drawn and said; the picture is decoration.
 */
const WELCOME_TILES: readonly { icon: PixelIcon; text: string; name: string }[] = [
  { icon: HEALTH_ICONS.lush, text: 'folder = planet', name: 'A folder is a planet.' },
  { icon: THING_ICONS.moon, text: 'test = moon', name: 'A test file is a moon.' },
  { icon: FOG_ICONS.fogged, text: 'unread = cloud', name: 'Code you haven\'t read is under cloud.' },
];

export type CardKey = { do: 'skip' | 'next' | 'back' } | { do: 'focus'; index: number } | null;

/**
 * What a key does in the card: Escape skips, ← and → step back and on, and Tab and Shift+Tab move between its
 * `buttons` enabled buttons, round from the last to the first (the focus trap). `at` is the focused one's
 * index, -1 when focus is elsewhere in the card. Null leaves the key to the button (Enter, Space).
 */
export function cardKey(key: string, shift: boolean, at: number, buttons: number): CardKey {
  if (key === 'Escape') return { do: 'skip' };
  if (key === 'ArrowRight') return { do: 'next' };
  if (key === 'ArrowLeft') return { do: 'back' };
  if (key !== 'Tab' || buttons === 0) return null;
  if (shift) return { do: 'focus', index: at <= 0 ? buttons - 1 : at - 1 };
  return { do: 'focus', index: at < 0 || at >= buttons - 1 ? 0 : at + 1 };
}

export class TourCard implements CardLike {
  private readonly root = byId<HTMLElement>('tour');
  /** What had the keyboard when the tour opened. */
  private restore: HTMLElement | null = null;
  private px = 2;
  private dpr = 1;
  private shown: { step: TourStep; index: number; count: number } | null = null;
  at: Box | null = null;

  constructor(private readonly on: CardActions) {
    this.root.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const buttons = this.buttons();
      const act = cardKey(e.key, e.shiftKey, buttons.findIndex((b) => b === document.activeElement), buttons.length);
      if (!act) return;
      e.preventDefault();
      e.stopPropagation(); // the map's own keys (Escape: free flight) stay out of it
      if (act.do === 'focus') buttons[act.index]!.focus({ preventScroll: true });
      else this.on[act.do]();
    });
    // A click on nothing that takes focus (the map, inert while a card is open) would leave the keyboard nowhere:
    // it comes back to the card. A click on another control (the HUD, a panel) keeps it there (Qodo ee4e995e).
    this.root.addEventListener('focusout', (e) => {
      if ((e as FocusEvent).relatedTarget !== null) return;
      queueMicrotask(() => {
        if (this.open && !this.root.contains(document.activeElement)) this.root.querySelector<HTMLElement>('[data-key="next"]')?.focus({ preventScroll: true });
      });
    });
  }

  get open(): boolean { return !this.root.hidden; }

  show(step: TourStep, index: number, count: number): void {
    if (!this.open) {
      const a = document.activeElement;
      this.restore = a instanceof HTMLElement && a !== document.body && !this.root.contains(a) ? a : null;
    }
    this.shown = { step, index, count };
    this.render();
    this.root.hidden = false;
    this.root.querySelector<HTMLButtonElement>('[data-key="next"]')?.focus({ preventScroll: true });
  }

  hide(fallback: () => void): void {
    if (!this.open) return;
    const hadFocus = this.root.contains(document.activeElement);
    this.root.hidden = true;
    this.root.replaceChildren();
    this.shown = null;
    this.at = null;
    const back = this.restore;
    this.restore = null;
    if (!hadFocus) return; // the user moved on (clicked the map): leave the keyboard where they put it
    if (back && back.isConnected && !back.closest('[hidden]')) back.focus({ preventScroll: true });
    else fallback();
  }

  size(): { w: number; h: number } {
    const r = this.root.getBoundingClientRect();
    return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
  }

  moveTo(at: Box): void {
    this.root.style.left = `${at.x}px`;
    this.root.style.top = `${at.y}px`;
    this.at = at;
  }

  scale(px: number, dpr: number): void {
    if (px === this.px && dpr === this.dpr) return;
    this.px = px;
    this.dpr = dpr;
    if (this.shown) this.render();
  }

  /** The enabled buttons, in tab order. */
  private buttons(): HTMLButtonElement[] {
    return [...this.root.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.disabled);
  }

  /** A bitmap-text element: `text` drawn, `name` its accessible name, at `px` device px per font px (the label scale by default). */
  private bitmap<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, name: string, px = this.px): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    e.className = 'bitmap-host';
    e.dataset['text'] = text;
    e.dataset['px'] = String(px / this.dpr);
    e.textContent = name;
    return e;
  }

  private button(key: string, text: string, name: string, onClick: () => void): HTMLButtonElement {
    const b = this.bitmap('button', text, name, bodyPx(this.px));
    b.type = 'button';
    b.dataset['key'] = key;
    b.addEventListener('click', onClick);
    return b;
  }

  /**
   * The card's one filled button, Next (map chrome C: while the card shows it's the only filled button on the page):
   * its words on the accent backing, the bitmap font named in DOM text, or in a reading font its own words, named so.
   */
  private filled(key: string, text: string, name: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'filled';
    b.dataset['key'] = key;
    b.dataset['text'] = text;
    b.addEventListener('click', onClick);
    const px = 2 * this.px;
    if (readingFont()) {
      b.textContent = text;
      b.setAttribute('aria-label', name);
      b.style.fontSize = `${(6 * px) / this.dpr}px`; // the bitmap's height: FONT_HEIGHT rows of px
      return b;
    }
    const sr = document.createElement('span');
    sr.className = 'sr';
    sr.textContent = name;
    b.append(sr, filledText(text, px, this.dpr, UI_COLOURS.space, UI_COLOURS.accent));
    return b;
  }

  /** The welcome card's three tiles, inside its words (so the dialog's description says them), each picture and its words. */
  private tiles(): HTMLElement {
    const ul = document.createElement('ul');
    ul.className = 'tiles';
    for (const t of WELCOME_TILES) {
      const li = document.createElement('li');
      li.append(iconCanvas(t.icon, (2 * this.px) / this.dpr, this.dpr), this.bitmap('span', t.text, t.name));
      ul.append(li);
    }
    return ul;
  }

  private render(): void {
    const { step, index, count } = this.shown!;
    const had = this.root.contains(document.activeElement) && document.activeElement instanceof HTMLElement ? document.activeElement.dataset['key'] : undefined;
    const top = document.createElement('div');
    top.className = 'top';
    // where the tour is: a pip per card (a picture of the counter beside it), then "2 of 7"
    const pips = document.createElement('div');
    pips.className = 'pips';
    pips.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < count; i++) {
      const pip = document.createElement('span');
      if (i <= index) pip.className = i === index ? 'on' : 'done';
      pips.append(pip);
    }
    const counter = this.bitmap('p', `${index + 1} of ${count}`, `Step ${index + 1} of ${count}`);
    counter.classList.add('count');
    top.append(pips, counter);
    // The welcome card's title is plain DOM text under an empty `.tour-logo` hook, which Commet's logo drops into
    // later (that work owns it): no wordmark is drawn here. The other titles are bitmap text, as the panels' are.
    const welcome = step.id === 'welcome';
    const title = welcome ? document.createElement('h2') : this.bitmap('h2', step.title, step.title, 2 * this.px);
    if (welcome) { title.className = 'plain'; title.textContent = step.title; }
    title.id = 'tour-title';
    const logo = document.createElement('div');
    logo.className = 'tour-logo';
    const words = document.createElement('div');
    words.id = 'tour-text';
    step.text.forEach((t, i) => {
      const p = document.createElement('p');
      p.textContent = t;
      words.append(p);
      if (welcome && i === 0) words.append(this.tiles()); // after its one line: the glyphs, in pictures
    });
    // Skip, quiet, then Back and the big filled Next (Finish on the last card): Tab still goes skip, back, next.
    const actions = document.createElement('div');
    actions.className = 'actions';
    const skip = this.button('skip', 'skip tour', 'Skip the tour', () => this.on.skip());
    skip.classList.add('quiet');
    const back = this.button('back', '< back', 'Back: the previous step', () => this.on.back());
    back.disabled = index === 0;
    const last = index === count - 1;
    actions.append(skip, back, this.filled('next', last ? 'finish' : 'next >', last ? 'Finish the tour' : 'Next step', () => this.on.next()));
    this.root.replaceChildren(...(welcome ? [top, logo, title, words, actions] : [top, title, words, actions]));
    for (const e of this.root.querySelectorAll<HTMLElement>('.bitmap-host')) paintBitmap(e, this.dpr);
    // a rescale rebuilds the card: the keyboard stays on the same button
    if (had) this.root.querySelector<HTMLElement>(`[data-key="${had}"]`)?.focus({ preventScroll: true });
  }
}
