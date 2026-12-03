// visual-proof scene helpers: where a planet or a drone is on screen, worked out with this checkout's
// own camera and drone code (web/src), the way test/render/review.spec.ts does, and scripted sessions
// built with the test fixtures' builders (test/fixtures/drones.ts). A scene checks that its click landed
// (the panel it expects opened), since a build under test may place things differently.
import type { DroneDetailResult, DroneSession, DroneView } from '../../../../src/core/contract/drones.js';
import { DETAIL_BUCKETS } from '../../../../src/core/contract/drones.js';
import type { DirId } from '../../../../src/core/snapshot/types.js';
import { fileIdOf } from '../../../../src/core/fog/index.js';
import { droneView, session } from '../../../../test/fixtures/drones.js';
import { focusPose, project, startPose, type OrbitPose } from '../../../../web/src/camera/pose.js';
import { shipCorners } from '../../../../web/src/crew/place.js';
import { seatCrew } from '../../../../web/src/crew/select.js';
import { planDebris, shellPoints, withDebrisHomes } from '../../../../web/src/debris/place.js';
import { drawables } from '../../../../web/src/debris/select.js';
import { DRONE_PICK_RADIUS, placeDrone } from '../../../../web/src/drones/place.js';
import { fontScale } from '../../../../web/src/labels/overlay.js';
import { placeLabels } from '../../../../web/src/labels/place.js';
import { PIXEL_HEIGHT } from '../../../../web/src/model/pixels.js';
import { planetCentre, type SystemModel } from '../../../../web/src/model/system.js';
import type { Vec3 } from '../../../../web/src/model/vec.js';
import { buildShip, type ShipSpec } from '../../../../web/src/render/ship-spec.js';
import { NOTHING_SERVED, type Served } from '../scripts/scene.js';

export interface Point { x: number; y: number }

/** A world point on screen (CSS px) from `pose`, or null behind the eye. */
export function onScreen(pose: OrbitPose, at: Vec3, width: number, height: number): (Point & { depth: number }) | null {
  const p = project(pose, at);
  return p ? { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height, depth: p.depth } : null;
}

/** The label font's pixel size at this viewport (the view's whole-number upscale of the default 180 px target). */
export const labelPx = (height: number): number => fontScale(Math.max(1, Math.floor(height / PIXEL_HEIGHT.default)));

/**
 * The view's start pose at frame 0, Home: free flight's camera until the user moves it. Like View.homePose it
 * frames the crew's ship and every debris shell `served` draws (SystemScene.startExtras), round the model with
 * those shells (the ship clears them), as test/render/demo.spec.ts works it out (#260). Nothing served: the
 * layout's own start pose.
 */
export function homePose(model: SystemModel, served: Served = NOTHING_SERVED): OrbitPose {
  const m = servedModel(model, served), ship = servedShip(served);
  return startPose(m, [...shipCorners(m, ship), ...shellPoints(m)]);
}

/** servedModel's answers by model, then by the debris served: findDrone asks once per seed and planet (Qodo 5cd0e40f). */
const servedModels = new WeakMap<SystemModel, WeakMap<object, SystemModel>>();

/** The model as the view holds it with `served`'s debris drawn: its debris homes set, so the ship and the drones clear their shells. Planned once per model and debris view. */
export function servedModel(model: SystemModel, served: Served): SystemModel {
  if (!served.debris) return model;
  const byDebris = servedModels.get(model) ?? new WeakMap<object, SystemModel>();
  servedModels.set(model, byDebris);
  const hit = byDebris.get(served.debris);
  if (hit) return hit;
  const m = withDebrisHomes(model, planDebris(model, drawables(served.debris)).pieces.map((p) => p.home));
  byDebris.set(served.debris, m);
  return m;
}

/** The ship that seats `served`'s crew; null with no one aboard (or no crew served), when the view draws none. */
export function servedShip(served: Served): ShipSpec | null {
  const seats = served.crew ? seatCrew(served.crew).seats.length : 0;
  return seats > 0 ? buildShip(seats) : null;
}

/**
 * The camera after `]` is pressed `index + 1` times from Home (homePose, over what is `served`) under reduced
 * motion, which focuses planets 0..index in model order (live.ts `cycle`), each a cut to rig.ts's focusPose
 * from the pose before; at `frame`, where reduced motion holds the clock (0).
 */
export function bracketPose(model: SystemModel, index: number, frame = 0, served: Served = NOTHING_SERVED): OrbitPose {
  let pose = homePose(model, served);
  for (let j = 0; j <= index; j++) {
    const p = model.planets[j];
    if (!p) throw new Error(`no planet ${j} (the model has ${model.planets.length})`);
    pose = focusPose(pose, planetCentre(p, frame), p.radius);
  }
  return pose;
}

export interface DronePick {
  home: DirId;
  seed: number;
  /** Where to click it: its pick sphere's centre, where the view's own picking looks (DroneFleet.spheres). */
  click: Point;
  /** Where its label would go, centred under it (placeLabels), before any panel moved it; null when placeLabels gives it none. */
  label: Point | null;
  /** Nearer the eye than its planet's centre, so a click on it picks the drone. */
  inFront: boolean;
}

/**
 * The drone at `frame` for a session with this home and seed, placed as the view places it with `served`'s debris
 * (a body drawing debris has a wider drone lane: homeBody clears its shell): where it is, where its label would go,
 * and whether it is in front of its planet. Null off screen. Its `click` is the pick sphere's centre, not the centre
 * of the drone's drawn pixels: its body and animation sit around it, 6-23 px off in #200's run, so a scene that
 * must click where a build draws the drone uses locateDrone instead (drone-panel).
 */
export function droneAt(model: SystemModel, pose: OrbitPose, home: DirId, seed: number, frame: number, width: number, height: number, served: Served = NOTHING_SERVED): DronePick | null {
  const d = placeDrone(servedModel(model, served), home, seed, frame);
  const p = model.planets.find((x) => x.dirId === home);
  if (!d || !p) return null;
  const at = onScreen(pose, d.centre, width, height), body = onScreen(pose, planetCentre(p, frame), width, height);
  if (!at || at.x < 0 || at.y < 0 || at.x >= width || at.y >= height) return null;
  const [l] = placeLabels(pose, [{ centre: d.centre, radius: DRONE_PICK_RADIUS }], [], width, height, 2 * labelPx(height), 1);
  return { home, seed, click: { x: at.x, y: at.y }, label: l ? { x: l.x, y: l.y } : null, inFront: !body || at.depth < body.depth };
}

/** The first (seed, planet) whose drone at `frame`, seen from `pose`, satisfies `want`: the search the #169 test does. `homes` limits the planets; `served` places them (droneAt). */
export function findDrone(model: SystemModel, pose: OrbitPose, frame: number, width: number, height: number, want: (d: DronePick) => boolean, homes?: readonly string[], seeds = 5000, served: Served = NOTHING_SERVED): DronePick | null {
  for (let seed = 0; seed < seeds; seed++) {
    for (const p of model.planets) {
      if (homes && !homes.includes(p.path)) continue;
      const d = droneAt(model, pose, p.dirId as DirId, seed, frame, width, height, served);
      if (d && want(d)) return d;
    }
  }
  return null;
}

/** One scripted Claude session for a drone pick (test/fixtures/drones.ts `session`), in its view. */
export function scriptedDrone(head: string, pick: Pick<DronePick, 'home' | 'seed'>, i = 1): { session: DroneSession; view: DroneView } {
  const s = session(i, pick.home, { seed: pick.seed });
  return { session: s, view: droneView(head, [s]) };
}

/** A drone panel's detail for `s`: these files at HEAD, each with its edits, all in the last slice of the timeline. */
export function scriptedDetail(s: DroneSession, head: string, files: readonly { path: string; edits: number }[]): DroneDetailResult {
  const edits = files.reduce((n, f) => n + f.edits, 0);
  return {
    ok: true, schemaVersion: 'drone-detail.1', head, key: s.key, startedAt: s.startedAt, endedAt: s.endedAt,
    files: files.map((f) => ({ fileId: fileIdOf(f.path), path: f.path, edits: f.edits })), otherFiles: 0, otherEdits: 0,
    buckets: Array.from({ length: DETAIL_BUCKETS }, (_, i) => (i === DETAIL_BUCKETS - 1 ? edits : 0)), spanMs: 3_600_000, needsRescan: false,
  };
}

/** Files of the clone under `prefix/`, in codepoint order: real paths for a scripted session's panel. */
export const filesUnder = (files: readonly string[], prefix: string, n: number): string[] =>
  files.filter((f) => f.startsWith(`${prefix}/`)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).slice(0, n);
