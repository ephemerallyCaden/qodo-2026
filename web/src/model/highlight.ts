// The file lit on its planet (file-highlight): opening one file lights its own area of the planet's surface
// (its territory, the cells the fog shares out to it, model/territory.ts) as the focus, and its continent's
// other files' areas as context. Pure: no three.js, no DOM, no clock. Display only: the fog's levels and data
// never change with it.
import type { SurfacePlan } from './fog.js';
import type { PlanetModel } from './system.js';
import { centresOf, coverRadius } from './territory.js';

/**
 * A cell's mark: in no lit area, in the lit file's continent (context), in the lit file's own area (focus), or in
 * the territory under the pointer on the focused planet (fu-territory's hover preview).
 */
export const MARK = { none: 0, context: 1, file: 2, hover: 3 } as const;
export type Mark = (typeof MARK)[keyof typeof MARK];

/** The file drawn at surface cell `cell` of this planet (its settlement's own cell), or null: a cell holds at most one (#18). */
export function fileAtCell(p: PlanetModel, cell: number): string | null {
  return p.surface.settlements.find((s) => s.cell === cell)?.fileId ?? null;
}

/**
 * Each cell's mark for lighting `fileId` on a planet whose surface plan is `plan` and whose settlements (in plan
 * order) grow from the continents `dirs` (Settlement.dirId). Null when the file has no area here: it isn't a
 * settlement of this planet, or its cell was off the grid or taken (territories() gives it no cells).
 */
export function highlightMarks(plan: SurfacePlan, dirs: readonly string[], fileId: string): Uint8Array | null {
  const k = plan.fileIds.indexOf(fileId);
  if (k < 0 || plan.territory.size[k]! === 0) return null;
  const { owner } = plan.territory, dir = dirs[k];
  const marks = new Uint8Array(plan.territory.cells);
  for (let i = 0; i < marks.length; i++) {
    const o = owner[i]!;
    marks[i] = o === k ? MARK.file : o >= 0 && dir !== undefined && dirs[o] === dir ? MARK.context : MARK.none;
  }
  return marks;
}

/**
 * `marks` (highlightMarks', or null: nothing lit) with the territory of `hoverId` marked as the hover preview,
 * over context and unlit cells but never over the lit file's own area. Null when neither lights a cell.
 */
export function withHover(plan: SurfacePlan, marks: Uint8Array | null, hoverId: string | null): Uint8Array | null {
  const k = hoverId === null ? -1 : plan.fileIds.indexOf(hoverId);
  if (k < 0 || plan.territory.size[k]! === 0) return marks;
  const out = marks ? Uint8Array.from(marks) : new Uint8Array(plan.territory.cells);
  plan.territory.owner.forEach((o, i) => { if (o === k && out[i] !== MARK.file) out[i] = MARK.hover; });
  return out;
}

/** How far past its marked cells' centres the cap reaches, in covering radii: coverRadius is sampled, so a margin keeps every point whose nearest cell is marked inside. */
export const CAP_MARGIN = 1.5;
/** The cap that holds the whole sphere: the shader's search is never skipped. */
export const WHOLE_SPHERE: readonly [number, number, number, number] = [0, 0, 1, -2];

/**
 * The highlight's bounding cap on an n-cell grid (perf: the shaders skip their nearest-cell search outside it): a
 * unit centre and the cosine of its angular radius, holding every point of the sphere whose nearest cell is marked
 * (the farthest marked centre's angle plus CAP_MARGIN covering radii). WHOLE_SPHERE when that reaches round the
 * sphere or the marks have no centre (spread evenly all over), and when nothing is marked (the shaders are off then).
 */
export function highlightCap(n: number, marks: Uint8Array | null): readonly [number, number, number, number] {
  if (!marks) return WHOLE_SPHERE;
  const c = centresOf(n);
  let sx = 0, sy = 0, sz = 0, any = false;
  for (let i = 0; i < n; i++) if (marks[i]) { sx += c[3 * i]!; sy += c[3 * i + 1]!; sz += c[3 * i + 2]!; any = true; }
  const len = Math.hypot(sx, sy, sz);
  if (!any || len < 1e-6) return WHOLE_SPHERE;
  const x = sx / len, y = sy / len, z = sz / len;
  let far = 0;
  for (let i = 0; i < n; i++) if (marks[i]) far = Math.max(far, Math.acos(Math.max(-1, Math.min(1, x * c[3 * i]! + y * c[3 * i + 1]! + z * c[3 * i + 2]!))));
  const reach = far + CAP_MARGIN * coverRadius(n);
  return reach >= Math.PI ? WHOLE_SPHERE : [x, y, z, Math.cos(reach)];
}
