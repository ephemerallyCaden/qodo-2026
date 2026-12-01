// #231 / #255 regression (debugger reproduction, fails on the code it was written against): an overlay set while a
// layout reload of the same scan is under way must be what the view draws once both have settled. live.ts reloads the
// layout on every event-stream connect (`update('layout')` on 'live'), right after the first load, while that load's
// drone, crew and debris refreshes are still out; View.load (view.ts) builds its next scene from the overlays it
// holds when it starts, so one that lands before the swap is drawn on the scene being replaced, reported drawn
// (setDrones/setCrew resolve true, setDebris returns true), and gone once the swap lands, until the reload's own
// refresh arrives (seconds on SwiftShader, where the ship's shaders compile again). Meanwhile the HUD counts it, the
// frame doesn't draw it and a click on it does nothing (crew-panel.spec.ts:78, drone-panel.spec.ts:227 on CI).
// The page (test/render/races) drives the real View with each overlay drawn, then sets new data for it as a reload
// begins, in live.ts's order; deterministic: both await three's compileAsync, which resolves them in call order.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { CrewView } from '../../src/core/contract/crew.js';
import type { DebrisView } from '../../src/core/contract/debris.js';
import type { DroneView } from '../../src/core/contract/drones.js';
import { MINI, MINI_FOG, openView, type Target } from './harness.js';
import type { Overlay } from './races/main.js';

const FIX = join(import.meta.dirname, '../fixtures/contract');
const DRONES = JSON.parse(readFileSync(join(FIX, 'mini.drones.json'), 'utf8')) as DroneView;
const DEBRIS = JSON.parse(readFileSync(join(FIX, 'mini.debris.json'), 'utf8')) as DebrisView;
const CREW = { ...(JSON.parse(readFileSync(join(import.meta.dirname, '../golden/crew.json'), 'utf8')) as { crew: CrewView }).crew, head: MINI.source.head };

const races = (): Target => ({ name: 'races', entry: '/test/render/races/index.html', mounts: ['test/render/races', 'web/src', 'src/core', 'node_modules/three/build'].map((d) => ({ url: `/${d}/`, dir: d })) });

/** a: the same overlay with its last placed drone / last teammate / biggest piece left out; b: all of it. */
const OVERLAYS: Overlay[] = [
  { kind: 'drones', a: { ...DRONES, sessions: DRONES.sessions.filter((s) => s.key !== DRONES.sessions.filter((x) => x.home !== null).at(-1)!.key) }, b: DRONES },
  { kind: 'crew', a: { ...CREW, members: CREW.members.slice(0, -1), total: CREW.members.length - 1 }, b: CREW },
  { kind: 'debris', a: { ...DEBRIS, pieces: DEBRIS.pieces.filter((p) => p.lines !== Math.max(...DEBRIS.pieces.map((x) => x.lines))) }, b: DEBRIS },
];

test.describe('an overlay set while the same scan\'s layout reloads (#231, #255)', () => {
  for (const o of OVERLAYS) {
    test(`${o.kind}: what the setter reports drawn is drawn once the reload has swapped its scene in`, async ({ page }) => {
      const view = await openView(page, races(), { testMode: false });
      await page.waitForFunction(() => window.__races !== undefined);
      const r = await page.evaluate(([l, f, ov]) => window.__races.race(l, f, ov), [MINI, MINI_FOG, o] as const);
      console.log(`${o.kind}: setter ${r.applied ? 'reported b drawn' : 'refused b (stale)'}; frame after the reload vs b drawn: ${r.racedVsB} px differ, vs a drawn: ${r.racedVsA} px (a vs b: ${r.aVsB} px)`);
      expect(r.aVsB, 'b draws differently from a, so the check is not empty').toBeGreaterThan(0);
      if (r.applied) expect(r.racedVsB, `the setter reported b drawn, but the frame after the reload is ${r.racedVsA === 0 ? 'exactly a\'s' : 'not b\'s'}`).toBe(0);
      expect(view.errors).toEqual([]);
    });
  }
});
