// The title's panel (variation A, human 2026-12-03): the opaque box of space behind the hero, grown until no
// body on the still is cut by its edge. A body is a group of the still's occupied internal pixels (the scene's
// and the planet names'), each grown by a small margin first, so a planet, its name and what flies beside it
// count as one. Every body is then either wholly in view or wholly under the panel. Pure: no DOM.

/** A box of internal pixels, half-open: [x0, x1) × [y0, y1). */
export interface Box { x0: number; y0: number; x1: number; y1: number }

const meets = (a: Box, b: Box): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const holds = (a: Box, b: Box): boolean => a.x0 <= b.x0 && a.y0 <= b.y0 && a.x1 >= b.x1 && a.y1 >= b.y1;

/**
 * The bodies of a `w`×`h` frame where `occupied` is 1: a lone pixel (a star, which is exactly 1 internal px,
 * AGENTS.md Rule 4) is none; every other occupied pixel is grown by `margin` px, and each 8-connected group
 * of the grown pixels is one body, its box clamped to the frame.
 */
export function bodyBoxes(occupied: Uint8Array, w: number, h: number, margin = 2): Box[] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && occupied[y * w + x] === 1;
  const grown = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue;
      let lone = true;
      for (let dy = -1; dy <= 1 && lone; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && at(x + dx, y + dy)) { lone = false; break; }
      if (lone) continue;
      for (let gy = Math.max(0, y - margin); gy <= Math.min(h - 1, y + margin); gy++) {
        for (let gx = Math.max(0, x - margin); gx <= Math.min(w - 1, x + margin); gx++) grown[gy * w + gx] = 1;
      }
    }
  }
  const boxes: Box[] = [];
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (!grown[i] || seen[i]) continue;
    const box = { x0: w, y0: h, x1: 0, y1: 0 };
    seen[i] = 1;
    stack.push(i);
    while (stack.length) {
      const j = stack.pop()!, x = j % w, y = (j - x) / w;
      box.x0 = Math.min(box.x0, x); box.y0 = Math.min(box.y0, y); box.x1 = Math.max(box.x1, x + 1); box.y1 = Math.max(box.y1, y + 1);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, n = ny * w + nx;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || !grown[n] || seen[n]) continue;
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    boxes.push(box);
  }
  return boxes;
}

/** The panel: the hero's box, grown to hold every body that meets it, again until none is cut by its edge. */
export function panelBox(hero: Box, bodies: readonly Box[]): Box {
  const p = { ...hero };
  for (let grew = true; grew;) {
    grew = false;
    for (const b of bodies) {
      if (!meets(p, b) || holds(p, b)) continue;
      p.x0 = Math.min(p.x0, b.x0); p.y0 = Math.min(p.y0, b.y0); p.x1 = Math.max(p.x1, b.x1); p.y1 = Math.max(p.y1, b.y1);
      grew = true;
    }
  }
  return p;
}
