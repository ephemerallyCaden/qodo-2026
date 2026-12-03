// A call chain on the map (#204 AC 4): while its mission runs, the bodies it has reached are joined by lines,
// drawn like a constellation's rails (the starfield's colours only, over empty space only), and nothing when
// it ends. Through the render hook's `RenderInput.chain`; every frame fails when blank, and a frame with a
// chain fails when it draws no line.
import { expect, test } from '@playwright/test';
import type { RenderInput } from '../../src/core/contract/api.js';
import { palette } from '../../src/core/palette.js';
import { assertRendered, hex, LOW_RES, rgbaAt, type Frame } from './frame.js';
import { MINI, MINI_INPUT, openView, render, systemView, type View } from './harness.js';

const [SRC, WEB, DOCS] = MINI.planets as [typeof MINI.planets[0], typeof MINI.planets[0], typeof MINI.planets[0]];
const STARS = new Set<string>(palette.world.stars);
/** Past the lines' draw-in at 30 frames a second. */
const DRAWN = 45;

const colourAt = (f: Frame, i: number) => hex(rgbaAt(f.rgba, i * 4));
/** The pixels that differ from the same frame drawn without the chain. */
function drawn(base: Frame, withChain: Frame): { at: number[]; colours: Set<string> } {
  const at: number[] = [];
  const colours = new Set<string>();
  for (let i = 0; i < base.width * base.height; i++) {
    if (rgbaAt(base.rgba, i * 4) === rgbaAt(withChain.rgba, i * 4)) continue;
    at.push(i);
    colours.add(colourAt(withChain, i));
  }
  return { at, colours };
}

async function pair(view: View, input: RenderInput, frame: number) {
  const [base] = await render(view, { ...input, chain: null }, [frame]);
  const [withChain] = await render(view, input, [frame]);
  assertRendered(base!.pixels, base!.stats, LOW_RES);
  assertRendered(withChain!.pixels, withChain!.stats, LOW_RES);
  return drawn(base!.pixels, withChain!.pixels);
}

test.describe('a call chain on the map (#204)', () => {
  test('joins the bodies reached, in the starfield\'s colours only, and grows with each hop', async ({ page }) => {
    const view = await openView(page, systemView());
    for (const reducedMotion of [true, false]) {
      const one = await pair(view, { ...MINI_INPUT, reducedMotion, chain: [SRC.dirId, WEB.dirId] }, DRAWN);
      expect(one.at.length, 'a chain of two bodies draws a line between them').toBeGreaterThan(20);
      expect([...one.colours].every((c) => STARS.has(c)), [...one.colours].join(' ')).toBe(true);
      const two = await pair(view, { ...MINI_INPUT, reducedMotion, chain: [SRC.dirId, WEB.dirId, DOCS.dirId] }, DRAWN);
      expect(two.at.length, 'the next hop adds its line').toBeGreaterThan(one.at.length);
    }
    expect(view.errors).toEqual([]);
  });

  test('draws nothing for a chain still on its first body, or with no chain at all', async ({ page }) => {
    const view = await openView(page, systemView());
    expect((await pair(view, { ...MINI_INPUT, chain: [SRC.dirId] }, DRAWN)).at).toEqual([]);
    expect((await pair(view, { ...MINI_INPUT, chain: [SRC.dirId, SRC.dirId] }, DRAWN)).at).toEqual([]);
    expect((await pair(view, { ...MINI_INPUT, chain: [] }, DRAWN)).at).toEqual([]);
    expect(view.errors).toEqual([]);
  });

  test('refuses a chain naming a body the layout doesn\'t have', async ({ page }) => {
    const view = await openView(page, systemView());
    await expect(render(view, { ...MINI_INPUT, chain: [SRC.dirId, 'd_ffffffffffff'] }, [0])).rejects.toThrow(/invalid chain/);
  });
});
