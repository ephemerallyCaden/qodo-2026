// The title's panel (web/src/demo/panel.ts, variation A): the hero's box grown until no body on the still is cut by
// its edge, so a planet is either wholly in view or wholly under the panel (the human, 2026-12-03).
import { describe, expect, it } from 'vitest';
import { bodyBoxes, panelBox, type Box } from '../../web/src/demo/panel.js';

/** A w×h mask with the given boxes filled. */
function mask(w: number, h: number, fill: readonly Box[], dots: readonly [number, number][] = []): Uint8Array {
  const m = new Uint8Array(w * h);
  for (const b of fill) for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) m[y * w + x] = 1;
  for (const [x, y] of dots) m[y * w + x] = 1;
  return m;
}
const cuts = (p: Box, b: Box) => {
  const meets = p.x0 < b.x1 && b.x0 < p.x1 && p.y0 < b.y1 && b.y0 < p.y1;
  const holds = p.x0 <= b.x0 && p.y0 <= b.y0 && p.x1 >= b.x1 && p.y1 >= b.y1;
  return meets && !holds;
};

describe('bodyBoxes', () => {
  it('groups occupied pixels into bodies, each grown by the margin and clamped to the frame', () => {
    const m = mask(40, 20, [{ x0: 5, y0: 5, x1: 9, y1: 9 }, { x0: 30, y0: 0, x1: 34, y1: 3 }]);
    expect(bodyBoxes(m, 40, 20)).toEqual([{ x0: 28, y0: 0, x1: 36, y1: 5 }, { x0: 3, y0: 3, x1: 11, y1: 11 }]);
  });

  it('joins a planet with what sits within the margin of it (its name, a flag), and leaves lone stars out', () => {
    const planet = { x0: 10, y0: 10, x1: 16, y1: 16 }, name = { x0: 9, y0: 18, x1: 18, y1: 20 };
    const boxes = bodyBoxes(mask(40, 30, [planet, name], [[2, 2], [37, 27]]), 40, 30);
    expect(boxes).toEqual([{ x0: 7, y0: 8, x1: 20, y1: 22 }]);
  });

  it('finds nothing in an empty frame', () => {
    expect(bodyBoxes(new Uint8Array(16 * 9), 16, 9)).toEqual([]);
  });
});

describe('panelBox', () => {
  const hero: Box = { x0: 20, y0: 10, x1: 60, y1: 40 };

  it('is the hero\'s box when nothing meets it', () => {
    expect(panelBox(hero, [{ x0: 0, y0: 0, x1: 10, y1: 10 }, { x0: 60, y0: 10, x1: 70, y1: 20 }])).toEqual(hero);
  });

  it('swallows a body its edge would cut, and one inside stays inside', () => {
    const star = { x0: 30, y0: 20, x1: 40, y1: 30 }, ship = { x0: 35, y0: 2, x1: 45, y1: 14 };
    expect(panelBox(hero, [star, ship])).toEqual({ x0: 20, y0: 2, x1: 60, y1: 40 });
  });

  it('grows again until no body is cut: one swallowed body can bring the edge onto another', () => {
    const a = { x0: 55, y0: 30, x1: 70, y1: 35 }, b = { x0: 68, y0: 8, x1: 80, y1: 12 }, clear = { x0: 85, y0: 0, x1: 90, y1: 50 };
    const p = panelBox(hero, [a, b, clear]);
    expect(p).toEqual({ x0: 20, y0: 8, x1: 80, y1: 40 });
    for (const body of [a, b, clear]) expect(cuts(p, body), JSON.stringify(body)).toBe(false);
  });
});
