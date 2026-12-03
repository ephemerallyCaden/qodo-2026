// The render hook's load() when a step after View.load() fails (#177, Qodo 0aa3823f on #127's merged head).
// load() checks the whole input first, then calls View.load() (which replaces the scene with the new layout's)
// and only then View.setDrones() and View.setCrew(), which compile their own shaders and throw a ViewError when
// that fails. Nothing rolls the scene back, and the hook keeps the previous input and pose, so the next
// renderFrame draws the new layout through the old pose, motion and focus, with neither input's crew. Acceptance
// (#177): a failed drone load leaves the hook's rendered state entirely as it was (layout, input, pose).
// The real view and hook over a fake renderer: a compile this test picks reports a shader error, as
// PixelPass.shaderErrorsOf does for a program whose GLSL failed. Fails on session/week1 5ef4ddf (debug/drone-races).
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
  /** Compiles, numbered as `failAt`, that wait until the test releases them (#371: overlapping loads). */
  holdAt: new Set<number>(),
  held: new Map<number, () => void>(),
  /** Each failure with the object whose compile reported it, as three ties a link error to its program (#412). */
  errors: [] as { root: unknown; log: string }[],
}));

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, style: { width: '1280px', height: '720px' }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = {
      info: { programs: [] },
      compileAsync: (root: unknown) => {
        const n = ++gl.compiles;
        const done = gl.holdAt.has(n) ? new Promise<void>((r) => gl.held.set(n, r)) : Promise.resolve();
        // the error is reported when the compile finishes, as three's check after compileAsync finds it
        return done.then(() => { if (gl.failAt === n) gl.errors.push({ root, log: 'ERROR: 0:1: fake compile error' }); });
      },
    };
    shaderErrorsOf(roots: readonly unknown[]) { return gl.errors.filter((x) => roots.includes(x.root)).map((x) => x.log); }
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
const THIRD = 'c'.repeat(40);
/** A third scan, its second planet moved instead. */
const third: LayoutV1 = { ...layoutAt(THIRD), planets: miniLayout.planets.map((p, i) => (i === 1 ? { ...p, slot: { ...p.slot, phaseMilliturn: 750 } } : p)) };
/** #371: a load of it with its own camera and focus, and a drone whose compile a test can hold. */
const NEWER: RenderInput = {
  layout: third,
  drones: droneView(THIRD, [session(4, p1!)]),
  camera: toCameraPose({ ...startPose(systemModel(miniLayout)), yaw: -0.7, dist: 55 }),
  focus: { dirId: p0! },
};
const MAPS = { [JSON.stringify(systemModel(miniLayout))]: 'FIRST', [JSON.stringify(systemModel(moved))]: 'SECOND', [JSON.stringify(systemModel(third))]: 'NEWER' };

/**
 * The hook after FIRST loaded, with view.draw recording what each renderFrame asks it to draw: the frame, pose
 * and focus, which input's map is drawn, and how many crew are aboard. Compared by value, so a fix that restores
 * the earlier load by loading it again passes as well as one that never replaces it.
 */
async function loaded(viewport = () => ({ w: 1280, h: 720, dpr: 1 })) {
  const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
  const hook = renderHook(view, viewport);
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

describe('renderHook.load: a failed drone step leaves the earlier load intact (#177)', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { fonts: { ready: Promise.resolve() } });
    gl.compiles = 0;
    gl.failAt = null;
    gl.holdAt = new Set();
    gl.held.clear();
    gl.errors = [];
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('the drone shader failing after View.load() throws and leaves layout, crew, pose, motion and focus as they were', async () => {
    const { hook, drawn, before } = await loaded();
    gl.compiles = 0;
    gl.failAt = 2; // SECOND's compiles: 1 the scene (View.load), 2 the drone probe (View.setDrones)
    await expect(hook.load(SECOND)).rejects.toThrow(/could not compile the drone shader/);
    await hook.renderFrame(7);
    const after = drawn[1]!;
    expect(after, "the frame after the failed load is FIRST's frame: map, crew, pose, frame and focus").toEqual(before);
  });

  it('the crew ship failing after View.load() and View.setDrones() leaves the earlier load intact too', async () => {
    const { hook, drawn, before } = await loaded();
    gl.compiles = 0;
    gl.failAt = 3; // 1 the scene, 2 the drone probe, 3 the crew ship probe
    await expect(hook.load({ ...SECOND, crew: { ...miniCrew, head: OTHER } })).rejects.toThrow(/could not compile the crew's ship/);
    await hook.renderFrame(7);
    const after = drawn[1]!;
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

// #371 (Qodo fcd589f6 on PR #273; #264's first item, Qodo 96335135 on PR #262): load()'s rollback after a failed
// step replayed the last finished load with no check that a newer load had begun meanwhile. The newer load's
// scene was replaced under it, its later steps refused (another scan's layout, a newer setDrones), and it still
// published its input and pose, so the frame drew the restored map through the newer camera and focus. Acceptance
// (#264): overlapping loads draw the last call's input, or a load that was overtaken rejects; a failed load never
// restores over a newer one. Each test holds compiles to order the steps; fails on session/week1 476fd4c7.
describe('renderHook.load: overlapping loads (#371, #264)', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { fonts: { ready: Promise.resolve() } });
    gl.compiles = 0;
    gl.failAt = null;
    gl.holdAt = new Set();
    gl.held.clear();
    gl.errors = [];
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  /** Lets every step that can run now run (they chain on promises only). */
  const settle = () => new Promise<void>((r) => { setTimeout(r, 0); });
  /** How `p` stands once every step that can run has run: 'pending', 'resolved', or its error's message. */
  const outcome = async (p: Promise<unknown>): Promise<string> => {
    let out = 'pending';
    p.then(() => { out = 'resolved'; }, (e: unknown) => { out = e instanceof Error ? e.message : String(e); });
    await settle();
    return out;
  };
  /** Finishes held compile `n`, once the load that makes it has reached it. */
  async function release(n: number): Promise<void> {
    await vi.waitFor(() => expect(gl.held.has(n), `compile ${n} is waiting`).toBe(true));
    gl.held.get(n)!();
    gl.held.delete(n);
  }
  /** What the hook draws for `input` loaded after FIRST, with nothing overlapping. */
  async function alone(input: RenderInput) {
    const { hook, drawn } = await loaded();
    await hook.load(input);
    await hook.renderFrame(7);
    return drawn[1]!;
  }

  it('an older load that fails while a newer one is still loading never puts the earlier load back over it', async () => {
    const want = await alone(NEWER);
    expect(want).toMatchObject({ map: 'NEWER', focus: 0, crew: 0, drones: 1 });
    const { hook, drawn } = await loaded();
    gl.compiles = 0;
    gl.failAt = 2;
    gl.holdAt = new Set([2, 4]); // 1 SECOND's scene, 2 its drone probe (fails); 3 NEWER's scene, 4 its drone probe
    const older = hook.load(SECOND);
    older.catch(() => {});
    await settle(); // SECOND is at its drone probe
    const newer = hook.load(NEWER);
    newer.catch(() => {});
    await settle();
    // #412 Qodo 6952b095: overtaken, whatever its own drone compile does after; its shader error is its own
    await expect(outcome(older), 'settled as overtaken while its drone compile is still out').resolves.toMatch(/overtaken/);
    await release(2);
    await release(4);
    await expect(newer).resolves.toBeUndefined();
    await hook.renderFrame(7);
    expect(drawn.at(-1), "NEWER's frame, as if it had loaded alone: its map, drones, pose and focus").toEqual(want);
  });

  it('a load overtaken while it runs rejects, and the newest failing restores the last load that finished', async () => {
    const { hook, drawn, before } = await loaded();
    gl.compiles = 0;
    gl.failAt = 3;
    gl.holdAt = new Set([1]); // 1 the overtaken load's scene (held); 2 SECOND's scene, 3 its drone probe (fails)
    const overtaken = hook.load({ ...NEWER, drones: null });
    overtaken.catch(() => {});
    await settle(); // the overtaken load is at its scene compile
    const newest = hook.load(SECOND);
    newest.catch(() => {});
    await settle();
    await release(1);
    await expect(overtaken).rejects.toThrow(/overtaken/);
    await expect(newest).rejects.toThrow(/could not compile the drone shader/);
    await hook.renderFrame(7);
    expect(drawn.at(-1), "FIRST's frame: neither the overtaken load nor the failed one").toEqual(before);
  });

  it('a load overtaken before it begins (a burst of loads) never starts, and the newest is drawn', async () => {
    const want = await alone(NEWER);
    const { hook, drawn } = await loaded();
    gl.compiles = 0;
    gl.holdAt = new Set([1]); // 1 the first load's scene (held)
    const first = hook.load({ ...SECOND, drones: null });
    first.catch(() => {});
    await settle();
    const waiting = hook.load({ layout: miniLayout });
    const newest = hook.load(NEWER);
    waiting.catch(() => {});
    newest.catch(() => {});
    await settle();
    await release(1);
    await expect(first).rejects.toThrow(/overtaken/);
    await expect(waiting).rejects.toThrow(/overtaken/);
    await expect(newest).resolves.toBeUndefined();
    expect(gl.compiles, "the first load's scene, then NEWER's scene and drone probe: the waiting load compiled nothing").toBe(3);
    await hook.renderFrame(7);
    expect(drawn.at(-1)).toEqual(want);
  });

  // Lead's review of the fix above (Rule 8, #289): running loads one at a time made a compile that never finishes
  // hold up every later load, so one hung shader compile meant no rescan was ever drawn again.
  it('a load whose compile never finishes holds up no newer load, and its scene is dropped if it ever does finish', async () => {
    const want = await alone(NEWER);
    const { hook, drawn } = await loaded();
    gl.compiles = 0;
    gl.holdAt = new Set([1]); // 1 the hung load's scene: never finishes until the test says
    const hung = hook.load({ ...SECOND, drones: null });
    hung.catch(() => {});
    await settle(); // the hung load is at its scene compile
    let drew = false;
    const newer = hook.load(NEWER).then(() => { drew = true; });
    newer.catch(() => {});
    // #412 Qodo 0aafbde7: the hung load's own caller hears "overtaken" now, not whenever (or if ever) its compile ends
    await expect(outcome(hung), 'settled as overtaken while its compile is still out').resolves.toMatch(/overtaken/);
    await vi.waitFor(() => expect(drew, 'NEWER loads while the hung compile is still out').toBe(true), { timeout: 2000 });
    await hook.renderFrame(7);
    expect(drawn.at(-1)).toEqual(want);
    await release(1); // it finishes after all: its scene never replaces NEWER's
    await expect(hung).rejects.toThrow(/overtaken/);
    await hook.renderFrame(7);
    expect(drawn.at(-1), "still NEWER's frame").toEqual(want);
  });

  it('an overtaken load\'s shader error, when its compile ends late, is its own: the newer load never reads it (#412 Qodo 44d5e174)', async () => {
    const want = await alone(NEWER);
    const { hook, drawn } = await loaded();
    gl.compiles = 0;
    gl.failAt = 1;
    gl.holdAt = new Set([1, 2]); // 1 the older load's scene (it fails, late), 2 NEWER's scene; 3 NEWER's drone probe
    const older = hook.load({ ...SECOND, drones: null });
    older.catch(() => {});
    await settle();
    const newer = hook.load(NEWER);
    newer.catch(() => {});
    await settle(); // NEWER is at its own scene compile
    await release(1); // the older compile ends with an error, while NEWER's is still out
    await settle();
    await release(2);
    await expect(newer, "NEWER's own compile was clean").resolves.toBeUndefined();
    await expect(older).rejects.toThrow(/overtaken/);
    await hook.renderFrame(7);
    expect(drawn.at(-1)).toEqual(want);
  });

  it('a newer load\'s shader failure reported before an overtaken load resumes is still the newer load\'s (#412 Qodo 325bf734)', async () => {
    const { hook, drawn, before } = await loaded();
    gl.compiles = 0;
    gl.failAt = 2;
    gl.holdAt = new Set([1, 2]); // 1 the overtaken load's scene; 2 NEWER's scene, which fails
    const older = hook.load({ ...SECOND, drones: null });
    older.catch(() => {});
    await settle();
    const newer = hook.load(NEWER);
    newer.catch(() => {});
    await settle();
    expect([...gl.held.keys()].sort()).toEqual([1, 2]);
    // Both compiles end at once: NEWER's failure is reported first, then the overtaken load resumes before NEWER does.
    gl.held.get(1)!();
    gl.held.get(2)!();
    gl.held.clear();
    await expect(newer, "NEWER's own shader failed: it must say so, not draw it").rejects.toThrow(/could not compile its shaders/);
    await expect(older).rejects.toThrow(/overtaken/);
    await hook.renderFrame(7);
    expect(drawn.at(-1), "NEWER's broken scene never drawn: FIRST's frame, its rollback").toEqual(before);
  });

  it('a load overtaken in its last steps (by a load its viewport callback starts) never becomes the one to roll back to (#412 Qodo abccd4e8)', async () => {
    let onViewport: (() => void) | null = null;
    const { hook, drawn, before } = await loaded(() => { const f = onViewport; onViewport = null; f?.(); return { w: 1280, h: 720, dpr: 1 }; });
    gl.compiles = 0;
    gl.failAt = 3; // 1 the older load's scene; 2 SECOND's scene, 3 its drone probe (fails)
    let newest: Promise<void> | null = null;
    onViewport = () => { newest = hook.load(SECOND); newest.catch(() => {}); };
    const older = hook.load({ ...NEWER, drones: null });
    older.catch(() => {});
    await expect(older).rejects.toThrow(/overtaken/);
    expect(newest, 'the viewport callback began SECOND during the older load\'s last steps').not.toBeNull();
    await expect(newest!).rejects.toThrow(/could not compile the drone shader/);
    await hook.renderFrame(7);
    expect(drawn.at(-1), "SECOND failed and rolled back to FIRST, the last load that finished un-overtaken").toEqual(before);
  });

  it('a newer load its checks refuse takes no turn: the older failing load still restores the earlier one (control)', async () => {
    const { hook, drawn, before } = await loaded();
    gl.compiles = 0;
    gl.failAt = 2;
    gl.holdAt = new Set([2]);
    const older = hook.load(SECOND);
    older.catch(() => {});
    await settle();
    await expect(hook.load({ ...NEWER, focus: { dirId: 'd_0000000000ff' as never } })).rejects.toThrow(/invalid focus/);
    await release(2);
    await expect(older).rejects.toThrow(/could not compile the drone shader/);
    await hook.renderFrame(7);
    expect(drawn.at(-1)).toEqual(before);
  });
});

// Related (found while tracing #177): View.load() itself mutates view state before its compile can fail.
// `this.debris.attach(next, head)` (view.ts:183) runs before the await; for a layout of another scan it empties
// the DebrisState's sweeps and replaces its plan (the "+N debris" counts) with the new, failed scene's. The
// catch disposes `next` and rethrows, "the old one stays shown", but the old scene's debris labels now read
// the failed load's plan.
describe('View.load: a failed compile leaves the drawn debris state as it was (related to #177)', () => {
  beforeEach(() => { gl.compiles = 0; gl.failAt = null; gl.holdAt = new Set(); gl.held.clear(); gl.errors = []; });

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
    expect(view.debris.plan, "the plan of the scene still drawn, not the failed one's").toEqual(plan);
  });
});
