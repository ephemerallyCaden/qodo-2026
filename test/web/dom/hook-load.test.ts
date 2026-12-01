// The render hook's load() when a step after View.load() fails (#177, Qodo 0aa3823f on #127's merged head).
// load() checks the whole input first, then calls View.load() (which replaces the scene with the new layout's)
// and only then View.setDrones() and View.setCrew(), which compile their own shaders and throw a ViewError when
// that fails. Nothing rolls the scene back, and the hook keeps the previous input and pose, so the next
// renderFrame draws the new layout through the old pose, motion and focus, with neither input's crew. Acceptance
// (#177): a failed drone load leaves the hook's rendered state entirely as it was (layout, input, pose).
// The real view and hook over a fake renderer: a compile this test picks reports a shader error, as
// PixelPass.takeShaderErrors does after a GLSL failure. Fails on session/week1 5ef4ddf (debug/drone-races).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RenderInput } from '../../../src/core/contract/api.js';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import { startPose, toCameraPose, type OrbitPose } from '../../../web/src/camera/pose.js';
import { drawables } from '../../../web/src/debris/select.js';
import { systemModel } from '../../../web/src/model/system.js';
import type { SystemScene } from '../../../web/src/render/scene.js';
import { miniCrew, miniDebris, miniLayout } from '../../fixtures/contract/mini.js';
import { droneView, session } from '../../fixtures/drones.js';

const gl = vi.hoisted(() => ({
  /** Compiles since the test armed `failAt`; the one numbered `failAt` (1-based) reports a shader error. */
  compiles: 0,
  failAt: null as number | null,
  errors: [] as string[],
}));

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, style: { width: '1280px', height: '720px' }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = {
      info: { programs: [] },
      compileAsync: () => {
        gl.compiles++;
        if (gl.failAt === gl.compiles) gl.errors.push('ERROR: 0:1: fake compile error');
        return Promise.resolve();
      },
    };
    takeShaderErrors() { const e = gl.errors; gl.errors = []; return e; }
    compileOverlay() {}
    resize(h: number) { this.height = h; }
    pixels() { return { width: 320, height: this.height, data: new Uint8Array(0) }; }
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; resize() {} },
}));

const { View } = await import('../../../web/src/view.js');
const { renderHook } = await import('../../../web/src/hook.js');

const HEAD = miniLayout.source.head;
const OTHER = 'b'.repeat(40);
const layoutAt = (head: string): LayoutV1 => ({ ...miniLayout, source: { ...miniLayout.source, head } });
const [p0, p1, p2] = miniLayout.planets.map((p) => p.dirId);

/** The first load: mini with its crew aboard, from the start pose, in motion, nothing focused. */
const FIRST: RenderInput = { layout: miniLayout, crew: miniCrew };
/** Another scan of the same repo: the first planet has moved round its orbit, so the map differs. */
const moved: LayoutV1 = { ...layoutAt(OTHER), planets: miniLayout.planets.map((p, i) => (i === 0 ? { ...p, slot: { ...p.slot, phaseMilliturn: 500 } } : p)) };
/** The second: that scan with drones, its own camera, reduced motion and a focus. Its drone compile fails. */
const SECOND: RenderInput = {
  layout: moved,
  drones: droneView(OTHER, [session(1, p0!), session(2, p1!), session(3, 'star')]),
  camera: toCameraPose({ ...startPose(systemModel(miniLayout)), yaw: 1.1, dist: 40 }),
  reducedMotion: true,
  focus: { dirId: p2! },
};
const MAPS = { [JSON.stringify(systemModel(miniLayout))]: 'FIRST', [JSON.stringify(systemModel(moved))]: 'SECOND' };

describe('renderHook.load: a failed drone step leaves the earlier load intact (#177)', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { fonts: { ready: Promise.resolve() } });
    gl.compiles = 0;
    gl.failAt = null;
    gl.errors = [];
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  /**
   * The hook after FIRST loaded, with view.draw recording what each renderFrame asks it to draw: the frame, pose
   * and focus, which input's map is drawn, and how many crew are aboard. Compared by value, so a fix that restores
   * the earlier load by loading it again passes as well as one that never replaces it.
   */
  async function loaded() {
    const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    const hook = renderHook(view, () => ({ w: 1280, h: 720, dpr: 1 }));
    await hook.ready;
    await hook.load(FIRST);
    const drawn: { frame: number; pose: OrbitPose; focus: number | null; map: string; crew: number; drones: number }[] = [];
    vi.spyOn(view, 'draw').mockImplementation((frame, pose, focus) => {
      const s = (view as unknown as { system: SystemScene }).system;
      drawn.push({ frame, pose, focus, map: MAPS[JSON.stringify(view.model)] ?? 'neither', crew: view.crewSpec?.plan.drawn ?? 0, drones: s.fleet.entries.length });
      return { drawCalls: 1, triangles: 1, width: 320, height: 180 };
    });
    await hook.renderFrame(7);
    const before = drawn[0]!;
    expect(before).toMatchObject({ frame: 7, focus: null, map: 'FIRST', crew: miniCrew.members.length, drones: 0 });
    return { view, hook, drawn, before };
  }

  it('the drone shader failing after View.load() throws and leaves layout, crew, pose, motion and focus as they were', async () => {
    const { hook, drawn, before } = await loaded();
    gl.compiles = 0;
    gl.failAt = 2; // SECOND's compiles: 1 the scene (View.load), 2 the drone probe (View.setDrones)
    await expect(hook.load(SECOND)).rejects.toThrow(/could not compile the drone shader/);
    await hook.renderFrame(7);
    const after = drawn[1]!;
    console.log(`#177 drone step failed: the next frame draws ${after.map}'s map, ${after.pose === before.pose ? "FIRST's" : 'another'} pose, frame ${after.frame} (SECOND: reduced motion's still frame), focus ${after.focus} (SECOND: planet 2), ${after.crew} crew (FIRST: ${before.crew}), ${after.drones} drones (SECOND: 3)`);
    expect(after, "the frame after the failed load is FIRST's frame: map, crew, pose, frame and focus").toEqual(before);
  });

  it('the crew ship failing after View.load() and View.setDrones() leaves the earlier load intact too', async () => {
    const { hook, drawn, before } = await loaded();
    gl.compiles = 0;
    gl.failAt = 3; // 1 the scene, 2 the drone probe, 3 the crew ship probe
    await expect(hook.load({ ...SECOND, crew: { ...miniCrew, head: OTHER } })).rejects.toThrow(/could not compile the crew's ship/);
    await hook.renderFrame(7);
    const after = drawn[1]!;
    console.log(`#177 crew step failed: the next frame draws ${after.map}'s map, ${after.crew} crew, ${after.drones} drones, ${after.pose === before.pose ? "FIRST's" : 'another'} pose`);
    expect(after, "the frame after the failed load is FIRST's frame").toEqual(before);
  });

  it('a failed View.load() itself (the scene compile) already leaves everything as it was (control: passes today)', async () => {
    const { hook, drawn, before } = await loaded();
    gl.compiles = 0;
    gl.failAt = 1;
    await expect(hook.load(SECOND)).rejects.toThrow(/could not compile its shaders/);
    await hook.renderFrame(7);
    expect(drawn[1]).toEqual(before);
  });
});

// Related (found while tracing #177): View.load() itself mutates view state before its compile can fail.
// `this.debris.attach(next, head)` (view.ts:183) runs before the await; for a layout of another scan it empties
// the DebrisState's sweeps and replaces its plan (the "+N debris" counts) with the new, failed scene's. The
// catch disposes `next` and rethrows, "the old one stays shown", but the old scene's debris labels now read
// the failed load's plan.
describe('View.load: a failed compile leaves the drawn debris state as it was (related to #177)', () => {
  beforeEach(() => { gl.compiles = 0; gl.failAt = null; gl.errors = []; });

  it("a layout of another scan whose shaders fail keeps the drawn scene's debris plan and its \"+N\" counts", async () => {
    const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout);
    // 14 pieces round one planet: 12 drawn, 2 counted in its "+N debris" label
    const many = drawables({ ...miniDebris, pieces: Array.from({ length: 14 }, (_, i) => ({ ...miniDebris.pieces[0]!, id: `x_${i.toString(16).padStart(12, '0')}` as never, lines: 1000 + i })) });
    expect(view.setDebris(many, HEAD, { animate: false })).toBe(true);
    const plan = view.debris.plan;
    expect([...(plan?.overflow ?? new Map())]).toEqual([[p0, 2]]);

    gl.compiles = 0;
    gl.failAt = 1;
    await expect(view.load(layoutAt(OTHER))).rejects.toThrow(/could not compile its shaders/);
    console.log(`View.load failure: debris overflow before ${JSON.stringify([...(plan?.overflow ?? [])])}, after ${JSON.stringify([...(view.debris.plan?.overflow ?? [])])}`);
    expect(view.debris.plan, "the plan of the scene still drawn, not the failed one's").toEqual(plan);
  });
});
