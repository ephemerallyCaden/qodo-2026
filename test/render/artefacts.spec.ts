// Planet artefacts on the real view (art-direction §9 "Adopted: planet artefacts"): with RenderInput.artefacts on, the
// glitch sectors change some planet pixels from the same frame drawn with them off, and every changed pixel is a
// colour the planet already draws or its inverted lightness (Rule 5's filter rule: a glitch cell reuses the colour it
// covers), never teal; off, the frame is exactly the default one (the input's default is off, as test mode's pref
// is); the same frame draws the same pixels, and reduced motion holds them still. Every frame fails when blank.
import { expect, test } from '@playwright/test';
import type { RenderInput } from '../../src/core/contract/api.js';
import { palette } from '../../src/core/palette.js';
import { systemModel } from '../../web/src/model/system.js';
import { assertRendered, hex, LOW_RES, rgbaAt, type Frame } from './frame.js';
import { following, MINI, MINI_FOG, openView, render, systemView } from './harness.js';

const model = systemModel(MINI);
/** Every palette colour as [r, g, b] bytes. */
const COLOURS: [number, number, number][] = [];
(function walk(v: unknown): void {
  if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) COLOURS.push([1, 3, 5].map((k) => parseInt(v.slice(k, k + 2), 16)) as [number, number, number]);
  else if (Array.isArray(v)) v.forEach(walk);
  else if (typeof v === 'object' && v !== null) Object.values(v).forEach(walk);
})(palette);
/** Inverted lightness, as the shader's artInvL does it (render/artefacts-glsl.ts), in bytes. */
const invL = ([r, g, b]: [number, number, number]): [number, number, number] => {
  const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, d = 1 - mx - mn;
  return [r, g, b].map((c) => Math.round(Math.min(1, Math.max(0, c / 255 + d)) * 255)) as [number, number, number];
};
const ALLOWED = [...COLOURS, ...COLOURS.map(invL)];
const TEAL = new Set<string>(palette.accent.teal);
/** A palette colour or its inverted lightness, within 2 per channel (the GPU's float rounding of the inversion). */
const allowed = (f: Frame, i: number) => {
  const [r, g, b] = [f.rgba[4 * i]!, f.rgba[4 * i + 1]!, f.rgba[4 * i + 2]!];
  return ALLOWED.some((c) => Math.abs(c[0] - r) <= 2 && Math.abs(c[1] - g) <= 2 && Math.abs(c[2] - b) <= 2);
};
const same = (a: Frame, b: Frame) => Buffer.compare(Buffer.from(a.rgba), Buffer.from(b.rgba)) === 0;

/** The biggest planet of mini, followed close so its disc is big enough to hold its sectors; depth fade off: palette colours only. */
const BIG = [...model.planets].sort((a, b) => b.radius - a.radius)[0]!;
const input = (frame: number, on: boolean, extra: Partial<RenderInput> = {}): RenderInput =>
  ({ layout: MINI, fog: MINI_FOG, camera: following(model, BIG.path, frame), depthFade: false, artefacts: on, ...extra });
/** Frames a quarter turn of the surface apart: the sectors sit a golden angle apart, so one of these faces the camera. */
const FRAMES = [0, 180, 360, 540, 720];

test.describe('planet artefacts (art-direction §9)', () => {
  test('on: some planet pixels glitch, each a colour the planet draws or its inverted lightness, never teal; off: the default frame', async ({ page }) => {
    const view = await openView(page, systemView());
    let changed = 0;
    const bad: string[] = [];
    for (const frame of FRAMES) {
      const [off] = await render(view, input(frame, false), [frame]);
      const without: RenderInput = { ...input(frame, false) };
      delete without.artefacts; // the input's own default
      const [plain] = await render(view, without, [frame]);
      const [on] = await render(view, input(frame, true), [frame]);
      assertRendered(off!.pixels, off!.stats, LOW_RES);
      assertRendered(on!.pixels, on!.stats, LOW_RES);
      expect(same(off!.pixels, plain!.pixels), `frame ${frame}: off is the default`).toBe(true);
      for (let i = 0; i < LOW_RES.width * LOW_RES.height; i++) {
        if (rgbaAt(off!.pixels.rgba, 4 * i) === rgbaAt(on!.pixels.rgba, 4 * i)) continue;
        changed++;
        const c = hex(rgbaAt(on!.pixels.rgba, 4 * i));
        if (TEAL.has(c) || !allowed(on!.pixels, i)) bad.push(`${frame}@${i % LOW_RES.width},${Math.floor(i / LOW_RES.width)} ${c}`);
      }
    }
    expect(changed, 'the sectors changed no pixel on any frame').toBeGreaterThan(40);
    expect(bad.slice(0, 12)).toEqual([]);
    expect(view.errors).toEqual([]);
  });

  test('the same frame draws the same pixels, and reduced motion holds the glitch still', async ({ page }) => {
    const view = await openView(page, systemView());
    const [a] = await render(view, input(360, true), [360]);
    const [b] = await render(view, input(360, true), [360]);
    assertRendered(a!.pixels, a!.stats, LOW_RES);
    expect(same(a!.pixels, b!.pixels)).toBe(true);
    const still = input(0, true, { reducedMotion: true });
    const [r0, r1] = await render(view, still, [0, 300]);
    assertRendered(r0!.pixels, r0!.stats, LOW_RES);
    expect(same(r0!.pixels, r1!.pixels), 'reduced motion: frame 300 is frame 0').toBe(true);
  });
});
