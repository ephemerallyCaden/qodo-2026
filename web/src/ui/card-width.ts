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
