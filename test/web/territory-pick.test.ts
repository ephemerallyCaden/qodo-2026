// Which territory a point of the view shows (fu-territory): the ray onto the focused planet's sphere, the surface's
// turn undone, the nearest cell and its owner (web/src/model/territory-pick.ts), checked against the camera's own
// projection and surfaceDirection at several frames of the surface's turn. Also the hover preview's marks and colour.
import { describe, expect, it } from 'vitest';
import { palette } from '../../src/core/palette.js';
import { fibonacciCell } from '../../src/core/contract/layout.js';
import { basis, focusPose, project, startPose } from '../../web/src/camera/pose.js';
import { surfacePlan } from '../../web/src/model/fog.js';
import { highlightMarks, MARK, withHover } from '../../web/src/model/highlight.js';
import { TURNS, turnAngle } from '../../web/src/model/motion.js';
import { planetCentre, surfaceDirection, systemModel } from '../../web/src/model/system.js';
import { cellUnder, territoryAt } from '../../web/src/model/territory-pick.js';
import { add, scale, sub } from '../../web/src/model/vec.js';
import { PlanetHighlight } from '../../web/src/render/highlight.js';
import { miniLayout } from '../fixtures/contract/mini.js';

const model = systemModel(miniLayout);
const src = model.planets.find((p) => p.path === 'src')!;
const plan = surfacePlan(src.surface);
const FRAMES = [0, 97, 360, 1000];

describe('cellUnder / territoryAt: the cell and file a view point shows on a planet', () => {
  it('the frame\'s centre shows the cell the camera was turned to, at every point of the surface\'s turn', () => {
    for (const frame of FRAMES) {
      for (const s of src.surface.settlements) {
        const pose = focusPose(startPose(model), planetCentre(src, frame), src.radius, surfaceDirection(src, s.cell, frame));
        expect(cellUnder(src, pose, { x: 0, y: 0 }, frame), `frame ${frame}, cell ${s.cell}`).toBe(s.cell);
        expect(territoryAt(src, pose, { x: 0, y: 0 }, frame)).toBe(s.fileId); // a settlement's own cell is its territory
      }
    }
  });

  it('agrees with the camera\'s projection for every cell centre on the side facing the camera', () => {
    const frame = 97, pose = focusPose(startPose(model), planetCentre(src, frame), src.radius, surfaceDirection(src, 0, frame));
    const c = planetCentre(src, frame), t = turnAngle(frame, TURNS.surface);
    let checked = 0;
    for (let i = 0; i < src.surface.cells; i++) {
      const [x, y, z] = fibonacciCell(i, src.surface.cells);
      const w = add(c, scale([x * Math.cos(t) - z * Math.sin(t), y, x * Math.sin(t) + z * Math.cos(t)], src.radius)); // turned as the surface is
      const at = project(pose, w);
      const toEye = surfaceDirection(src, 0, frame); // the camera looks down on cell 0
      const n = scale(sub(w, c), 1 / src.radius);
      if (!at || n[0] * toEye[0] + n[1] * toEye[1] + n[2] * toEye[2] < 0.3) continue; // the near side only, clear of the limb
      expect(cellUnder(src, pose, { x: at.x, y: at.y }, frame), `cell ${i}`).toBe(i);
      checked++;
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('every territory owner is the plan\'s: a point names the file that owns its cell', () => {
    const frame = 0, pose = focusPose(startPose(model), planetCentre(src, frame), src.radius, surfaceDirection(src, 13, frame));
    for (const [x, y] of [[0, 0], [0.05, 0.02], [-0.04, -0.06]] as const) {
      const cell = cellUnder(src, pose, { x, y }, frame)!;
      expect(territoryAt(src, pose, { x, y }, frame)).toBe(plan.fileIds[plan.territory.owner[cell]!]);
    }
  });

  it('a ray that misses the planet, or a planet behind the camera, shows nothing', () => {
    const frame = 0, pose = focusPose(startPose(model), planetCentre(src, frame), src.radius);
    expect(cellUnder(src, pose, { x: 0.99, y: 0.99 }, frame)).toBeNull();
    expect(territoryAt(src, pose, { x: -0.99, y: 0.99 }, frame)).toBeNull();
    // turned round, 3 radii out from the planet: it is straight behind the camera
    const back = basis(pose.yaw, pose.pitch).back;
    const away = { ...pose, yaw: pose.yaw + Math.PI, pitch: -pose.pitch, target: add(planetCentre(src, frame), scale(back, 3 * src.radius + pose.dist)) };
    expect(cellUnder(src, away, { x: 0, y: 0 }, frame)).toBeNull();
  });
});

describe('the hover preview (fu-territory)', () => {
  const dirs = src.surface.settlements.map((s) => s.dirId);
  const [A, B, C] = src.surface.settlements.map((s) => s.fileId) as [string, string, string];
  it('marks the hovered file\'s territory over context and unlit cells, never over the lit file\'s own', () => {
    const lit = highlightMarks(plan, dirs, B)!;
    const both = withHover(plan, lit, A)!; // A is B's continent: its context turns hover
    plan.territory.owner.forEach((o, i) => expect(both[i]).toBe(o === 0 ? MARK.hover : lit[i]));
    expect(withHover(plan, lit, B)).toEqual(lit); // hovering the lit file keeps its light
    const alone = withHover(plan, null, C)!; // nothing lit: only the hover
    plan.territory.owner.forEach((o, i) => expect(alone[i]).toBe(o === 2 ? MARK.hover : MARK.none));
    expect(withHover(plan, null, null)).toBeNull();
    expect(withHover(plan, lit, 'f_ffffffffffff')).toBe(lit);
  });

  it('the planet\'s cell texture carries it, and turns its shaders on, only while something is hovered or lit', () => {
    const hi = new PlanetHighlight(plan, dirs);
    const marks = () => Array.from({ length: plan.territory.cells }, (_, i) => (hi.uniforms['uHiCells']!.value as { image: { data: Float32Array } }).image.data[4 * i + 3]);
    expect(hi.uniforms['uHiOn']!.value).toBe(0);
    hi.set(null, C);
    expect(hi.uniforms['uHiOn']!.value).toBe(1);
    expect(marks()).toEqual(Array.from(withHover(plan, null, C)!));
    hi.set(null, null);
    expect(hi.uniforms['uHiOn']!.value).toBe(0);
    expect(marks().every((m) => m === 0)).toBe(true);
    hi.dispose();
  });

  it('is drawn in the starfield\'s brightest step, a band above the lit file\'s lavender (palette only)', () => {
    const hi = new PlanetHighlight(plan, dirs);
    expect(`#${(hi.uniforms['uHiHover']!.value as { getHexString(): string }).getHexString()}`).toBe(palette.world.stars[2]);
    expect(`#${(hi.uniforms['uHiStar']!.value as { getHexString(): string }).getHexString()}`).toBe(palette.world.stars[1]);
    hi.dispose();
  });
});
