// #370 (Qodo 9e6fda09 on PR #273): a click goes to drones first, then the crew, then debris (live.ts), so a drone or a
// porthole behind a piece of debris must not take it. Everything drawn in front hides a drone and a porthole, debris
// included, as it hides a piece. The scene is the view's own over the mini layout, its drones, crew and debris; each
// camera looks along a line through a piece of debris at a drone (or a porthole) behind it, the click at its centre.
import { describe, expect, it, vi } from 'vitest';
import type { OrbitPose } from '../../../web/src/camera/pose.js';
import type { Sphere, Vec3 } from '../../../web/src/model/vec.js';
import { drawables } from '../../../web/src/debris/select.js';
import { entryOf, selectDrones } from '../../../web/src/drones/select.js';
import type { SystemScene } from '../../../web/src/render/scene.js';
import type { Rider } from '../../../web/src/render/ship.js';
import { miniDebris, miniLayout } from '../../fixtures/contract/mini.js';
import { droneView, session } from '../../fixtures/drones.js';

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = { info: { programs: [] }, compileAsync: () => Promise.resolve() };
    takeShaderErrors() { return []; }
    shaderErrorsOf() { return []; }
    compileOverlay() {}
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; },
}));

const { View } = await import('../../../web/src/view.js');
const { placeShip, portholes } = await import('../../../web/src/crew/place.js');
const { eyeOf } = await import('../../../web/src/camera/pose.js');
const { LOOP_SECONDS, loopPhase } = await import('../../../web/src/model/motion.js');
const { add, dot, length, normalize, scale, sub } = await import('../../../web/src/model/vec.js');

const head = miniLayout.source.head;
const scene = (view: InstanceType<typeof View>) => (view as unknown as { system: SystemScene }).system;
const crew = (n: number): Rider[] => Array.from({ length: n }, (_, i) => ({ person: `p_${(i + 1).toString(16).padStart(12, '0')}`, seed: i * 7919, captain: i === 0 }));
/** The click: the canvas centre, where the pose's target is drawn. */
const X = 640, Y = 360;

/** A camera on the line from `behind` through `front`, past `front` by `beyond`, looking at `behind`; null when its pitch would be clamped. */
function through(front: Vec3, behind: Vec3, beyond: number): OrbitPose | null {
  const eye = add(front, scale(normalize(sub(front, behind)), beyond));
  const back = sub(eye, behind), dist = length(back);
  const pose: OrbitPose = { target: behind, yaw: Math.atan2(back[0], back[2]), pitch: Math.asin(back[1] / dist), dist };
  return length(sub(eyeOf(pose), eye)) < 1e-6 * dist ? pose : null;
}

async function loaded() {
  const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
  await view.load(miniLayout);
  const homes = miniLayout.planets.map((p) => p.dirId);
  expect(await view.setDrones(selectDrones(droneView(head, homes.map((h, i) => session(i + 1, h))), () => true).shown.map(entryOf), head)).toBe(true);
  expect(await view.setCrew(crew(8), 0, head)).toBe(true);
  const pieces = drawables(miniDebris);
  const debris = (on: boolean) => expect(view.setDebris(on ? pieces : [], head, { animate: false })).toBe(true);
  debris(true);
  return { view, s: scene(view), debris };
}

/**
 * The first camera that looks through a drawn piece of debris at `targets[k]` behind it, where the piece takes the
 * click and, with the debris gone, `pickTarget` takes it for that target: the piece is all that's in front of it.
 */
function findBlocked(view: InstanceType<typeof View>, s: SystemScene, debris: (on: boolean) => void, targets: (Sphere & { key: string; facing?: Vec3 })[],
  pickTarget: (pose: OrbitPose) => string | null) {
  const pieces = s.debris.spheres(s.model, 0).flatMap((p, i) => (p ? [{ ...p, id: s.debris.entries[i]!.piece.id }] : []));
  const candidates: { pose: OrbitPose; key: string; id: string }[] = [];
  for (const t of targets) {
    for (const p of pieces) {
      if (t.facing && dot(t.facing, sub(p.centre, t.centre)) <= 0) continue; // a porthole is clickable only from outside the hull
      const pose = through(p.centre, t.centre, 4 * p.radius);
      if (pose && view.pickDebrisAt(X, Y, pose, 0) === p.id) candidates.push({ pose, key: t.key, id: p.id });
    }
  }
  debris(false);
  const found = candidates.find((c) => pickTarget(c.pose) === c.key);
  debris(true);
  return found;
}

describe('a click on debris in front of a drone or a porthole picks the debris (#370)', () => {
  it('a drone behind a piece of debris is hidden by it, as by a planet', async () => {
    const { view, s, debris } = await loaded();
    const drones = s.fleet.spheres(s.model, 0).flatMap((d, i) => (d ? [{ ...d, key: s.fleet.entries[i]!.key }] : []));
    expect(drones.length).toBeGreaterThan(0);
    const found = findBlocked(view, s, debris, drones, (pose) => view.pickDroneAt(X, Y, pose, 0));
    expect(found, 'a camera with a piece of debris in front of a drone').toBeDefined();
    expect(view.pickDebrisAt(X, Y, found!.pose, 0), 'the piece is under the click').toBe(found!.id);
    expect(view.pickDroneAt(X, Y, found!.pose, 0), 'the drone behind it is not').toBeNull();
  });

  it('a porthole behind a piece of debris is hidden by it, as by a planet', async () => {
    const { view, s, debris } = await loaded();
    const spec = s.crew.spec!;
    const holes = portholes(spec, placeShip(s.model, 0), loopPhase(0) * LOOP_SECONDS);
    const riders = s.crew.riders.flatMap((r) => {
      const h = holes[r.seat];
      return h ? [{ centre: h.centre, radius: h.radius, facing: h.normal, key: r.rider.person }] : [];
    });
    expect(riders.length).toBeGreaterThan(0);
    const found = findBlocked(view, s, debris, riders, (pose) => view.pickCrewAt(X, Y, pose, 0));
    expect(found, 'a camera with a piece of debris in front of a porthole').toBeDefined();
    expect(view.pickDebrisAt(X, Y, found!.pose, 0), 'the piece is under the click').toBe(found!.id);
    expect(view.pickCrewAt(X, Y, found!.pose, 0), 'the porthole behind it is not').toBeNull();
  });
});
