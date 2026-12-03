// Pan maths, pure: a screen drag in normalised device units (the units picking maps CSS px into: x right, y
// down here, as the drag came) becomes a camera shift parallel to the screen. At camera speed 1 a point at the
// pose's target follows the pointer exactly; nearer points move more and farther ones less, as in any pan.
import { add, scale, type Vec3 } from '../model/vec.js';
import { ASPECT, basis, fovOf, type OrbitPose } from './pose.js';

/** A pan of CSS px (dx, dy) over a view of CSS size (w, h), in normalised device units (2 = the whole width or height). */
export const panOf = (dx: number, dy: number, w: number, h: number): [number, number] =>
  w > 0 && h > 0 ? [(2 * dx) / w, (2 * dy) / h] : [0, 0];

/**
 * The camera's shift for `pan` (NDC, y down: the content follows it), scaled by the camera speed, as multiples of
 * the pose's distance along its right and up axes.
 */
export function panShift(p: OrbitPose, pan: readonly [number, number], speed: number): [number, number] {
  const tanV = Math.tan((fovOf(p) * Math.PI) / 360);
  return [-pan[0] * tanV * ASPECT * speed, pan[1] * tanV * speed];
}

/** The world translation of the camera (eye and target together) for `pan`. */
export function panMove(p: OrbitPose, pan: readonly [number, number], speed: number): Vec3 {
  const [sx, sy] = panShift(p, pan, speed);
  const b = basis(p.yaw, p.pitch);
  return scale(add(scale(b.right, sx), scale(b.up, sy)), p.dist);
}
