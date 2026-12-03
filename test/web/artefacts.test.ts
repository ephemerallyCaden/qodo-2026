// Planet artefacts (art-direction §9 "Adopted: planet artefacts", ported from the asset viewer's artefacts.js): the
// sector count by size, the seeded sectors, the glyph clamp (ART_CELLS) and the loop-locked tick, ported from the
// mockup's artefacts.test.mjs and artefact-clamp.test.mjs as pure checks of web/src/model/artefacts.ts (the shader
// works out the same clamp per sector); and the planet's uniforms, which draw nothing while off or on a disc too
// small. The pixels are test/render/artefacts.spec.ts's (CI).
import { describe, expect, it } from 'vitest';
import { palette } from '../../src/core/palette.js';
import {
  ART_CELL_PX, ART_CELLS, ART_SIZE, ART_TICKS, artefactClamp, artefactCount, artefactSectors, artefactTick, MAX_ART, planetSectors,
} from '../../web/src/model/artefacts.js';
import { LOOP_FRAMES, TURNS } from '../../web/src/model/motion.js';
import { mulberry32 } from '../../web/src/model/prng.js';
import { systemModel } from '../../web/src/model/system.js';
import { ARTEFACTS_GLSL, glyphMask } from '../../web/src/render/artefacts-glsl.js';
import { ART_SHARED, PlanetArtefacts, poseArtefacts } from '../../web/src/render/artefacts.js';
import { PLANET_FRAG } from '../../web/src/render/shaders.js';
import { miniLayout } from '../fixtures/contract/mini.js';

describe('sector count by size (the mockup\'s "1 at the smallest, 5 at the biggest, never decreasing")', () => {
  it('is 1 on the smallest planet and MAX_ART on the biggest, whole sectors, never decreasing with radius', () => {
    expect(artefactCount(ART_SIZE.min)).toBe(1);
    expect(artefactCount(ART_SIZE.min / 2)).toBe(1);
    expect(artefactCount(ART_SIZE.max)).toBe(MAX_ART);
    expect(artefactCount(ART_SIZE.max * 3)).toBe(MAX_ART);
    const sweep = Array.from({ length: 50 }, (_, i) => artefactCount(ART_SIZE.min + ((ART_SIZE.max - ART_SIZE.min) * i) / 49));
    expect(sweep.every((n, i) => Number.isInteger(n) && (i === 0 || n >= sweep[i - 1]!))).toBe(true);
    expect(new Set(sweep)).toEqual(new Set([1, 2, 3, 4, 5]));
  });

  it('every planet of a layout gets its count from its own radius, and the same seed gives the same sectors', () => {
    for (const p of systemModel(miniLayout).planets) {
      const s = planetSectors(p);
      expect(s).toHaveLength(artefactCount(p.radius));
      expect(planetSectors(p)).toEqual(s); // deterministic
      for (const x of s) {
        expect(Math.hypot(...x.dir)).toBeCloseTo(1, 9); // a unit direction in the planet's own frame
        expect(x.size).toBeGreaterThanOrEqual(3.8);
        expect(x.size).toBeLessThanOrEqual(5.6);
      }
    }
    expect(planetSectors({ seed: 7, radius: 1 })).not.toEqual(planetSectors({ seed: 8, radius: 1 })); // seeded per planet
  });

  it('spreads its sectors round the planet a golden angle apart, alternating hemispheres', () => {
    const s = artefactSectors(mulberry32(7), MAX_ART);
    const lon = s.map((x) => Math.atan2(x.dir[0], x.dir[2]));
    for (let i = 1; i < s.length; i++) {
      const step = (((lon[i]! - lon[i - 1]!) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
      expect(Math.abs(step - 2.39996)).toBeLessThan(0.41); // the golden angle, ±0.2 jitter each
      expect(Math.sign(s[i]!.dir[1])).toBe(-Math.sign(s[i - 1]!.dir[1]));
    }
  });
});

describe(`the glyph clamp: ${ART_CELLS.min}..${ART_CELLS.max} cells across a sector at any zoom (the mockup's artefact-clamp test)`, () => {
  const SIZES = [3.8, 4.7, 5.6];
  for (const viewH of [180, 360]) {
    it(`at ${viewH} rows: a sector spans ${ART_CELLS.min}..${ART_CELLS.max} cells, whole-pixel square cells that grow as the camera closes in`, () => {
      const k = Math.max(1, Math.floor(viewH / 180 + 0.5));
      for (const size of SIZES) {
        let lastG = 0, drawn = 0;
        for (let r = 4; r <= 600; r += 3) {
          const c = artefactClamp(r, size, viewH);
          if (r < ART_CELLS.min * 4.5 * k) { expect(c, `radius ${r}: too small to read`).toBeNull(); continue; }
          expect(c).not.toBeNull();
          drawn++;
          expect(2 * c!.half).toBeGreaterThanOrEqual(ART_CELLS.min - 1e-9);
          expect(2 * c!.half).toBeLessThanOrEqual(ART_CELLS.max + 1e-9);
          expect(Number.isInteger(c!.g)).toBe(true);
          expect(c!.g).toBeGreaterThanOrEqual(k);
          expect(c!.cellPx % ART_CELL_PX).toBe(0);
          expect(c!.g).toBeGreaterThanOrEqual(lastG); // zooming in grows the cells, never adds past the clamp
          lastG = c!.g;
        }
        expect(drawn).toBeGreaterThan(100);
        expect(lastG, 'a close view grows the glyph pixel').toBeGreaterThan(k);
      }
    });
  }
});

describe('the glitch tick and the planet\'s uniforms', () => {
  it('is loop-locked, and held at 0 when still (reduced motion, no flashes): nothing re-rolls', () => {
    const ticks = ART_TICKS * TURNS.surface;
    expect(artefactTick(0, false)).toBe(artefactTick(LOOP_FRAMES, false));
    expect(artefactTick(123, false)).toBe(artefactTick(123 + 2 * LOOP_FRAMES, false));
    for (let f = 0; f < LOOP_FRAMES; f += 7) {
      const t = artefactTick(f, false);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThan(ticks);
      expect(artefactTick(f, true)).toBe(0);
    }
    for (const rate of [2, 3, 4, 5, 6]) expect(ART_TICKS % rate).toBe(0); // every cell's re-roll rate divides a turn
  });

  it('draws nothing while off, nor on a disc too small to hold a sector; on a big disc, every sector', () => {
    const p = systemModel(miniLayout).planets[0]!;
    const a = new PlanetArtefacts(p);
    poseArtefacts(0, 180, false);
    a.set(false, 120);
    expect(a.uniforms['uArtN']!.value).toBe(0);
    a.set(true, 5);
    expect(a.uniforms['uArtN']!.value).toBe(0); // too small: the shader returns at once
    a.set(true, 120);
    expect(a.uniforms['uArtN']!.value).toBe(planetSectors(p).length);
    const sec = a.uniforms['uArtSec']!.value as { x: number; y: number; z: number; w: number }[];
    expect(sec).toHaveLength(MAX_ART);
    planetSectors(p).forEach((s, i) => expect([sec[i]!.x, sec[i]!.y, sec[i]!.z, sec[i]!.w]).toEqual([...s.dir, s.size]));
    poseArtefacts(LOOP_FRAMES / 3, 360, true);
    expect(ART_SHARED.uArtTick.value).toBe(0);
    expect([ART_SHARED.uArtView.value.x, ART_SHARED.uArtView.value.y]).toEqual([640, 360]);
  });

  it('the shader reuses the colours it covers: no teal, no colour of its own, and the surface draws it under the fog', () => {
    expect(ARTEFACTS_GLSL).not.toMatch(/teal|uArtTeal|#[0-9a-f]{6}/i);
    for (const t of palette.accent.teal) expect(ARTEFACTS_GLSL).not.toContain(t);
    expect(PLANET_FRAG).toContain('vec3 a = artefacts(p, b, c);');
    expect(PLANET_FRAG.indexOf('artefacts(p, b, c)')).toBeLessThan(PLANET_FRAG.indexOf('fog(p, b, c)'));
    expect(ARTEFACTS_GLSL).toContain('if (uArtN == 0) return c;');
  });

  it('draws the mockup\'s ten bug glyphs and its plus, each a distinct 5x5 mask', () => {
    const bugs = /int\[10\]\(([^)]*)\)/.exec(ARTEFACTS_GLSL)![1]!.split(',').map((s) => Number(s.trim()));
    expect(bugs).toHaveLength(10);
    expect(new Set(bugs).size).toBe(10);
    for (const m of bugs) expect(m > 0 && m < 2 ** 25).toBe(true);
    expect(glyphMask(['..#..', '..#..', '#####', '..#..', '..#..'])).toBe(Number(/ART_PLUS = (\d+)/.exec(ARTEFACTS_GLSL)![1]));
  });
});
