// Follow-up D: the side card's width (ui/card-resize.ts, prefs.ts `cardWidth`, card.css). The clamp keeps it between
// the card's 440 px and 70% of the window, short of the corner HUD (the prefs record's key: dom/card-resize.test.ts);
// with code open the card defaults wider, and a long code line scrolls inside its block.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cardMax, cardTop, clampCardWidth } from '../../web/src/ui/card-width.js';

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
