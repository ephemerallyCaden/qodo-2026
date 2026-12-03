// The side card's width bounds (follow-up D), pure so the unit tests read them without a page: ui/card-resize.ts uses
// them for the handle, and card.css clamps the drawn width the same way (--card-w between --card-min and --card-max).

/** The card's right inset (style.css #panel `right`), CSS px. */
export const INSET = 8;

/**
 * The widest the card may be in a window `viewport` px wide: 70% of it, and short of the corner HUD's right edge
 * (`corner`, CSS px; null when it isn't beside the card) with a gap, so the card never covers it.
 */
export function cardMax(viewport: number, corner: number | null): number {
  const room = corner === null ? Infinity : viewport - INSET - corner - INSET;
  return Math.floor(Math.min(0.7 * viewport, room));
}

/** `w` within [min, max], whole px; a window too narrow for both keeps the minimum (card.css then fits it to the window). */
export function clampCardWidth(w: number, min: number, max: number): number {
  return Math.round(Math.max(min, Math.min(w, max)));
}


/**
 * The top edge (CSS px) a card docked under the HUD opens below (--hud-bottom, ui/hud.ts): the top-right controls'
 * bottom (`controls`), or the corner HUD's (`corner`, at the top left) too when even the card at its narrowest (`min`,
 * at this text size) reaches it: then no width keeps it beside the corner HUD (cardMax), so it goes under it.
 */
export function cardTop(viewport: number, min: number, controls: number, corner: { right: number; bottom: number } | null): number {
  const reaches = corner !== null && viewport - INSET - Math.min(min, viewport - 2 * INSET) < corner.right + INSET;
  return reaches ? Math.max(controls, corner.bottom) : controls;
}

/** The side card's narrowest width at 100% text (card.css --card-min), CSS px. */
export const CARD_BASE = 440;
/**
 * The connections panel's narrowest readable width at 100% text, CSS px (× the text size): clear of its own content
 * minimum (about 160 px a step: the three columns each keep a name), so it never has to scroll sideways.
 */
export const CONNECTIONS_MIN = 200;

export interface SideCardInput {
  viewport: number;
  /** The text size's factor (1, 1.5, 2). */
  k: number;
  /** Code is open in the card (a diff, the file to point at, cited lines, a chain's lines): its wider default. */
  code: boolean;
  /** The reader's kept width (prefs cardWidth), or null for the default. */
  kept: number | null;
  /** The most it may be (--card-max: cardMax). */
  max: number;
}

/** The side card's width as card.css draws it: min(clamp(card-min, card-w or its default, card-max), 100vw - 16px). */
export function sideCardWidth(i: SideCardInput): number {
  const min = Math.min(CARD_BASE * i.k, i.viewport - 2 * INSET);
  const want = i.kept ?? (i.code ? Math.max(min, Math.min(640, 0.5 * i.viewport)) : min);
  return Math.min(Math.max(min, Math.min(want, i.max)), i.viewport - 2 * INSET);
}

/**
 * No room beside a side card `card` px wide for a readable connections panel (its left inset, the card's right inset
 * and a gap: 32 px): while the connections panel is open the card then steps aside (card.css data-side-crowded).
 */
export const sideCrowded = (viewport: number, card: number, k: number): boolean => viewport - card - 32 < CONNECTIONS_MIN * k;
