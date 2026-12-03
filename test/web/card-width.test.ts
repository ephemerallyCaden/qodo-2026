// Follow-up D: the side card's width (ui/card-resize.ts, prefs.ts `cardWidth`, card.css). The clamp keeps it between
// the card's 440 px and 70% of the window, short of the corner HUD (the prefs record's key: dom/card-resize.test.ts);
// with code open the card defaults wider, and a long code line scrolls inside its block.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cardMax, cardTop, clampCardWidth, sideCardWidth, sideCrowded } from '../../web/src/ui/card-width.js';

describe('the side card\'s width', () => {
  it('is clamped between the card\'s 440 px and 70% of the window, and never over the corner HUD', () => {
    expect(cardMax(1280, null)).toBe(896);
    expect(cardMax(1024, null)).toBe(716);
    // at 1024×768 with the corner HUD's right edge at 380 px: 1024 - 8 - 380 - 8
    expect(cardMax(1024, 380)).toBe(628);
    expect(clampCardWidth(300, 440, 896)).toBe(440);
    expect(clampCardWidth(700.4, 440, 896)).toBe(700);
    expect(clampCardWidth(2000, 440, 896)).toBe(896);
    expect(clampCardWidth(700, 440, 300), 'a window too narrow for both keeps the minimum').toBe(440);
  });
});

describe('card.css with code open', () => {
  const css = readFileSync(join(import.meta.dirname, '../../web/src/ui/card.css'), 'utf8').replace(/\s+/g, ' ');
  it('draws the kept width, clamped, and with a diff or code open defaults to 640 px or half the window, whichever is smaller', () => {
    expect(css).toContain('width: min(clamp(var(--card-min), var(--card-w, var(--card-min)), var(--card-max, 70vw)), calc(100vw - 16px));');
    expect(css).toMatch(/:is\(#panel:has\(pre\.diff\), #mission:has\(\.file, \.cite\), #drill:has\(\.file, \.diff\), #chain:has\(\.lines\)\) \{[^}]*var\(--card-w, max\(var\(--card-min\), min\(640px, 50vw\)\)\)/);
  });
  it('scrolls a long code line sideways inside its block, never wrapping or cutting it', () => {
    const rule = /:is\(#panel \.diff, #mission \.file, #mission \.cite \.lines, #drill \.file, #drill \.diff, #drill \.cite \.lines, #chain \.lines\) \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('overflow-x: auto');
    expect(rule).toContain('white-space: pre');
    expect(rule).toContain('overflow-wrap: normal');
  });
});

describe('the connections panel beside the side card', () => {
  const css = readFileSync(join(import.meta.dirname, '../../web/src/style.css'), 'utf8').replace(/\s+/g, ' ');
  it('leaves the side card\'s drawn width and a gap, whatever the card\'s width (#440: it overlapped the 440 px card)', () => {
    expect(css).toMatch(/#connections \{[^}]*width: min\(96ch, calc\(100vw - var\(--side-card-w, min\(64ch, 42vw\)\) - 32px\)\);/);
  });
});

describe('a docked card\'s top (--hud-bottom, ui/hud.ts)', () => {
  const corner = { right: 290, bottom: 154 }; // the corner HUD at 200% text in a 1024x768 window
  it('stays under the controls while the card at its narrowest is short of the corner HUD: nothing moves', () => {
    expect(cardTop(1280, 440, 55, { right: 416, bottom: 120 })).toBe(55); // 100% at 1280: the card's left edge is 832
    expect(cardTop(1024, 660, 55, corner)).toBe(55); // 150% at 1024: 356, past the corner's 290 + 8
    expect(cardTop(1024, 880, 55, null)).toBe(55); // no corner HUD
  });
  it('opens under the corner HUD too when even its narrowest reaches it, never covering it', () => {
    expect(cardTop(1024, 880, 55, corner)).toBe(154); // 200% at 1024: the card's left edge is 136
    expect(cardTop(600, 440, 55, corner)).toBe(154); // a window narrower than the card: it fills the window
    expect(cardTop(1024, 880, 200, corner)).toBe(200); // controls taller than the corner HUD keep their own bottom
  });
});

describe('room beside the side card for the connections panel (#440 render: fonts.spec at 1024x768)', () => {
  const w = (viewport: number, k: number, code: boolean, kept: number | null = null) => sideCardWidth({ viewport, k, code, kept, max: Math.floor(0.7 * viewport) });
  it('measures the card as card.css draws it: 440 px a text step, 640 px or half the window with code open, a kept width clamped', () => {
    expect(w(1280, 1, false)).toBe(440);
    expect(w(1280, 1, true)).toBe(640);
    expect(w(1024, 1, true)).toBe(512);
    expect(w(1024, 2, true)).toBe(880); // its own minimum wins at 200%
    expect(w(1280, 1, true, 2000)).toBe(896); // 70% of the window
  });
  it('is crowded where a connections panel beside the card would be narrower than it can be read, at that text size', () => {
    // 1024x768 at 200% with a diff open: 1024 - 880 - 32 = 112 px left, under 2 x 200 (the panel was squeezed to 112 px)
    expect(sideCrowded(1024, w(1024, 2, true), 2)).toBe(true);
    expect(sideCrowded(1280, w(1280, 2, true), 2)).toBe(true); // 368 px, under 400
    // room enough: the panel docks beside the card (connections.spec at 1280x720, 100%)
    expect(sideCrowded(1280, w(1280, 1, true), 1)).toBe(false); // 608 px
    expect(sideCrowded(1024, w(1024, 1, true), 1)).toBe(false); // 480 px
    expect(sideCrowded(1024, w(1024, 1.5, true), 1.5)).toBe(false); // 332 px, over 300
    expect(sideCrowded(1280, w(1280, 1, true, 896), 1)).toBe(false); // the widest kept width still leaves 352 px
  });
});

describe('card.css when crowded', () => {
  const css = readFileSync(join(import.meta.dirname, '../../web/src/ui/card.css'), 'utf8').replace(/\s+/g, ' ');
  it('steps every side card aside while the connections panel is open, rather than overlapping or squeezing it', () => {
    expect(css).toContain('html[data-side-crowded] body:has(> #connections:not([hidden])) :is(#panel, #mission, #drill, #chain) { display: none; }');
  });
});

