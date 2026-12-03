// Planet artefacts (art-direction §9 "Adopted: planet artefacts"; ported from the asset viewer's artefacts.js on
// feature/hype-gif, the human's pick, decorative as there): corrupted sectors lodged in a planet's surface glitch the
// planet's own colours. This is their placement, count, glyph clamp and loop-locked tick; the GLSL is
// render/artefacts-glsl.ts. Pure: no three.js, no DOM, no clock; seeded from the planet's own seed.
import { MAX_PLANET_RADIUS_MILLI, MIN_PLANET_RADIUS_MILLI } from '../../../src/core/layout/constants.js';
import { loopPhase, TURNS } from './motion.js';
import { mulberry32 } from './prng.js';
import { MILLI_PER_RENDER_UNIT, type PlanetModel } from './system.js';
import type { Vec3 } from './vec.js';

/** At most this many sectors a planet (the biggest). */
export const MAX_ART = 5;
/**
 * Glyph clamp: the cells across a sector stay within these bounds at any zoom. Zooming in grows each cell (in whole
 * internal px per glyph pixel) instead of adding cells; zooming out never shrinks a sector below `min` cells (discs
 * under about 1.5x that width are skipped).
 */
export const ART_CELLS = { min: 3, max: 10 } as const;
/** Glitch ticks per surface turn (7.5 a second at 24 s a turn, #174); every cell's re-roll rate (2..6 ticks) divides it. */
export const ART_TICKS = 180;
/** A glyph cell is 6 glyph pixels across (a 5x5 glyph and its gap). */
export const ART_CELL_PX = 6;
/** The planet radii (render units) the sector count runs over: the layout's smallest and biggest planet. */
export const ART_SIZE = { min: MIN_PLANET_RADIUS_MILLI / MILLI_PER_RENDER_UNIT, max: MAX_PLANET_RADIUS_MILLI / MILLI_PER_RENDER_UNIT } as const;

/** Sectors by size: 1 on the smallest planets, MAX_ART on the biggest, linear in radius, rounded to whole sectors. */
export const artefactCount = (radius: number): number =>
  Math.round(1 + (MAX_ART - 1) * Math.min(1, Math.max(0, (radius - ART_SIZE.min) / (ART_SIZE.max - ART_SIZE.min))));

export interface Sector { dir: Vec3; size: number }

/**
 * Sector centres (unit directions in the planet's own frame) and sizes in glyph cells. Longitudes step by the golden
 * angle, so any first n sectors are spread round the planet and one usually faces the camera as it turns.
 */
export function artefactSectors(rnd: () => number, count: number): Sector[] {
  const lon0 = rnd() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => {
    const lat = (i % 2 ? 1 : -1) * (0.05 + rnd() * 0.45), lon = lon0 + i * 2.39996 + (rnd() - 0.5) * 0.4;
    return { dir: [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)], size: 3.8 + rnd() * 1.8 };
  });
}

/** A planet's sectors, from its own seed (a stream of its own, so the terrain's draws are untouched). */
export const planetSectors = (p: Pick<PlanetModel, 'seed' | 'radius'>): Sector[] => artefactSectors(mulberry32(p.seed * 4241 + 97), artefactCount(p.radius));

/** The glitch tick at a frame: loop-locked (frame 0 and one loop on are the same tick), and 0 when held still (reduced motion, no flashes). */
export function artefactTick(frame: number, still: boolean): number {
  if (still) return 0;
  const ticks = ART_TICKS * TURNS.surface;
  return Math.floor(loopPhase(frame) * ticks) % ticks;
}

/**
 * The glyph clamp, as the shader works it out per sector (render/artefacts-glsl.ts): for a disc of `radiusPx`
 * internal px in a frame `viewH` rows tall, a sector of `size` (Sector.size), the glyph pixel `g` (whole px) and
 * the half-width in cells, or null when the disc can't hold an ART_CELLS.min sector.
 */
export function artefactClamp(radiusPx: number, size: number, viewH: number): { g: number; half: number; cellPx: number } | null {
  const k = Math.max(1, Math.floor(viewH / 180 + 0.5)); // the base glyph pixel: 1 at 180 rows, 2 at 360
  if (radiusPx < ART_CELLS.min * 4.5 * k) return null;
  let cells = (size * radiusPx) / (50 * k) * (0.6 + 0.4 * Math.min(1, Math.max(0, (radiusPx - 25) / 35)));
  const g = Math.max(k, Math.ceil((2 * cells * k) / ART_CELLS.max - 1e-3));
  cells = Math.max((cells * k) / g, ART_CELLS.min * 0.5);
  return { g, half: cells, cellPx: ART_CELL_PX * g };
}
