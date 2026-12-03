// The title's bitmap text scales (docs/features/title-logo.md D3, W4; variation A, 2026-12-03): the pitch at the
// labels' scale (fontScale), never under 22 CSS px a line of FONT_HEIGHT font pixels, and narrowed only to fit the
// window; Play at least 28 px a line in whole steps of the view's grid; DEMO and settings at the view's scale. The
// reader's text size (accessibility settings S5) grows DEMO, settings and Play only in whole grid steps. In
// test/web/dom because title.ts is browser code.
import { describe, expect, it } from 'vitest';
import { FONT_HEIGHT } from '../../../web/src/labels/font.js';
import { fontScale } from '../../../web/src/labels/overlay.js';
import { fitWidth, PITCH_MIN_CSS, pitchScale, PLAY_MIN_CSS, playScale, sceneTextScale } from '../../../web/src/demo/title.js';
import { textPx } from '../../../web/src/settings/a11y.js';

describe('pitchScale', () => {
  it('is at least 22 CSS px a line at a device pixel ratio of 1, and the labels\' scale past that', () => {
    expect([2, 3, 4, 6, 8, 10].map((k) => pitchScale(k, 1))).toEqual([4, 4, 4, 4, 4, 5]);
    for (const k of [1, 2, 3, 4, 8, 10, 12]) {
      expect(pitchScale(k, 1) * FONT_HEIGHT).toBeGreaterThanOrEqual(PITCH_MIN_CSS);
      expect(pitchScale(k, 1)).toBeGreaterThanOrEqual(fontScale(k));
    }
  });

  it('is the same CSS size on a dense screen', () => {
    expect(pitchScale(8, 2)).toBe(8); // a 1280×720 window at DPR 2: ×8 device, 4 CSS px as at DPR 1
    expect(pitchScale(6, 2)).toBe(8); // 960×540 at DPR 2
    expect(pitchScale(4, 1.5)).toBe(6);
  });
});

describe('playScale', () => {
  it('is at least 28 CSS px a line, in whole steps of the view\'s grid', () => {
    expect([1, 2, 3, 4, 6, 8].map((k) => playScale(k, 1))).toEqual([5, 6, 6, 8, 6, 8]);
    for (const [k, dpr] of [[1, 1], [2, 1], [3, 1], [4, 1], [8, 2], [6, 2], [6, 1.5], [12, 3]] as const) {
      expect(playScale(k, dpr) % k, `×${k} at DPR ${dpr}`).toBe(0);
      expect((playScale(k, dpr) / dpr) * FONT_HEIGHT).toBeGreaterThanOrEqual(PLAY_MIN_CSS);
    }
  });

  it('grows by whole grid steps with the text size: twice at 200%', () => {
    for (const k of [2, 3, 4]) {
      expect(sceneTextScale(k, textPx(playScale(k, 1), '100'))).toBe(playScale(k, 1));
      expect(sceneTextScale(k, textPx(playScale(k, 1), '200'))).toBe(2 * playScale(k, 1));
      expect(sceneTextScale(k, textPx(playScale(k, 1), '150')) % k).toBe(0);
    }
  });
});

describe('fitWidth', () => {
  it('narrows a scale only as far as the mark needs to fit, never under 1', () => {
    expect(fitWidth(4, 132, 1200)).toBe(4);
    expect(fitWidth(8, 132, 928)).toBe(7); // the pitch at 200% in a 960 px window
    expect(fitWidth(8, 132, 1056)).toBe(8); // exactly fits
    expect(fitWidth(4, 132, 50)).toBe(1);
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
