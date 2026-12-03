// Test mode (`?test=1`): the deterministic render hook R8 drives (contract: RenderHook). No
// animation loop runs; each renderFrame(n) draws exactly frame n from the loaded input, so a frame
// is a pure function of (RenderInput, n) whatever was drawn before (principle 3).
import type { RenderHook, RenderInput, RenderStats } from '../../src/core/contract/api.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { fromCameraPose, type OrbitPose } from './camera/pose.js';
import { checkCrew } from './crew/check.js';
import { checkDebris } from './debris/check.js';
import { drawables } from './debris/select.js';
import { riderOf, seatCrew } from './crew/select.js';
import { checkDrones } from './drones/check.js';
import { checkBeacons } from './model/beacons.js';
import { checkCoChange } from './cochange/check.js';
import { entryOf, selectDrones } from './drones/select.js';
import { effectiveFrame } from './model/motion.js';
import { checkLayout } from './model/validate.js';
import { clampPixelHeight } from './model/pixels.js';
import type { FleetEntry } from './render/drone-fleet.js';
import type { View } from './view.js';

/** An input that passed every check, in the form the view takes it. */
interface Checked {
  input: RenderInput;
  layout: LayoutV1;
  drones: FleetEntry[];
  seating: ReturnType<typeof seatCrew> | null;
  debris: ReturnType<typeof drawables>;
  /** #211: the planet focused from frame 0 (RenderInput.focus), or null. */
  focus: number | null;
}

/** Checks the whole input before anything is drawn from it: a bad one throws and changes nothing. */
function check(next: RenderInput): Checked {
  const checked = checkLayout(next.layout);
  if (!checked.ok) throw new Error(`invalid layout: ${checked.errors.join('; ')}`);
  const fov = next.camera?.fovDeg;
  if (fov !== undefined && !(fov > 0 && fov < 180)) throw new Error(`invalid camera.fovDeg ${fov}: must be between 0 and 180`);
  let drones: ReturnType<typeof selectDrones>['shown'] = [];
  if (next.drones) {
    const d = checkDrones(next.drones);
    if (!d.ok) throw new Error(`invalid drones: ${d.errors.join('; ')}`);
    if (d.value.head !== checked.value.source.head) throw new Error(`drones are of ${d.value.head.slice(0, 7)} but the layout of ${checked.value.source.head.slice(0, 7)} (different scans)`);
    const planets = new Set<string>(checked.value.planets.map((p) => p.dirId));
    drones = selectDrones(d.value, (h) => h === 'star' || planets.has(h)).shown;
  }
  const head = checked.value.source.head;
  if (next.beacons) {
    const b = checkBeacons(next.beacons);
    if (!b.ok) throw new Error(`invalid beacons: ${b.errors.join('; ')}`);
    if (b.value.head !== head) throw new Error(`beacons are of ${b.value.head.slice(0, 7)} but the layout of ${head.slice(0, 7)} (different scans)`);
  }
  if (next.cochange) {
    const c = checkCoChange(next.cochange);
    if (!c.ok) throw new Error(`invalid cochange: ${c.errors.join('; ')}`);
    if (c.value.head !== head) throw new Error(`cochange is of ${c.value.head.slice(0, 7)} but the layout of ${head.slice(0, 7)} (different scans)`);
  }
  let seating: ReturnType<typeof seatCrew> | null = null;
  if (next.crew) {
    const c = checkCrew(next.crew);
    if (!c.ok) throw new Error(`invalid crew: ${c.errors.join('; ')}`);
    if (c.value.head !== head) throw new Error(`crew is of ${c.value.head.slice(0, 7)} but the layout of ${head.slice(0, 7)} (different scans)`);
    seating = seatCrew(c.value);
  }
  let debris: ReturnType<typeof drawables> = [];
  if (next.debris) {
    const d = checkDebris(next.debris);
    if (!d.ok) throw new Error(`invalid debris: ${d.errors.join('; ')}`);
    if (d.value.head !== head) throw new Error(`debris is of ${d.value.head.slice(0, 7)} but the layout of ${head.slice(0, 7)} (different scans)`);
    debris = drawables(d.value);
  }
  const focusAt = next.focus ? checked.value.planets.findIndex((p) => p.dirId === next.focus!.dirId) : -1;
  if (next.focus && focusAt < 0) throw new Error('invalid focus: dirId is not a planet of the layout');
  if (next.chain && !next.chain.every((h) => h === 'star' || checked.value.planets.some((p) => p.dirId === h))) throw new Error('invalid chain: a body is not a planet of the layout');
  return { input: next, layout: checked.value, drones: drones.map(entryOf), seating, debris, focus: next.focus ? focusAt : null };
}

/** A load a newer one replaced before it finished: it stops, and leaves the view to the newer one (#371). */
const overtaken = () => new Error('load overtaken: a newer load() began before this one finished');

export function renderHook(view: View, viewport: () => { w: number; h: number; dpr: number }): RenderHook {
  /** The load drawn: its checked input, and the camera pose held for every frame. */
  let loaded: { checked: Checked; pose: OrbitPose } | null = null;
  /**
   * #371 (Rule 11): the tickets of loads whose input passed its checks. Only the newest goes on drawing, and only it
   * rolls back after a failure; one its checks refuse touches nothing, so it takes none. A newer load never waits for
   * an older one: the older is dropped at once, and whatever of it is still compiling changes nothing when it ends
   * (the view's load and setters take `current`), so a compile that never ends holds nothing up (Rule 8).
   */
  let tickets = 0;
  /**
   * #412 (Qodo 0aafbde7): settles the newest load's caller as overtaken. The next load that passes its checks calls
   * it, so an overtaken caller hears so at once, whatever its own compile does later, or if it never ends.
   */
  let supersede: () => void = () => {};

  /**
   * Gives the view everything `c` draws. It can fail after the view took part of it (a drone or crew shader), and it
   * stops after any step at which `current` says a newer load began.
   */
  async function show(c: Checked, current: () => boolean): Promise<void> {
    const head = c.layout.source.head, next = c.input;
    await view.load(c.layout, next.fog ?? null, { animate: false, current }); // no fronts: a frame is a pure function of (input, n)
    if (!current()) throw overtaken();
    await view.setDrones(c.drones, head, current);
    if (!current()) throw overtaken();
    await view.setCrew(c.seating ? c.seating.seats.map(riderOf) : [], c.seating?.extra ?? 0, head, current); // this input's crew, never a previous load's
    if (!current()) throw overtaken();
    view.setDebris(c.debris, head, { animate: false }); // R13: this input's debris, never a previous load's; no sweep
    view.setBeacons(next.beacons ?? null, head); // this input's beacons, never a previous load's
    view.setCoChange(next.cochange ?? null, head); // #211: and its co-change, the same
    view.reducedMotion = next.reducedMotion ?? false; // the constellation draws at once, its beads frozen (#211)
    view.focusFile = next.focus?.fileId ?? null;
    view.highlight = next.highlight ?? null; // file-highlight
    view.artefacts = next.artefacts ?? false; // the planet artefacts: off unless asked, whatever the page's prefs
    view.setChain(next.chain ?? null); // #204
    view.focusSince = 0; // focused from frame 0: the lines draw in from it
    const vp = viewport();
    view.showHelp = false;
    view.depthFade = next.depthFade ?? true;
    view.resize(clampPixelHeight(next.pixelHeight), vp.w, vp.h, vp.dpr);
  }

  /**
   * One load's steps. Every way an overtaken one ends, a step's own error included, is "overtaken" (#412 Qodo
   * 6952b095), and it never becomes the load drawn, the one a later failure rolls back to (Qodo abccd4e8).
   */
  async function attempt(c: Checked, current: () => boolean): Promise<void> {
    await Promise.resolve(); // begun on the next microtask: one overtaken before then (a burst of loads) never starts
    if (!current()) throw overtaken();
    try {
      await show(c, current);
    } catch (e) {
      if (!current()) throw overtaken();
      // #177 (Qodo 0aa3823f): a step failed after the view took part of this input. The view gets the last load
      // back, so the next frame is exactly the one before; if that fails too, nothing is drawn until a load succeeds.
      // #371: only while no newer load began, which draws its own input over this one or rolls back itself; a
      // newer one that begins during the rollback stops it, and the last load stays the one to roll back to.
      const last = loaded;
      if (last) await show(last.checked, current).catch(() => { if (current()) loaded = null; });
      throw e;
    }
    // Overtaken in its last steps (the viewport callback may begin a newer load): it isn't the load drawn.
    if (!current()) throw overtaken();
    // No camera: the start pose of frame 0, held for every frame, as the live view's camera stays put
    // while the planets orbit (#60), so frame n shows how far they have moved.
    loaded = { checked: c, pose: c.input.camera ? fromCameraPose(c.input.camera) : view.homePose(0)! }; // the ship framed too when a crew is drawn (#207)
  }

  return {
    // The renderer exists (the caller built the view) and the label font is bitmap data; this also
    // waits for any document font, so `ready` means fonts have loaded.
    ready: document.fonts.ready.then(() => undefined),
    async load(next: RenderInput): Promise<void> {
      const c = check(next);
      supersede();
      const ticket = ++tickets, current = () => ticket === tickets;
      const gone = new Promise<never>((_, reject) => { supersede = () => reject(overtaken()); });
      gone.catch(() => {}); // heard only by a caller still waiting
      const run = attempt(c, current);
      run.catch(() => {}); // an overtaken load's own late outcome is never reported: its caller heard "overtaken"
      return Promise.race([run, gone]);
    },
    async renderFrame(n: number): Promise<RenderStats> {
      if (!loaded) throw new Error('renderFrame before load');
      const { checked, pose } = loaded;
      return view.draw(effectiveFrame(n, checked.input.reducedMotion ?? false), pose, checked.focus);
    },
    lowResPixels() {
      if (!loaded) throw new Error('lowResPixels before load');
      return view.pixels();
    },
  };
}

/** The hook when the renderer couldn't start: every call reports why, so a render test fails readably. */
export function brokenHook(reason: string): RenderHook {
  const fail = () => Promise.reject(new Error(reason));
  const ready = fail();
  ready.catch(() => {}); // reported to whoever awaits it, not as an unhandled rejection
  return { ready, load: fail, renderFrame: fail, lowResPixels: () => { throw new Error(reason); } };
}
