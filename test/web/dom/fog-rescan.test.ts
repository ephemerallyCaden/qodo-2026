// #120 and #128 (debug/fog-rescan): the real View and its FogLedger around a rescan, with a fake renderer.
//
// #120: the review panel's fog paths (Panel.refetchFog after a 409, and a chart's own ChartResult.fog,
// panel.ts:145-156, 226, 266) hand View.applyFog a fog of whatever head the server is at. When a rescan has
// moved the server past the drawn layout, FogLedger.apply (model/fog.ts:204-215) reads it as "no usable
// view": it drops the drawn fog, which is still the right one for the drawn layout, draws every file fogged,
// and marks the panel's ticket applied, so the reload that is already fetching (an older ticket) has its own,
// matching fog refused. live.ts pairFog (live.ts:47-53) keeps the drawn fog in the same case; this path
// doesn't go through it.
//
// #128 AC1: FogLedger.setLayout keeps the replaced fog in `prior` so a rescan's refog rolls in (78d24b5), but
// apply() clears `prior` on every applied ticket, a null fog included (fog.ts:210). A reload whose fog is null
// (the fog fetch failed, or came from yet another scan: pairFog answers null) therefore forgets it, and the
// matching fog that arrives on the next update snaps in: no refog front, and fogChange is 0, so live.ts's onFog
// announces nothing. #120's dropped fog leads to the same snap.
//
// Fails on session/week1 cc80abd (and on 5ef4ddf: PR #262 does not touch the fog).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FogView } from '../../../src/core/contract/fog.js';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import type { FileFogAt } from '../../../web/src/model/fog.js';
import { startPose } from '../../../web/src/camera/pose.js';
import type { SystemScene } from '../../../web/src/render/scene.js';
import { miniLayout } from '../../fixtures/contract/mini.js';
import { checkFog } from '../../../web/src/model/validate.js';

const gl = vi.hoisted(() => ({
  /** Each compile waits here until the test resolves it; null resolves at once. */
  gates: null as (() => void)[] | null,
}));

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = { info: { programs: [] }, compileAsync: () => (gl.gates ? new Promise<void>((r) => gl.gates!.push(r)) : Promise.resolve()) };
    takeShaderErrors() { return []; }
    compileOverlay() {}
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; },
}));

const { View } = await import('../../../web/src/view.js');
type V = InstanceType<typeof View>;

const A = miniLayout.source.head;
const B = 'b'.repeat(40);
const layoutAt = (head: string): LayoutV1 => ({ ...miniLayout, source: { ...miniLayout.source, head } });
/** The mini fixture's first planet and its first two settlements. */
const planet = miniLayout.planets[0]!;
const ONE = planet.surface.settlements[0]!.fileId as string, TWO = planet.surface.settlements[1]!.fileId as string;

/** A fog of `head` over the mini layout: each file at `level(id)`, clear by default. */
function fogAt(head: string, level: (id: string) => 'fogged' | 'haze' | 'clear' = () => 'clear'): FogView {
  const ids = (p: LayoutV1['planets'][number]) => [...p.surface.settlements.map((s) => s.fileId as string), ...p.moons.map((m) => m.fileId as string)];
  const all = [...miniLayout.planets.flatMap(ids), ...miniLayout.star.moonlets.map((m) => m.fileId as string)].sort();
  const count = (list: string[]) => {
    const n = (l: string) => list.filter((id) => level(id) === l).length;
    return { total: list.length, fogged: n('fogged'), haze: n('haze'), clear: n('clear') };
  };
  const planets = [...miniLayout.planets].sort((a, b) => (a.dirId < b.dirId ? -1 : 1));
  const starIds = miniLayout.star.moonlets.map((m) => m.fileId as string);
  /** #210: every file weighs 1, so each body weighs its file count and its clear count (no "start here" list). */
  const body = (list: string[]) => ({ weight: list.length, clearWeight: list.filter((id) => level(id) === 'clear').length, start: [] });
  return {
    schemaVersion: 'fog.2', head, baseline: null, charted: true,
    files: all.map((fileId) => (level(fileId) === 'fogged' ? { fileId: fileId as never, state: 'fogged' as const, reasons: ['agent' as const], since: head }
      : { fileId: fileId as never, state: level(fileId) as 'haze' | 'clear', reasons: [], since: null })),
    planets: planets.map((p) => ({ dirId: p.dirId, ...count(ids(p)) })),
    star: count(starIds),
    mastery: {
      files: all.map((fileId) => ({ fileId: fileId as never, weight: 1 })),
      planets: planets.map((p) => ({ dirId: p.dirId, ...body(ids(p)) })),
      star: body(starIds),
    },
  };
}

const scene = (v: V) => (v as unknown as { system: SystemScene }).system;
/** What the first planet's fog shader is given at `frame` for each of its files (PlanetFog.set), in surface order. */
function planetFog(v: V, frame: number): readonly FileFogAt[] {
  const s = scene(v);
  s.pose(frame, startPose(s.model), 180);
  return (s.planets[0]!.fog as unknown as { at: readonly FileFogAt[] }).at;
}
/** File `id`'s rest level (0 clear, 1 misted, 2 fogged) and front (0 none, 1 clear, 2 refog) drawn on the first planet. */
const drawn = (v: V, id: string, frame: number) => {
  const k = planet.surface.settlements.findIndex((s) => s.fileId === id);
  const f = planetFog(v, frame)[k]!;
  return { level: f.level, front: f.kind };
};

let v: V;
beforeEach(async () => {
  gl.gates = null;
  v = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
});

describe('#120: a panel fog of a newer scan than the drawn layout', () => {
  // The user had charted TWO (misted) and is reading ONE's diff; everything else is clear.
  const before = fogAt(A, (id) => (id === ONE ? 'fogged' : id === TWO ? 'haze' : 'clear'));
  // The rescan's fog, as POST /api/chart (or the 409 retry's GET /api/fog) answers it: ONE charted too.
  const after = fogAt(B, (id) => (id === ONE || id === TWO ? 'haze' : 'clear'));

  it('keeps drawing the fog of the drawn layout (it never blanks to every file fogged)', async () => {
    await v.load(layoutAt(A), before, { animate: false });
    expect(drawn(v, TWO, 0), 'not vacuous: TWO is drawn misted before').toEqual({ level: 1, front: 0 });
    expect(drawn(v, planet.surface.settlements[2]!.fileId, 0).level, 'and the third file clear').toBe(0);

    const ticket = v.fogTicket(); // Panel.write / refetchFog take one, then the server answers with the rescan's fog
    v.applyFog(after, ticket);

    const all = planetFog(v, 1).map((f) => f.level);
    console.log(`#120 after the panel's fog of ${B.slice(0, 7)} over layout ${A.slice(0, 7)}: view.fog=${v.fog === null ? 'null' : v.fog.head.slice(0, 7)}, notice=${v.fogNotice}, levels ${all.join(',')}`);
    expect(v.fog, 'the fog of the drawn layout is still evidence for it (live.ts pairFog keeps it too)').not.toBeNull();
    expect(all, 'no file that was misted or clear is drawn fogged').toEqual([2, 1, 0]);
  });

  it('a reload already fetching when the panel answer lands still draws its own matching fog', async () => {
    await v.load(layoutAt(A), before, { animate: false });
    const reload = v.fogTicket(); // loadOnce: the ticket is taken before the layout and fog fetches (live.ts:177)
    const panel = v.fogTicket(); // the chart's answer (or the 409 retry) lands while the reload compiles or fetches
    v.applyFog(after, panel);
    await v.load(layoutAt(B), after, { ticket: reload, animate: false });

    const all = planetFog(v, 1).map((f) => f.level);
    console.log(`#120 after the reload of ${B.slice(0, 7)} with its own fog: view.fog=${v.fog === null ? 'null' : v.fog.head.slice(0, 7)}, levels ${all.join(',')}`);
    expect(v.fog?.head, 'layout B is drawn with fog B, the newest fog the view was given').toBe(B);
    expect(all).toEqual([1, 1, 0]);
  });
});

describe('#120 and PR #262\'s R1 class: a fog answer that lands while View.load compiles', () => {
  // View.load moves the ledger to the new layout's head only after its compile (view.ts: fogs.setLayout after
  // compileAsync), so an applyFog during the compile is judged against the outgoing layout, like the setters
  // #262 fixed for drones, crew and beacons. Here the panel's answer is of the very scan being loaded.
  it('a fog of the layout being loaded, applied mid-compile, is drawn once the layout is swapped in', async () => {
    const before = fogAt(A, (id) => (id === ONE ? 'fogged' : id === TWO ? 'haze' : 'clear'));
    const after = fogAt(B, (id) => (id === ONE || id === TWO ? 'haze' : 'clear'));
    await v.load(layoutAt(A), before, { animate: false });
    gl.gates = [];
    const reload = v.fogTicket();
    const load = v.load(layoutAt(B), after, { ticket: reload, animate: false }); // compiling
    expect(gl.gates.length, 'the load is waiting on its compile').toBe(1);
    v.applyFog(after, v.fogTicket()); // the chart's answer, of B, while B compiles
    const mid = v.fog;
    gl.gates[0]!();
    await load;
    console.log(`mid-compile: view.fog during the compile=${mid === null ? 'null' : mid.head.slice(0, 7)}; after the swap=${v.fog === null ? 'null' : v.fog.head.slice(0, 7)}, levels ${planetFog(v, 1).map((f) => f.level).join(',')}`);
    expect(v.fog?.head, 'layout B is drawn with fog B: both answers it was given are of B').toBe(B);
  });
});

describe('#128 AC1: a refog that arrives with a rescan rolls in and is counted', () => {
  // ONE was misted (charted); the rescan's commit changes it, so it refogs. TWO stays misted.
  const before = fogAt(A, (id) => (id === ONE || id === TWO ? 'haze' : 'clear'));
  const after = fogAt(B, (id) => (id === ONE ? 'fogged' : id === TWO ? 'haze' : 'clear'));
  const FRAME = 50;

  it('control: a reload with its own fog runs the refog front and counts it (passes today)', async () => {
    await v.load(layoutAt(A), before, { animate: false });
    planetFog(v, FRAME); // the last frame drawn
    (v as unknown as { lastFrame: number }).lastFrame = FRAME;
    await v.load(layoutAt(B), after);
    expect(v.fogChange).toEqual({ cleared: 0, refogged: 1 });
    expect(drawn(v, ONE, FRAME + 1)).toEqual({ level: 2, front: 2 });
  });

  it('a reload whose fog fetch failed (pairFog: null), then the matching fog on the next update', async () => {
    await v.load(layoutAt(A), before, { animate: false });
    (v as unknown as { lastFrame: number }).lastFrame = FRAME;
    await v.load(layoutAt(B), null); // loadOnce with { error } or a fog of yet another scan: pairFog gives null (live.ts:47-53)
    v.applyFog(after, v.fogTicket()); // refreshOnce, on the fog event that follows
    console.log(`#128 after a null-fog reload, then fog ${B.slice(0, 7)}: fogChange=${JSON.stringify(v.fogChange)}, ONE drawn ${JSON.stringify(drawn(v, ONE, FRAME + 1))}`);
    expect(v.fogChange, 'live.ts onFog announces "1 file refogged" only from this').toEqual({ cleared: 0, refogged: 1 });
    expect(drawn(v, ONE, FRAME + 1), 'ONE rolls back in (refog front), not a snap').toEqual({ level: 2, front: 2 });
  });

  it('after #120\'s panel answer dropped the fog, the reload\'s refog still rolls in', async () => {
    await v.load(layoutAt(A), before, { animate: false });
    (v as unknown as { lastFrame: number }).lastFrame = FRAME;
    v.applyFog(after, v.fogTicket()); // the panel's fog of B over layout A (#120)
    await v.load(layoutAt(B), after); // the reload that follows, with a newer ticket
    console.log(`#128 via #120: fogChange=${JSON.stringify(v.fogChange)}, ONE drawn ${JSON.stringify(drawn(v, ONE, FRAME + 1))}`);
    expect(v.fogChange).toEqual({ cleared: 0, refogged: 1 });
    expect(drawn(v, ONE, FRAME + 1)).toEqual({ level: 2, front: 2 });
  });
});

describe('fixture', () => {
  it('its fog views pass the view\'s own check, the #210 mastery block included', () => {
    for (const fog of [fogAt(A), fogAt(B, (id) => (id === ONE ? 'fogged' : id === TWO ? 'haze' : 'clear'))]) {
      const c = checkFog(fog);
      expect(c.ok ? [] : c.errors).toEqual([]);
    }
  });
});
