// The title card's bitmap text scales (docs/features/title-logo.md D3, W4): the pitch at the labels' scale
// (fontScale), never under 2 CSS px per font pixel; DEMO and Play at the view's scale, grown by the reader's text
// size (accessibility settings S5) only in whole steps of the view's grid. In test/web/dom because title.ts is
// browser code.
import { describe, expect, it } from 'vitest';
import { fontScale } from '../../../web/src/labels/overlay.js';
import { pitchScale, sceneTextScale } from '../../../web/src/demo/title.js';
import { textPx } from '../../../web/src/settings/a11y.js';

describe('pitchScale', () => {
  it('is max(2, fontScale(scale)) at a device pixel ratio of 1', () => {
    for (const k of [1, 2, 3, 4, 5, 6, 8]) expect(pitchScale(k, 1)).toBe(Math.max(2, fontScale(k)));
    expect([2, 3, 4, 6].map((k) => pitchScale(k, 1))).toEqual([2, 2, 2, 3]);
  });

  it('never draws under 2 CSS px a font pixel on a dense screen', () => {
    expect(pitchScale(8, 2)).toBe(4); // a 1280×720 window at DPR 2: ×8 device, the labels' 4
    expect(pitchScale(6, 2)).toBe(4); // 960×540 at DPR 2: fontScale is 3 device px, 1.5 CSS px; held at 2 CSS px
    expect(pitchScale(4, 1.5)).toBe(3);
  });
});

describe('sceneTextScale', () => {
  it('stays on the view\'s grid: k at 100% and 150%, which would fall between its lines, and 2k at 200%', () => {
    for (const k of [1, 2, 3, 4, 6, 8]) {
      expect(sceneTextScale(k, textPx(k, '100'))).toBe(k);
      expect(sceneTextScale(k, textPx(k, '200'))).toBe(2 * k);
      expect(sceneTextScale(k, textPx(k, '150')) % k).toBe(0);
    }
    expect([2, 3, 4, 6].map((k) => sceneTextScale(k, textPx(k, '150')))).toEqual([2, 3, 4, 6]);
  });
});
