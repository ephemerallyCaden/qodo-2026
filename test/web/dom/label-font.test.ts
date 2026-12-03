// The label canvas's font provider (labels/provider.ts, the readable-fonts follow-up to R4): the bitmap measures
// exactly as font.ts, a reading font measures as its canvas text is drawn (scaled by the text size, never clipped),
// the layout's measures follow the reader's font, a font still loading is keyed apart and redrawn once it has, and
// planet labels in a reading font are kept apart. Vitest has no DOM, so the document and canvas are stubs that
// measure every glyph as a fixed advance.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FONT_HEIGHT, textWidth as bitmapWidth } from '../../../web/src/labels/font.js';
import { textHeight, textWidth } from '../../../web/src/labels/metrics.js';
import { keepApart, labelBox, lineHeight } from '../../../web/src/labels/overlay.js';
import { BITMAP, labelFont, onLabelFont, readingFont, type TextContext } from '../../../web/src/labels/provider.js';
import { setPref, startPrefs } from '../../../web/src/ui/prefs.js';

/** Measures `n` px per character at a `<size>px …` font, with ink 0.7 of the size above the baseline and 0.25 below. */
interface Fill { text: string; x: number; y: number; max: number | undefined; font: string }
function fakeContext(advance = 0.5): TextContext & { fills: Fill[] } {
  const ctx = {
    font: '10px sans-serif', fillStyle: '', textBaseline: 'alphabetic', textAlign: 'left',
    fills: [] as Fill[],
    measureText(text: string) {
      const size = Number(/^([\d.]+)px/.exec(ctx.font)![1]);
      const w = [...text].length * advance * size;
      return { width: w, actualBoundingBoxLeft: 0, actualBoundingBoxRight: w, actualBoundingBoxAscent: 0.7 * size, actualBoundingBoxDescent: 0.25 * size } as TextMetrics;
    },
    fillText(text: string, x: number, y: number, max?: number) { ctx.fills.push({ text, x, y, max, font: ctx.font }); },
    fillRect() {},
  };
  return ctx;
}

describe('the bitmap label font', () => {
  it('measures exactly as the bitmap glyphs: the label canvas in pixel is unchanged', () => {
    for (const t of ['src/core', '+3 debris', '', 'é…?']) expect(BITMAP.width(t)).toBe(bitmapWidth(t));
    expect(BITMAP.height).toBe(FONT_HEIGHT);
    expect(labelBox({ text: 'src', x: 100, y: 50, align: 'centre' }, 2, BITMAP)).toEqual({ x: 100 - bitmapWidth('src') - 2, y: 48, w: bitmapWidth('src') * 2 + 4, h: (FONT_HEIGHT + 2) * 2 });
    expect(lineHeight(3, BITMAP)).toBe((FONT_HEIGHT + 2) * 3);
  });
});

describe('a reading label font', () => {
  it('measures a line as wide as its canvas text, in font px, scaled by the text size', () => {
    const ctx = fakeContext();
    const at100 = readingFont('Test', '100', ctx), at200 = readingFont('Test', '200', ctx);
    // em = FONT_HEIGHT font px at 100%: 0.5 em a character
    expect(at100.width('abcd')).toBeCloseTo(4 * 0.5 * FONT_HEIGHT, 6);
    expect(at200.width('abcd')).toBeCloseTo(2 * at100.width('abcd'), 6);
    expect(at100.width('')).toBe(0);
    // its height reaches the font's ink above and below, in whole font px
    expect(at100.height).toBe(Math.ceil(0.95 * FONT_HEIGHT));
    expect(at200.height).toBe(Math.ceil(0.95 * 2 * FONT_HEIGHT));
    expect(at100.width('abcd')).not.toBe(bitmapWidth('abcd'));
  });

  it('draws at the label scale, its baseline under its ascent, never wider than it measured', () => {
    const ctx = fakeContext();
    const f = readingFont('Test', '150', ctx);
    f.ink(ctx as unknown as CanvasRenderingContext2D, 'src/ui', 10, 20, 2, '#ffffff');
    const em = FONT_HEIGHT * 1.5;
    expect(ctx.fills).toEqual([{ text: 'src/ui', x: 10, y: 20 + 0.7 * em * 2, max: f.width('src/ui') * 2, font: `${em * 2}px Test` }]);
  });

  it('is keyed by its family, its size and whether it has loaded', () => {
    const ctx = fakeContext();
    expect(new Set([readingFont('A', '100', ctx).key, readingFont('A', '150', ctx).key, readingFont('B', '100', ctx).key, readingFont('A', '100', ctx, false).key]).size).toBe(4);
    expect(readingFont('A', '100', ctx).key).not.toBe(BITMAP.key);
  });
});

describe('the label font now', () => {
  let loaded: () => void = () => {};
  let fontReady = false;
  beforeEach(() => {
    fontReady = false;
    const root = { dataset: {} as Record<string, string> };
    vi.stubGlobal('document', {
      documentElement: root,
      createElement: () => ({ getContext: () => fakeContext() }),
      fonts: {
        check: () => fontReady,
        load: () => new Promise<void>((resolve) => { loaded = () => { fontReady = true; resolve(); }; }),
      },
    });
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => (root.dataset['font'] ? ` 'Reading', sans-serif` : '') }));
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
    startPrefs('');
  });
  afterEach(() => { setPref('font', 'pixel'); setPref('textSize', '100'); vi.unstubAllGlobals(); });

  it('is the bitmap in the pixel font, and the reading font when the reader picks one: the layout measures in it', async () => {
    expect(labelFont()).toBe(BITMAP);
    expect(textWidth('src/core')).toBe(bitmapWidth('src/core'));
    expect(textHeight()).toBe(FONT_HEIGHT);
    const redraws: string[] = [];
    const off = onLabelFont(() => redraws.push(labelFont().key));
    setPref('font', 'dyslexic');
    expect(labelFont()).not.toBe(BITMAP);
    expect(textWidth('src/core')).toBeCloseTo(8 * 0.5 * FONT_HEIGHT, 6);
    expect(labelFont().key).toMatch(/loading$/); // drawn in its fallback until the file has loaded
    loaded();
    await Promise.resolve();
    await Promise.resolve();
    expect(labelFont().key).toMatch(/ready$/);
    expect(redraws.at(-1), 'redrawn once the font loaded').toMatch(/ready$/);
    setPref('textSize', '200');
    expect(textWidth('src/core')).toBeCloseTo(8 * FONT_HEIGHT, 6);
    setPref('font', 'pixel');
    expect(labelFont()).toBe(BITMAP);
    expect(redraws.length, 'a redraw for each change and the load').toBeGreaterThanOrEqual(4);
    off();
  });

  it('keeps planet labels apart in a reading font, and exactly where they were in the bitmap', () => {
    const labels = [{ i: 0, x: 100, y: 100 }, { i: 1, x: 110, y: 104 }, { i: 2, x: 400, y: 100 }];
    const name = (l: { i: number }) => ['src/core', 'src/sync', 'docs'][l.i]!;
    expect(keepApart(labels, name, 2, [], 720)).toEqual(labels); // pixel: today's layout
    setPref('font', 'plain');
    const apart = keepApart(labels, name, 2, [], 720);
    const boxes = apart.map((l) => labelBox({ text: name(l), x: l.x, y: l.y, align: 'centre' }, 2));
    expect(apart[0]).toEqual(labels[0]); // the nearest stays
    expect(apart[2]).toEqual(labels[2]); // one clear of the others stays
    expect(boxes[1]!.y).toBeGreaterThanOrEqual(boxes[0]!.y + boxes[0]!.h); // the next moves just below it
    // with an open panel just below, it goes above instead, never under the panel
    const panel = { x: 0, y: boxes[0]!.y + boxes[0]!.h, w: 400, h: 200 };
    const up = keepApart(labels, name, 2, [panel], 720);
    const upBox = labelBox({ text: name(up[1]!), x: up[1]!.x, y: up[1]!.y, align: 'centre' }, 2);
    expect(upBox.y + upBox.h).toBeLessThanOrEqual(boxes[0]!.y);
  });
});
