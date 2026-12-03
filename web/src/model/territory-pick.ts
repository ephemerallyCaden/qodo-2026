// Which territory a point of the view shows (fu-territory): on a focused planet, hovering previews and clicking
// opens the file whose territory is under the pointer (model/territory.ts, the cells the fog shares out). The view
// ray through the point is cast onto the planet's sphere and the surface's turn undone (render/planet.ts:
// `spin.rotation.y = -turn`), then the nearest grid cell names its owner. Pure: no three.js, no DOM, no clock.
import { ASPECT, basis, eyeOf, fovOf, type OrbitPose } from '../camera/pose.js';
import { surfacePlan, type SurfacePlan } from './fog.js';
import { TURNS, turnAngle } from './motion.js';
import { planetCentre, type PlanetModel } from './system.js';
import { centresOf } from './territory.js';
import { add, dot, scale, sub, type Vec3 } from './vec.js';

/**
 * The surface cell of planet p the view ray through `ndc` (normalised device coordinates of the internal frame)
 * meets first at a frame, or null when the ray misses the planet.
 */
export function cellUnder(p: PlanetModel, pose: OrbitPose, ndc: { x: number; y: number }, frame: number): number | null {
  const b = basis(pose.yaw, pose.pitch), tanV = Math.tan((fovOf(pose) * Math.PI) / 360);
  const ray = add(b.fwd, add(scale(b.right, ndc.x * tanV * ASPECT), scale(b.up, ndc.y * tanV)));
  const d = scale(ray, 1 / Math.hypot(ray[0], ray[1], ray[2]));
  const oc = sub(eyeOf(pose), planetCentre(p, frame));
  const hb = dot(oc, d), disc = hb * hb - (dot(oc, oc) - p.radius * p.radius);
  if (disc < 0 || hb >= 0) return null; // a miss, or the planet behind the eye
  const w = scale(add(oc, scale(d, -hb - Math.sqrt(disc))), 1 / p.radius); // the hit on the unit sphere, world-aligned
  const t = turnAngle(frame, TURNS.surface), c = Math.cos(t), s = Math.sin(t);
  const q: Vec3 = [w[0] * c + w[2] * s, w[1], -w[0] * s + w[2] * c]; // the surface's own frame (system.ts surfaceDirection, inverted)
  const n = p.surface.cells, cc = centresOf(n);
  let best = -Infinity, cell = 0;
  for (let i = 0; i < n; i++) {
    const v = q[0] * cc[3 * i]! + q[1] * cc[3 * i + 1]! + q[2] * cc[3 * i + 2]!;
    if (v > best) { best = v; cell = i; } // ties: the lower cell, as the fog's own search
  }
  return cell;
}

/** Each planet's surface plan, built once per model (a reload brings new models). */
const plans = new WeakMap<PlanetModel, SurfacePlan>();
const planOf = (p: PlanetModel): SurfacePlan => {
  let plan = plans.get(p);
  if (!plan) plans.set(p, (plan = surfacePlan(p.surface)));
  return plan;
};

/** The file whose territory the view ray through `ndc` meets on planet p, or null: a miss, or a planet with no files drawn. */
export function territoryAt(p: PlanetModel, pose: OrbitPose, ndc: { x: number; y: number }, frame: number): string | null {
  const cell = cellUnder(p, pose, ndc, frame);
  if (cell === null) return null;
  const plan = planOf(p), k = plan.territory.owner[cell]!;
  return k >= 0 ? plan.fileIds[k]! : null;
}
