// Related to #229 (found while tracing it): View.load() builds the new scene from the view's kept drones, crew,
// beacons and debris BEFORE it awaits its shader compile (view.ts:180-183), and swaps the scene in after it. A
// setter of the same scan that lands while that compile runs updates the kept state and the scene being replaced,
// so the new scene comes up with the kept state as it was when the load began: the controller and the view's own
// getters describe the newer data while the scene draws the older. In live mode the load's own follow-up
// refreshes (live.ts:207-211) redraw it one fetch later, so this is transient there; nothing heals it otherwise.
// Reachable in live mode whenever a same-head layout load (every SSE reconnect runs update('layout'); a rescan that
// leaves HEAD where it was) overlaps a refresh still out from a snapshot event or the previous load.
// The renderer is a fake whose compiles this test finishes by hand. Fails on session/week1 5ef4ddf.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BeaconView } from '../../../src/core/contract/beacons.js';
import { drawables } from '../../../web/src/debris/select.js';
import { entryOf, selectDrones } from '../../../web/src/drones/select.js';
import type { Rider } from '../../../web/src/render/ship.js';
import type { SystemScene } from '../../../web/src/render/scene.js';
import { miniDebris, miniLayout } from '../../fixtures/contract/mini.js';
import { droneView, session } from '../../fixtures/drones.js';

const gl = vi.hoisted(() => ({ gates: null as (() => void)[] | null }));

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = {
      info: { programs: [] },
      compileAsync: () => (gl.gates ? new Promise<void>((r) => gl.gates!.push(r)) : Promise.resolve()),
    };
    takeShaderErrors() { return []; }
    compileOverlay() {}
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; },
}));

const { View } = await import('../../../web/src/view.js');

const head = miniLayout.source.head;
const [a, b] = miniLayout.planets.map((p) => p.dirId);
const scene = (view: InstanceType<typeof View>) => (view as unknown as { system: SystemScene }).system;
const crew = (n: number): Rider[] => Array.from({ length: n }, (_, i) => ({ person: `p_${(i + 1).toString(16).padStart(12, '0')}`, seed: i * 7919, captain: i === 0 }));
const beacons = (homes: string[]): BeaconView => ({ schemaVersion: 'beacons.1', head, unplaced: 0,
  beacons: homes.map((home, i) => ({ fileId: `f_${String(i).padStart(12, '0')}` as never, path: `a/${i}.ts`, home: home as never, at: head, text: `note ${i}` })) });

describe('View.load over a setter of the same scan that lands while it compiles (related to #229)', () => {
  let view: InstanceType<typeof View>;
  beforeEach(async () => {
    gl.gates = null;
    view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout);
  });

  it('drones: the reloaded scene draws the fleet setDrones drew while the load compiled', async () => {
    const older = selectDrones(droneView(head, [session(1, a!), session(2, b!)]), () => true).shown.map(entryOf);
    const newer = selectDrones(droneView(head, [session(11, a!)]), () => true).shown.map(entryOf);
    expect(await view.setDrones(older, head)).toBe(true);
    gl.gates = [];
    const set = view.setDrones(newer, head); // gate 0: a refresh's fleet compiling
    const load = view.load(miniLayout); // gate 1: a same-head reload compiling its scene
    gl.gates[0]!();
    expect(await set, 'setDrones drew the newer fleet (on the scene about to be replaced)').toBe(true);
    gl.gates[1]!();
    await load;
    const drawn = scene(view).fleet.entries.map((e) => e.key);
    console.log(`load race, drones: setDrones returned true for ${newer.map((e) => e.key).join(',')}; the reloaded scene draws ${drawn.join(',')}`);
    expect(drawn).toEqual(newer.map((e) => e.key));
  });

  it('crew: the reloaded scene seats the crew setCrew seated while the load compiled', async () => {
    expect(await view.setCrew(crew(3), 0, head)).toBe(true);
    gl.gates = [];
    const set = view.setCrew(crew(6), 0, head);
    const load = view.load(miniLayout);
    gl.gates[0]!();
    expect(await set).toBe(true);
    gl.gates[1]!();
    await load;
    console.log(`load race, crew: setCrew returned true for 6; the reloaded ship seats ${view.crewSpec?.plan.drawn ?? 0}`);
    expect(view.crewSpec?.plan.drawn).toBe(6);
  });

  it('beacons: the reloaded scene marks the beacons setBeacons set while the load compiled', async () => {
    expect(view.setBeacons(beacons([a!]), head)).toBe(true);
    gl.gates = [];
    const load = view.load(miniLayout);
    expect(view.setBeacons(beacons([a!, b!]), head)).toBe(true); // synchronous: lands during the compile
    gl.gates[0]!();
    await load;
    console.log(`load race, beacons: view.beacons says ${view.beacons?.spots.length} marked bodies; the reloaded scene marks ${scene(view).beacons.count}`);
    expect(scene(view).beacons.count, 'the markers drawn match what view.beacons describes').toBe(view.beacons?.spots.length);
  });

  it('debris: the reloaded scene draws the pieces setDebris set while the load compiled', async () => {
    const all = drawables(miniDebris);
    expect(view.setDebris(all.slice(0, 4), head, { animate: false })).toBe(true);
    gl.gates = [];
    const load = view.load(miniLayout);
    expect(view.setDebris(all, head, { animate: false })).toBe(true);
    gl.gates[0]!();
    await load;
    const drawn = new Set(scene(view).debris.entries.map((e) => e.piece.id));
    console.log(`load race, debris: setDebris set ${all.length} pieces; the reloaded scene draws ${drawn.size}`);
    expect(drawn.size).toBe(all.length);
  });
});
