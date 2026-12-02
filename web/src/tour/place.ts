// Where the tour's card goes (onboarding O7): fully inside the window and clear of every control the tour
// tells you to use (the #250 lesson): the HUD's controls and every open panel, then, if it can, the thing
// the card is about. Pure; CSS px.

export interface Box { x: number; y: number; w: number; h: number }

/** The card's gap to the window's edge, CSS px. */
export const CARD_MARGIN = 8;

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const covered = (c: Box, boxes: readonly Box[]) => boxes.reduce((s, b) => s + overlap(c, b), 0);

/**
 * The spots tried, in order: bottom centre, bottom left, bottom right, then the middle of the left and right
 * edges, then the top centre and corners. Each fits the window (a card wider or taller than it is pinned to
 * the margin).
 */
export function cardSpots(card: { w: number; h: number }, win: { w: number; h: number }, m = CARD_MARGIN): Box[] {
  const { w, h } = card;
  const left = m, right = Math.max(m, win.w - m - w), centre = Math.max(m, Math.round((win.w - w) / 2));
  const top = m, bottom = Math.max(m, win.h - m - h), middle = Math.max(m, Math.round((win.h - h) / 2));
  return [[centre, bottom], [left, bottom], [right, bottom], [left, middle], [right, middle], [centre, top], [left, top], [right, top]]
    .map(([x, y]) => ({ x: x!, y: y!, w, h }));
}

/**
 * The card's spot: the one covering least of `hard` (controls and open panels), then least of `soft` (the
 * subject on screen), the earliest of cardSpots on a tie. So the first spot clear of both, when there is one.
 */
export function placeCard(card: { w: number; h: number }, win: { w: number; h: number }, hard: readonly Box[], soft: readonly Box[] = []): Box {
  const spots = cardSpots(card, win);
  const scored = spots.map((s, i) => ({ s, i, hard: covered(s, hard), soft: covered(s, soft) }));
  scored.sort((a, b) => a.hard - b.hard || a.soft - b.soft || a.i - b.i);
  return scored[0]!.s;
}

/** Whether a spot the card already has still covers none of `hard` and fits the window, so it can stay put (no jumping about). */
export function stillClear(at: Box, win: { w: number; h: number }, hard: readonly Box[]): boolean {
  const inside = at.x >= 0 && at.y >= 0 && at.x + at.w <= win.w && at.y + at.h <= win.h;
  return inside && covered(at, hard) === 0;
}
