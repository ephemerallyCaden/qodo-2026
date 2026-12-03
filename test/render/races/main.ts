// Drives the real View the way live.ts does on every page open (#231, #255): an overlay refresh (drones, crew,
// debris, beacons) is still out when the event stream connects and live.ts reloads the same scan's layout
// (live.ts `update('layout')` on 'live'). View.load builds its next scene from the overlays it holds when it
// starts (view.ts load: fleet, crew, beacons, debris), then compiles; a setter that lands meanwhile draws on the scene
// about to be replaced. Served by overlay-reload.spec.ts; `/web/src/…` is mounted from web/src.
import type { BeaconView } from '../../../src/core/contract/beacons.js';
import type { CrewView } from '../../../src/core/contract/crew.js';
import type { DebrisView } from '../../../src/core/contract/debris.js';
import type { DroneView } from '../../../src/core/contract/drones.js';
import type { FogView } from '../../../src/core/contract/fog.js';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import { riderOf, seatCrew } from '../../../web/src/crew/select.js';
import { drawables } from '../../../web/src/debris/select.js';
import { entryOf, selectDrones } from '../../../web/src/drones/select.js';
import type { OrbitPose } from '../../../web/src/camera/pose.js';
import { View } from '../../../web/src/view.js';

export type Overlay = { kind: 'drones'; a: DroneView; b: DroneView } | { kind: 'crew'; a: CrewView; b: CrewView } | { kind: 'debris'; a: DebrisView; b: DebrisView }
  | { kind: 'beacons'; a: BeaconView; b: BeaconView };

const view = new View(document.getElementById('view') as HTMLCanvasElement, document.getElementById('labels') as HTMLCanvasElement);
view.showHelp = false;
view.depthFade = false;

/** Sets one overlay's data on the view, as its live controller does (drones/crew/debris controller.ts `apply`, beacons controller.ts `show`). */
function set(o: Overlay, which: 'a' | 'b'): Promise<boolean> {
  const head = o[which].head;
  if (o.kind === 'drones') {
    const v = o[which] as DroneView;
    const planets = new Set(view.model!.planets.map((p) => p.dirId as string));
    return view.setDrones(selectDrones(v, (h) => h === 'star' || planets.has(h)).shown.map(entryOf), head);
  }
  if (o.kind === 'crew') {
    const s = seatCrew(o[which] as CrewView);
    return view.setCrew(s.seats.map(riderOf), s.extra, head);
  }
  if (o.kind === 'beacons') return Promise.resolve(view.setBeacons(o[which] as BeaconView, head));
  return Promise.resolve(view.setDebris(drawables(o[which] as DebrisView), head, { animate: false }));
}

let pose: OrbitPose | null = null;
const frame = (): Uint8Array => { view.draw(0, pose!, null); return Uint8Array.from(view.pixels().rgba); };
const diff = (x: Uint8Array, y: Uint8Array): number => { let n = 0; for (let i = 0; i < x.length; i += 4) if (x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2]) n++; return n; };

const api = {
  /**
   * Loads `layout` with overlay data `a` drawn (its programs compiled and alive), then sets `b` while a reload of the
   * same layout is under way, in the order live.ts meets them: an async setter (drones, crew) was already out when the
   * reload began; debris and beacons, whose setters are synchronous, land while the reload compiles. Returns what the
   * setter said and, in pixels at frame 0 from a fixed camera, what the drawn scene holds once both have settled.
   */
  async race(layout: LayoutV1, fog: FogView, o: Overlay): Promise<{ applied: boolean; aVsB: number; racedVsB: number; racedVsA: number }> {
    await view.load(layout, fog, { animate: false });
    view.resize(180, 1280, 720, 1);
    if (!(await set(o, 'a'))) throw new Error(`${o.kind}: setting a refused`);
    pose = view.homePose(0);
    const withA = frame();
    let applied: boolean;
    if (o.kind === 'debris' || o.kind === 'beacons') {
      const reload = view.load(layout, fog, { animate: false }); // builds its next scene now, then compiles
      applied = await set(o, 'b');
      await reload;
    } else {
      const setting = set(o, 'b'); // a refresh already out
      const reload = view.load(layout, fog, { animate: false }); // the same scan's reload, begun while it compiles
      [applied] = await Promise.all([setting, reload]);
    }
    const raced = frame();
    if (!(await set(o, 'b'))) throw new Error(`${o.kind}: setting b again refused`);
    const withB = frame();
    return { applied, aVsB: diff(withA, withB), racedVsB: diff(raced, withB), racedVsA: diff(raced, withA) };
  },
};
export type RacesApi = typeof api;
declare global { interface Window { __races: RacesApi } }
window.__races = api;
(window as unknown as { __commet: unknown }).__commet = { ready: Promise.resolve() }; // what openView waits for
