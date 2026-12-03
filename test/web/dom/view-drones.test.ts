// View.setDrones under overlapping refreshes (#229, the drone twin of #227's crew race 24038926). A drone refresh
// compiles its fleet's shader on a probe before drawing it, so two refreshes of the same scan can finish out of
// order. The newest call must win: an older one that finishes compiling later changes nothing and says so (false),
// or the fleet drawn and the sessions the drone controller lists and picks from are of different refreshes. The
// renderer is a fake whose compiles this test finishes by hand; the scene, fleet and controller are the view's own.
// Every test but the control fails on session/week1 5ef4ddf (debug/drone-races): setDrones only checks the layout after its
// compile, never that a newer setDrones came meanwhile.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DroneView } from '../../../src/core/contract/drones.js';
import { project } from '../../../web/src/camera/pose.js';
import { entryOf, selectDrones } from '../../../web/src/drones/select.js';
import type { FleetEntry } from '../../../web/src/render/drone-fleet.js';
import type { SystemScene } from '../../../web/src/render/scene.js';
import { miniLayout } from '../../fixtures/contract/mini.js';
import { droneView, session } from '../../fixtures/drones.js';

const gl = vi.hoisted(() => ({
  /** Each compile waits here until the test resolves it; null resolves at once. */
  gates: null as (() => void)[] | null,
}));

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = {
      info: { programs: [] },
      compileAsync: () => (gl.gates ? new Promise<void>((r) => gl.gates!.push(r)) : Promise.resolve()),
    };
    shaderErrorsOf() { return []; }
    compileOverlay() {}
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; },
}));
// The drone panel needs a DOM; the controller only shows and hides it here.
vi.mock('../../../web/src/drones/panel.js', () => ({ DronePanel: class { onClose = () => {}; show() {} hide() {} showDetail() {} } }));

const { View } = await import('../../../web/src/view.js');
const { Drones } = await import('../../../web/src/drones/controller.js');

const head = miniLayout.source.head;
const [a, b, c] = miniLayout.planets.map((p) => p.dirId);
/** The older refresh's drone view: four sessions on three planets. */
const OLDER: DroneView = droneView(head, [session(1, a!), session(2, b!), session(3, c!), session(4, a!)]);
/** The newer refresh's: two other sessions (none of the older's keys). */
const NEWER: DroneView = droneView(head, [session(11, b!), session(12, c!)]);
const fleetOf = (v: DroneView): FleetEntry[] => selectDrones(v, () => true).shown.map(entryOf);
const keysOf = (v: DroneView): string[] => fleetOf(v).map((e) => e.key).sort();

/** The session keys of the fleet in the drawn scene (the view keeps the scene private). */
const drawnKeys = (view: InstanceType<typeof View>): string[] =>
  (view as unknown as { system: SystemScene }).system.fleet.entries.map((e) => e.key).sort();

/** Flushes pending promise callbacks until `ready` holds (each await in a chain takes one turn). */
async function until(ready: () => boolean): Promise<void> {
  for (let i = 0; i < 50 && !ready(); i++) await Promise.resolve();
  expect(ready()).toBe(true);
}

describe('View.setDrones: the newest fleet wins (#229)', () => {
  let view: InstanceType<typeof View>;
  beforeEach(async () => {
    gl.gates = null;
    view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout);
    gl.gates = [];
  });

  it('an older refresh that finishes compiling after a newer one changes nothing', async () => {
    const older = view.setDrones(fleetOf(OLDER), head);
    const newer = view.setDrones(fleetOf(NEWER), head);
    gl.gates![1]!(); // the newer fleet's compile finishes first
    expect(await newer).toBe(true);
    expect(drawnKeys(view)).toEqual(keysOf(NEWER));
    gl.gates![0]!(); // then the older one's
    expect(await older, 'the older call is stale: it must say so').toBe(false);
    expect(drawnKeys(view), 'still the newer fleet, the one the drone controller lists').toEqual(keysOf(NEWER));
  });

  it('a newer empty fleet (nothing to compile) wins over an older one still compiling', async () => {
    const older = view.setDrones(fleetOf(OLDER), head);
    expect(await view.setDrones([], head)).toBe(true);
    expect(drawnKeys(view)).toEqual([]);
    gl.gates![0]!();
    expect(await older).toBe(false);
    expect(drawnKeys(view), 'no drone of the older refresh comes back').toEqual([]);
  });

  it('the stale fleet does not survive into a reload of the same scan either', async () => {
    const older = view.setDrones(fleetOf(OLDER), head);
    const newer = view.setDrones(fleetOf(NEWER), head);
    gl.gates![1]!();
    await newer;
    gl.gates![0]!();
    await older;
    gl.gates = null;
    await view.load(miniLayout); // a reload of the same scan (an SSE reconnect) redraws the kept drones
    expect(drawnKeys(view), 'the reload keeps the newest fleet').toEqual(keysOf(NEWER));
  });

  it('in order, each refresh draws its own fleet (control: passes today)', async () => {
    const first = view.setDrones(fleetOf(OLDER), head);
    gl.gates![0]!();
    expect(await first).toBe(true);
    expect(drawnKeys(view)).toEqual(keysOf(OLDER));
    const second = view.setDrones(fleetOf(NEWER), head);
    gl.gates![1]!();
    expect(await second).toBe(true);
    expect(drawnKeys(view)).toEqual(keysOf(NEWER));
  });

  it('relabelling the drones drawn changes their labels only, and never drops a fleet still compiling (#213, Qodo 9c85ccbd)', async () => {
    const first = view.setDrones(fleetOf(OLDER), head);
    gl.gates![0]!();
    await first;
    const labels = () => (view as unknown as { system: { fleet: { entries: FleetEntry[] } } }).system.fleet.entries.map((e) => e.label);
    const compiling = view.setDrones(fleetOf(NEWER), head);
    expect(view.relabelDrones(head, () => ({ label: 'debriefed', selectedLabel: 'x debriefed' }))).toBe(true);
    expect(labels().every((l) => l === 'debriefed')).toBe(true);
    expect(drawnKeys(view)).toEqual(keysOf(OLDER)); // the same drones, relabelled
    gl.gates![1]!();
    expect(await compiling, 'the newer fleet still draws').toBe(true);
    expect(drawnKeys(view)).toEqual(keysOf(NEWER));
    expect(view.relabelDrones('b'.repeat(40), () => ({ label: 'x', selectedLabel: 'x' }))).toBe(false); // drones of another head
  });
});

// The same race end to end through the live drone controller (drones/controller.ts) over the real view: two
// refreshes of one scan (a snapshot event, then another, or a refresh whose fetch failed and redraws the kept
// view), the older one's fetch answered first, so both reach View.setDrones, and the newer one's compile finishes
// first. The controller then lists the newer sessions while the scene draws the older ones.
describe('Drones controller over the real view: the fleet drawn is the fleet listed (#229)', () => {
  const els = new Map<string, { textContent: string; hidden: boolean; contains: () => boolean }>();
  beforeEach(() => {
    els.clear();
    vi.stubGlobal('document', { activeElement: null, getElementById: (id: string) => { if (!els.has(id)) els.set(id, { textContent: '', hidden: true, contains: () => false }); return els.get(id); } });
    gl.gates = null;
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('the older refresh finishing its compile last leaves the HUD, the list and the scene in agreement', async () => {
    const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout);
    const answers: ((v: DroneView) => void)[] = [];
    const client = { drones: () => new Promise<DroneView>((r) => answers.push(r)), droneDetail: () => new Promise<never>(() => {}) };
    const announced: string[] = [];
    const drones = new Drones({ view, client: client as never, announce: (t) => announced.push(t), redraw: () => {}, release: () => {}, others: () => [], hudBottom: () => 0, debrief: () => {}, fog: () => null, missionOpen: () => false, helpOpen: () => false, tourOpen: () => false });
    gl.gates = [];

    const first = drones.refresh(head); // a snapshot event
    answers[0]!(OLDER); // its answer comes back at once
    await until(() => gl.gates!.length === 1); // and its fleet is compiling
    const second = drones.refresh(head); // the next snapshot event
    answers[1]!(NEWER);
    await until(() => gl.gates!.length === 2);
    gl.gates![1]!(); // the newer fleet compiles first
    await second;
    const hud = els.get('drones-hud')!.textContent;
    expect(hud).toMatch(/^2 drones shown/);
    gl.gates![0]!(); // then the older one
    await first;

    const listed = (drones as unknown as { shown: { key: string }[] }).shown.map((s) => s.key).sort();
    expect(listed).toEqual(keysOf(NEWER));
    expect(els.get('drones-hud')!.textContent, 'the HUD still describes the newer refresh').toBe(hud);
    expect.soft(drawnKeys(view), 'the scene draws the sessions the controller lists').toEqual(listed);

    // What the user meets: a drone on screen that a click can't select (its session isn't in the list).
    const pose = view.homePose(0)!;
    const s = (view as unknown as { system: SystemScene }).system;
    const clickable = s.fleet.spheres(s.model, 0).flatMap((sp, i) => {
      const p = sp && project(pose, sp.centre);
      if (!p) return [];
      const x = ((p.x + 1) / 2) * 1280, y = ((1 - p.y) / 2) * 720, key = s.fleet.entries[i]!.key;
      return view.pickDroneAt(x, y, pose, 0) === key ? [{ x, y, key }] : [];
    });
    expect(clickable.length, 'some drawn drone is clickable from the start pose').toBeGreaterThan(0);
    for (const d of clickable) expect.soft(drones.pick(d.x, d.y, pose, 0), `a click on drawn drone ${d.key} selects it`).toBe(true);
  });

  it('an older refresh finishing its compile while a newer one still fetches draws nothing the controller does not list', async () => {
    const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout);
    const answers: ((v: DroneView) => void)[] = [];
    const client = { drones: () => new Promise<DroneView>((r) => answers.push(r)), droneDetail: () => new Promise<never>(() => {}) };
    const drones = new Drones({ view, client: client as never, announce: () => {}, redraw: () => {}, release: () => {}, others: () => [], hudBottom: () => 0, debrief: () => {}, fog: () => null, missionOpen: () => false, helpOpen: () => false, tourOpen: () => false });
    const listed = () => (drones as unknown as { shown: { key: string }[] }).shown.map((s) => s.key).sort();
    gl.gates = [];

    const first = drones.refresh(head);
    answers[0]!(OLDER);
    await until(() => gl.gates!.length === 1); // the older fleet is compiling
    const second = drones.refresh(head); // the next snapshot event: its fetch is still out
    gl.gates![0]!(); // the older fleet finishes compiling first
    await first;
    expect(drawnKeys(view), 'the scene draws what the controller lists, not the stale refresh').toEqual(listed());
    answers[1]!(NEWER);
    await until(() => gl.gates!.length === 2);
    gl.gates![1]!();
    await second;
    expect(listed()).toEqual(keysOf(NEWER));
    expect(drawnKeys(view)).toEqual(keysOf(NEWER));
  });
});
