// One card for every side panel (the panels redesign, the human's pick: mockup A, 2026-12-03): a small kicker, a
// 30 px title, one sentence, the content, one full-width teal primary action, at most two ghost buttons, then
// everything else behind one `details` row. Markup only: each panel keeps its own logic and wires its own actions;
// the look is card.css. The review panel draws its words in the bitmap font (cardText), the others in DOM text.
// Text only ever goes in through textContent.
import { textWidth } from '../labels/font.js';
import { readingFont, uiText } from './font-pref.js';

export type CardRole = 'kicker' | 'title' | 'body' | 'cta';

/**
 * Each role's size as a multiple of the UI's bitmap scale (the HUD's, at the reader's text size). The bitmap font is
 * 6 px tall, so at the default scale (2 device px per font px, 1280×720) that is a body of 18 px, a 30 px title and a
 * 24 px primary action. The DOM-text cards (card.css) use the same sizes in CSS px.
 */
export const CARD_SCALE: Readonly<Record<CardRole, number>> = { kicker: 1.5, title: 2.5, body: 1.5, cta: 2 };

/** A role's bitmap scale for the UI scale `px`: whole device px per font px, so the words stay crisp (Rule 4). */
export const cardPx = (role: CardRole, px: number): number => Math.max(1, Math.floor(px * CARD_SCALE[role]));

/** `text` broken into lines at most `max` font px wide: at spaces where it can, inside a word (a long path) where it must. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  const push = (word: string) => {
    const joined = line === '' ? word : `${line} ${word}`;
    if (textWidth(joined) <= max) { line = joined; return; }
    if (line !== '') lines.push(line);
    line = '';
    let rest = word;
    while (textWidth(rest) > max && rest.length > 1) {
      let n = rest.length - 1;
      while (n > 1 && textWidth(rest.slice(0, n)) > max) n--;
      lines.push(rest.slice(0, n));
      rest = rest.slice(n);
    }
    line = rest;
  };
  for (const word of text.split(' ')) push(word);
  if (line !== '' || lines.length === 0) lines.push(line);
  return lines;
}

/**
 * Card words in the bitmap font at `role`'s size for the UI scale `ui`, wrapped to `width` CSS px, or in a reading font one
 * DOM span (it wraps itself). Hidden from assistive tech unless `spoken`, as uiText. `backing`: the colour behind the
 * words (the CTA's teal).
 */
export function cardText(text: string, role: CardRole, ui: number, dpr: number, colour: string, width: number, spoken = false, backing?: string): HTMLElement {
  const px = cardPx(role, ui);
  if (readingFont()) return uiText(text, px, dpr, colour, spoken, backing);
  const lines = wrapText(text, Math.max(8, Math.floor((width * dpr) / px) - 2));
  if (lines.length === 1) return uiText(lines[0]!, px, dpr, colour, spoken, backing);
  const box = document.createElement('span');
  box.className = 'card-lines';
  box.setAttribute('aria-hidden', 'true');
  for (const l of lines) box.append(uiText(l, px, dpr, colour, false, backing));
  return box;
}

/** Adds a card class to `e`, keeping its own. */
export function tag<T extends HTMLElement>(e: T, cls: string): T {
  e.className = e.className ? `${e.className} ${cls}` : cls;
  return e;
}

const make = (tag_: string, cls: string): HTMLElement => {
  const e = document.createElement(tag_);
  e.className = cls;
  return e;
};

export interface CardHead {
  /** The small line on top: where this is and its state ("src/api · fogged file"). */
  kicker: HTMLElement;
  /** The big title (an h2). */
  title: HTMLElement;
  /** The one sentence under it. */
  line?: HTMLElement | null;
  /** The close button (×), at the kicker's right. */
  close?: HTMLElement | null;
  /** The back tab ("< src/api"), at the kicker's left, when this card was opened from another. */
  back?: HTMLElement | null;
}

/** The card's head: the kicker row (back tab, kicker, close), the title and the sentence. */
export function cardHead(h: CardHead): HTMLElement[] {
  const row = make('div', 'card-kicker');
  if (h.back) row.append(tag(h.back, 'card-back'));
  row.append(tag(h.kicker, 'card-kick'));
  if (h.close) row.append(tag(h.close, 'card-close'));
  return [row, tag(h.title, 'card-title'), ...(h.line ? [tag(h.line, 'card-line')] : [])];
}

/** The card's one primary action: full width, teal. */
export const cardCta = <T extends HTMLElement>(b: T): T => tag(b, 'card-cta');

/** At most two ghost buttons, side by side, under the primary action. */
export function cardGhosts(...buttons: HTMLElement[]): HTMLElement {
  const row = make('div', 'card-ghosts');
  for (const b of buttons.slice(0, 2)) row.append(tag(b, 'card-ghost'));
  return row;
}

/**
 * Everything else, behind one `details` row whose summary says what's inside ("connections · chain · git command").
 * `open` keeps it as the reader left it across a rebuild; `toggled` is told when they open or close it.
 */
export function cardMore(summary: HTMLElement, body: readonly HTMLElement[], open: boolean, toggled: (open: boolean) => void): HTMLDetailsElement {
  const d = document.createElement('details');
  d.className = 'card-more';
  d.open = open;
  const s = document.createElement('summary');
  s.setAttribute('data-key', 'more');
  s.append(summary);
  const inner = make('div', 'card-more-body');
  inner.append(...body);
  d.append(s, inner);
  d.addEventListener('toggle', () => toggled(d.open));
  return d;
}
