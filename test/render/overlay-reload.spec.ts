// #231 / #255 regression: an overlay set while a layout reload of the same scan is under way must be what the view
// draws once both have settled. live.ts reloads the layout on every event-stream connect (`update('layout')` on
// 'live'), right after the first load, while that load's drone, crew, debris and beacon refreshes are still out. On
// 5ef4ddf View.load (view.ts) built its next scene from the overlays it held when it started, so one that landed before
// the swap was drawn on the scene being replaced, reported drawn (setDrones/setCrew resolved true, setDebris/setBeacons
// returned true), and gone once the swap landed, until the reload's own refresh arrived (seconds on SwiftShader, where
// the ship's shaders compile again). Meanwhile the HUD counted it, the frame didn't draw it and a click on it did
// nothing (crew-panel.spec.ts:78, drone-panel.spec.ts:227 on CI). These failed 9/9 there; #262's View.load, which
// re-reads what it keeps after its compile and stages the debris, closes it. The live specs hold the reload's refresh
// to cover the same gap end to end (crew-panel.spec.ts, drone-panel.spec.ts).
// The page (test/render/races) drives the real View with each overlay drawn, then sets new data for it as a reload
// begins, in live.ts's order; deterministic: both await three's compileAsync, which resolves them in call order.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Beacon, BeaconView } from '../../src/core/contract/beacons.js';
import type { CrewView } from '../../src/core/contract/crew.js';
import type { DebrisView } from '../../src/core/contract/debris.js';
import type { DroneView } from '../../src/core/contract/drones.js';
import { MINI, MINI_FOG, openView, type Target } from './harness.js';
import type { Overlay } from './races/main.js';

const FIX = join(import.meta.dirname, '../fixtures/contract');
const DRONES = JSON.parse(readFileSync(join(FIX, 'mini.drones.json'), 'utf8')) as DroneView;
const DEBRIS = JSON.parse(readFileSync(join(FIX, 'mini.debris.json'), 'utf8')) as DebrisView;
const CREW = { ...(JSON.parse(readFileSync(join(import.meta.dirname, '../golden/crew.json'), 'utf8')) as { crew: CrewView }).crew, head: MINI.source.head };
/** One beacon on each of these homes (beacons.spec.ts's shape), of mini's scan. */
const beacons = (homes: string[]): BeaconView => ({ schemaVersion: 'beacons.1', head: MINI.source.head, unplaced: 0,
  beacons: homes.map((home, i) => ({ fileId: `f_${String(i).padStart(12, '0')}`, path: `p/${i}.ts`, home: home as Beacon['home'], at: MINI.source.head, text: `note ${i}` })) });
const HOMES = MINI.planets.map((p) => p.dirId);

const races = (): Target => ({ name: 'races', entry: '/test/render/races/index.html', mounts: ['test/render/races', 'web/src', 'src/core', 'node_modules/three/build'].map((d) => ({ url: `/${d}/`, dir: d })) });

/** a: the same overlay with its last placed drone / last teammate / biggest piece / second beacon left out; b: all of it. */
const OVERLAYS: Overlay[] = [
  { kind: 'drones', a: { ...DRONES, sessions: DRONES.sessions.filter((s) => s.key !== DRONES.sessions.filter((x) => x.home !== null).at(-1)!.key) }, b: DRONES },
  { kind: 'crew', a: { ...CREW, members: CREW.members.slice(0, -1), total: CREW.members.length - 1 }, b: CREW },
  { kind: 'debris', a: { ...DEBRIS, pieces: DEBRIS.pieces.filter((p) => p.lines !== Math.max(...DEBRIS.pieces.map((x) => x.lines))) }, b: DEBRIS },
  { kind: 'beacons', a: beacons([HOMES[0]!]), b: beacons([HOMES[0]!, 'star']) },
];

test.describe('an overlay set while the same scan\'s layout reloads (#231, #255)', () => {
  for (const o of OVERLAYS) {
    // Either way races/main.ts sets b, it lands before the swap: an async setter (drones, crew) is called just before
    // the reload starts, and its compileAsync resolves before the reload's (three resolves them in call order on
    // SwiftShader); a sync one (debris, beacons) is called while the reload compiles and finishes at once. So it must
    // report b drawn, and b must be what the swapped-in scene draws.
    test(`${o.kind}: set while the reload compiles, the setter reports b drawn and the scene swapped in draws b`, async ({ page }) => {
      const view = await openView(page, races(), { testMode: false });
      await page.waitForFunction(() => window.__races !== undefined);
      const r = await page.evaluate(([l, f, ov]) => window.__races.race(l, f, ov), [MINI, MINI_FOG, o] as const);
      console.log(`${o.kind}: setter ${r.applied ? 'reported b drawn' : 'refused b (stale)'}; frame after the reload vs b drawn: ${r.racedVsB} px differ, vs a drawn: ${r.racedVsA} px (a vs b: ${r.aVsB} px)`);
      expect(r.aVsB, 'b draws differently from a, so the check is not empty').toBeGreaterThan(0);
      expect(r.applied, 'the setter, landing before the swap, reports b drawn').toBe(true);
      expect(r.racedVsB, `the frame after the reload is ${r.racedVsA === 0 ? 'exactly a\'s' : 'not b\'s'}`).toBe(0);
      expect(view.errors).toEqual([]);
    });
  }
});
