// The title's wordmark (docs/features/title-logo.md W1, W2, W6): concept E's pixel data, every colour a
// palette colour and every lane and stroke at least 2 px; the lockup rule; the grid the title is snapped to,
// as the pixel pass sizes the still; the card's bitmap text as a mark; and the comet favicon.
import { describe, expect, it } from 'vitest';
import { palette } from '../../src/core/palette.js';
import { faviconSvg } from '../../web/demo/site.js';
import { FONT_HEIGHT, textWidth } from '../../web/src/labels/font.js';
import { UI_COLOURS } from '../../web/src/ui/colours.js';
import { chooseLockup, FAVICON, predictedGrid, snapToGrid, textMark, WORDMARK, type PixelMark } from '../../web/src/demo/wordmark.js';

const W = palette.world;
/** The colours concept E may use: A's cloud bands and shadow, B's ice nucleus and starlight lanes, and space (the favicon's tile). */
const ALLOWED = new Set<string>([W.cloud[3], W.cloud[1], W.cloud[0], W.ice[0], W.ice[1], W.ice[2], W.ice[4], W.stars[0], W.stars[1], W.stars[2], W.space]);
const used = (m: PixelMark) => new Set(m.px.filter((c): c is string => c !== null));

/** Pixels of colour `c` that no full 2×2 block of drawn pixels holds: a line under 2 px wide. */
function slivers(m: PixelMark, c: string): [number, number][] {
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < m.w && y < m.h && m.px[y * m.w + x] !== null;
  const out: [number, number][] = [];
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      if (m.px[y * m.w + x] !== c) continue;
      const held = [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([dx, dy]) => on(x + dx!, y + dy!) && on(x + dx! + 1, y + dy!) && on(x + dx!, y + dy! + 1) && on(x + dx! + 1, y + dy! + 1));
      if (!held) out.push([x, y]);
    }
  }
  return out;
}

describe('concept E', () => {
  it('is the lab\'s two lockups and the 16 px favicon, in palette colours only, with no teal and no black', () => {
    expect([WORDMARK.stacked.w, WORDMARK.stacked.h]).toEqual([80, 48]);
    expect([WORDMARK.side.w, WORDMARK.side.h]).toEqual([112, 29]);
    expect([FAVICON.w, FAVICON.h]).toEqual([16, 16]);
    for (const m of [WORDMARK.stacked, WORDMARK.side, FAVICON]) {
      expect(m.px).toHaveLength(m.w * m.h);
      for (const c of used(m)) expect(ALLOWED.has(c), c).toBe(true);
      for (const c of palette.accent.teal) expect(used(m).has(c)).toBe(false);
    }
    // both lockups are the same mark: the same colours, the same count of each but the shadow's
    expect([...used(WORDMARK.side)].sort()).toEqual([...used(WORDMARK.stacked)].sort());
    const count = (m: PixelMark, c: string) => m.px.filter((p) => p === c).length;
    for (const c of [W.cloud[3], W.cloud[1], W.ice[4], W.stars[2]]) expect(count(WORDMARK.side, c), c).toBe(count(WORDMARK.stacked, c));
    // the word's lit cream and shadow, the nucleus's top and the commits: A's shading and B's emblem
    for (const c of [W.cloud[3], W.cloud[1], W.cloud[0], W.ice[4], W.stars[0], W.stars[1], W.stars[2]]) expect(used(WORDMARK.stacked).has(c), c).toBe(true);
  });

  it('draws every face, rail and lane at least 2 px wide (art direction §1); only the cast shadow is 1 px', () => {
    for (const m of [WORDMARK.stacked, WORDMARK.side]) for (const c of [W.cloud[3], W.cloud[1], W.stars[0]]) expect(slivers(m, c), c).toEqual([]);
    expect(slivers(FAVICON, W.stars[0])).toEqual([]);
  });

  it('chooses stacked unless the stacked card scrolls, then side by side when it fits the card', () => {
    expect(chooseLockup({ stackedScrolls: false, sideWidth: 448, room: 368 })).toBe('stacked');
    expect(chooseLockup({ stackedScrolls: true, sideWidth: 336, room: 368 })).toBe('side');
    expect(chooseLockup({ stackedScrolls: true, sideWidth: 448, room: 368 }), 'too wide: stacked, and the card scrolls').toBe('stacked');
    expect(chooseLockup({ stackedScrolls: true, sideWidth: 368, room: 368 })).toBe('side');
  });
});

describe('the grid', () => {
  it('snaps a device position to the nearest internal pixel, at most half of one away', () => {
    for (const k of [2, 3, 4, 6, 8]) {
      for (let p = -9; p <= 40; p += 0.37) {
        const s = snapToGrid(p, k);
        expect(Number.isInteger(s / k)).toBe(true);
        expect(Math.abs(s - p)).toBeLessThanOrEqual(k / 2 + 1e-9);
      }
    }
  });

  it('predicts the still\'s grid as the pixel pass sizes it: 180 px tall at the largest whole upscale, centred', () => {
    expect(predictedGrid(1280, 720, 1)).toEqual({ k: 4, left: 0, top: 0, width: 1280, height: 720 });
    expect(predictedGrid(960, 540, 1)).toEqual({ k: 3, left: 0, top: 0, width: 960, height: 540 });
    expect(predictedGrid(640, 360, 1)).toEqual({ k: 2, left: 0, top: 0, width: 640, height: 360 });
    expect(predictedGrid(1000, 700, 1)).toEqual({ k: 3, left: 20, top: 80, width: 960, height: 540 });
    expect(predictedGrid(1280, 720, 2)).toEqual({ k: 8, left: 0, top: 0, width: 2560, height: 1440 });
  });
});

describe('the card\'s bitmap text', () => {
  it('is a line of the UI font as overlay.ts draws a label: glyphs one font pixel in, on a space backing, the last row clear', () => {
    const m = textMark('DEMO: invented data', UI_COLOURS.accent);
    expect([m.w, m.h]).toEqual([textWidth('DEMO: invented data') + 2, FONT_HEIGHT + 2]);
    expect(m.px[0]).toBe(UI_COLOURS.space);
    expect(m.px.slice(-m.w).every((p) => p === null)).toBe(true);
    expect(used(m)).toEqual(new Set([UI_COLOURS.space, UI_COLOURS.accent]));
  });

  it('can go without its backing, for words over a fill of their own (Play: space on teal)', () => {
    expect(used(textMark('> play', UI_COLOURS.space, null))).toEqual(new Set([UI_COLOURS.space]));
    const m = textMark('> play', UI_COLOURS.ink, null), backed = textMark('> play', UI_COLOURS.ink);
    expect([m.w, m.h]).toEqual([backed.w, backed.h]);
    expect(m.px[0], 'no backing at the corner').toBeNull();
    expect(m.px, 'the same glyphs, clear round them').toEqual(backed.px.map((p) => (p === UI_COLOURS.ink ? p : null)));
  });
});

describe('the favicon', () => {
  it('is the 16 px comet as whole-pixel rects in palette colours, its corners clear, nothing fetched', () => {
    const svg = faviconSvg();
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">/);
    expect(svg).not.toMatch(/href|url\(|<image|<script|<style/);
    const fills = new Set([...svg.matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]!));
    expect(fills).toEqual(used(FAVICON));
    expect(fills.has(W.ice[4]) && fills.has(W.stars[2]), 'the nucleus and the commit').toBe(true);
    expect(svg).not.toMatch(/<rect x="0" y="0"/); // the top-left corner is clear
    // every pixel the favicon draws is covered once
    const area = [...svg.matchAll(/<rect x="\d+" y="\d+" width="(\d+)" height="1"/g)].reduce((s, m) => s + Number(m[1]), 0);
    expect(area).toBe(FAVICON.px.filter((p) => p !== null).length);
  });
});
