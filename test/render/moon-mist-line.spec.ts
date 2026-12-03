// #128 AC2 (debug/fog-rescan): "the moon parcel line can vanish on the lightest band" (Qodo PR #117 r6, on
// d1b8e4c). That finding was about the old moonFog's thin stage, which picked its ink with moonStep(c, ±1) and
// fell back to c on the ramp's top step. #224 (974b22f) replaced it: a misted moon now draws a 2 px equator
// line in fog.mist[b] over moonBody[b], the same light band b (render/fog-glsl.ts FOG_MOON, materials.ts:43).
// This measures what is drawn today, on the real View through the events page: every pixel a misted moon
// changes against the same frame with the moon clear, by the band colour under it, and the contrast of each
// band's pair. It asserts the line shows on every band the moons are drawn in, the lightest included.
import { expect, test } from '@playwright/test';
import { palette } from '../../src/core/palette.js';
import { systemModel } from '../../web/src/model/system.js';
import { eventsPage, fogFor, following, MINI, openView } from './harness.js';

const target = eventsPage();
const hex = (rgba: readonly number[], p: number) => `#${[0, 1, 2].map((c) => rgba[p * 4 + c]!.toString(16).padStart(2, '0')).join('')}`;
/** WCAG relative luminance and contrast ratio of two sRGB hex colours. */
const lum = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05); };

test('#128 AC2: a misted moon\'s equator line shows on every light band, the lightest included (measured)', async ({ page }) => {
  const body: readonly string[] = palette.world.moonBody, mist: readonly string[] = palette.fog.mist;
  const pairs = body.map((c, b) => ({ band: b, moon: c, line: mist[b]!, ratio: contrast(c, mist[b]!) }));
  console.log(`band pairs (moonBody[b] under fog.mist[b]): ${pairs.map((p) => `b${p.band} ${p.moon}→${p.line} ${p.ratio.toFixed(2)}:1`).join(', ')}`);

  const model = systemModel(MINI);
  const moons = new Set(MINI.planets.find((p) => p.path === 'web')!.moons.map((m) => m.fileId) as string[]);
  const view = await openView(page, target, { testMode: false });
  await page.waitForFunction(() => window.__events !== undefined);
  /** Line px by the band colour under them, over a few frames (the moons orbit, so each band gets its turn). */
  const byBand = new Map<string, Map<string, number>>();
  for (const n of [0, 120, 240]) {
    const camera = following(model, 'web', n);
    await page.evaluate(([l, f, c]) => window.__events.setup(l, f, c, 360), [MINI, fogFor(MINI), camera] as const);
    const clear = await page.evaluate((frame) => window.__events.frame(frame), n);
    await page.evaluate(([l, f, c]) => window.__events.setup(l, f, c, 360), [MINI, fogFor(MINI, () => false, (id) => moons.has(id)), camera] as const);
    const misted = await page.evaluate((frame) => window.__events.frame(frame), n);
    for (let p = 0; p < clear.width * clear.height; p++) {
      const was = hex(clear.rgba, p), is = hex(misted.rgba, p);
      if (was === is) continue;
      const m = byBand.get(was) ?? new Map<string, number>();
      m.set(is, (m.get(is) ?? 0) + 1);
      byBand.set(was, m);
    }
  }
  const rows = [...byBand].map(([was, m]) => `${was}${body.includes(was) ? ` (moonBody[${body.indexOf(was)}])` : ''} → ${[...m].map(([is, k]) => `${is} ×${k}`).join(', ')}`);
  console.log(`misted-moon px against the same frames clear:\n  ${rows.join('\n  ')}`);
  for (const p of pairs) {
    expect(p.moon, `band ${p.band}: the line is a different colour from the moon under it`).not.toBe(p.line);
    expect(byBand.get(p.moon)?.get(p.line) ?? 0, `band ${p.band} (${p.moon}): line px drawn in ${p.line}`).toBeGreaterThan(0);
  }
  expect(view.errors).toEqual([]);
});
