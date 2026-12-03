// The file highlight's marks (file-highlight): opening a file lights its own territory as the focus and its
// continent's other files' territories as context, from the same territories the fog draws. Pure
// (web/src/model/highlight.ts); the drawing is test/render/highlight.spec.ts's.
import { describe, expect, it } from 'vitest';
import { surfacePlan } from '../../web/src/model/fog.js';
import { CAP_MARGIN, fileAtCell, highlightCap, highlightMarks, MARK, WHOLE_SPHERE, withHover } from '../../web/src/model/highlight.js';
import { centresOf } from '../../web/src/model/territory.js';
import { systemModel } from '../../web/src/model/system.js';
import { miniLayout } from '../fixtures/contract/mini.js';

const model = systemModel(miniLayout);
const src = model.planets.find((p) => p.path === 'src')!;
const plan = surfacePlan(src.surface);
const dirs = src.surface.settlements.map((s) => s.dirId);
const [A, B, C] = src.surface.settlements.map((s) => s.fileId) as [string, string, string];

describe('highlightMarks: the lit file, its continent, nothing else', () => {
  it('marks exactly the file\'s own territory as the file, and its continent\'s other files\' territories as context', () => {
    // mini's src: a and b grow from src's own continent, c from its second-level folder
    expect(dirs[0]).toBe(dirs[1]);
    expect(dirs[2]).not.toBe(dirs[0]);
    const marks = highlightMarks(plan, dirs, B)!;
    expect(marks).toHaveLength(plan.territory.cells);
    const owner = plan.territory.owner;
    for (let i = 0; i < marks.length; i++) {
      expect(marks[i], `cell ${i}`).toBe(owner[i] === 1 ? MARK.file : owner[i] === 0 ? MARK.context : MARK.none);
    }
    expect(marks.filter((m) => m === MARK.file)).toHaveLength(plan.territory.size[1]!);
    expect(marks[src.surface.settlements[1]!.cell]).toBe(MARK.file); // its settlement's own cell is in it
  });

  it('gives a file alone on its continent no context', () => {
    const marks = highlightMarks(plan, dirs, C)!;
    expect(marks.filter((m) => m === MARK.context)).toHaveLength(0);
    expect(marks.filter((m) => m === MARK.file)).toHaveLength(plan.territory.size[2]!);
  });

  it('lights nothing for a file that isn\'t on this planet, or has no territory on it', () => {
    const web = model.planets.find((p) => p.path === 'web')!;
    expect(highlightMarks(plan, dirs, web.surface.settlements[0]!.fileId)).toBeNull();
    expect(highlightMarks(plan, dirs, 'f_ffffffffffff')).toBeNull();
    // a second file on a taken cell gets no territory (model/territory.ts), so it can't be lit
    const clash = surfacePlan({ cells: 64, settlements: [{ fileId: A, cell: 5 }, { fileId: B, cell: 5 }] });
    expect(highlightMarks(clash, [dirs[0]!, dirs[0]!], B)).toBeNull();
    expect(highlightMarks(clash, [dirs[0]!, dirs[0]!], A)!.every((m) => m === MARK.file)).toBe(true);
  });

  it('is a pure function of the plan and the file: the same selection gives the same marks', () => {
    expect(highlightMarks(plan, dirs, A)).toEqual(highlightMarks(surfacePlan(src.surface), [...dirs], A));
  });
});

describe('fileAtCell: the file the directory view opened at a settlement\'s cell', () => {
  it('finds each settlement by its own cell, and nothing at a cell no file was placed on', () => {
    for (const s of src.surface.settlements) expect(fileAtCell(src, s.cell)).toBe(s.fileId);
    const taken = new Set(src.surface.settlements.map((s) => s.cell));
    const free = Array.from({ length: src.surface.cells }, (_, i) => i).find((i) => !taken.has(i))!;
    expect(fileAtCell(src, free)).toBeNull();
  });
});

describe('highlightCap: where the shaders may skip their search (perf)', () => {
  const big = surfacePlan({ cells: 256, settlements: Array.from({ length: 48 }, (_, k) => ({ fileId: `f_${String(k).padStart(12, '0')}`, cell: (k * 37 + Math.floor(k / 5) * 3) % 256 })) });
  const bigDirs = big.fileIds.map((_, k) => `d_${k % 6}`);
  /** The nearest grid cell to a point, by brute force (what the shader's windowed search finds). */
  const nearest = (n: number, p: readonly number[]) => {
    const c = centresOf(n);
    let best = -2, cell = 0;
    for (let i = 0; i < n; i++) { const d = p[0]! * c[3 * i]! + p[1]! * c[3 * i + 1]! + p[2]! * c[3 * i + 2]!; if (d > best) { best = d; cell = i; } }
    return cell;
  };
  const inside = (cap: readonly number[], p: readonly number[]) => p[0]! * cap[0]! + p[1]! * cap[1]! + p[2]! * cap[2]! >= cap[3]!;
  /** 4000 points spread over the sphere, off the cell centres (a shifted Fibonacci lattice). */
  const probes = Array.from({ length: 4000 }, (_, k) => { const y = 1 - (2 * (k + 0.37)) / 4000, r = Math.sqrt(1 - y * y), t = k * 2.399963 + 0.5; return [Math.cos(t) * r, y, Math.sin(t) * r]; });

  for (const [name, p, d, file, hover] of [
    ['a small file of 48, with its continent', big, bigDirs, big.fileIds[7]!, null],
    ['a hover alone', big, bigDirs, null, big.fileIds[30]!],
    ['a lit file and a hover across the planet', big, bigDirs, big.fileIds[3]!, big.fileIds[41]!],
    ['mini\'s src (a third of a 64-cell planet)', plan, dirs, B, null],
  ] as const) {
    it(`${name}: every marked cell's centre, and every point whose nearest cell is marked, is inside the cap`, () => {
      const n = p.territory.cells;
      const marks = withHover(p, file === null ? null : highlightMarks(p, d, file), hover)!;
      const cap = highlightCap(n, marks);
      const c = centresOf(n);
      for (let i = 0; i < n; i++) if (marks[i]) expect(inside(cap, [c[3 * i]!, c[3 * i + 1]!, c[3 * i + 2]!]), `cell ${i}`).toBe(true);
      const lit = probes.filter((q) => marks[nearest(n, q)]! > 0);
      expect(lit.length).toBeGreaterThan(0);
      expect(lit.filter((q) => !inside(cap, q))).toEqual([]);
    });
  }

  it('a small area\'s cap leaves the far side out (the search is skipped there), and nothing marked or marks all over skip nothing', () => {
    const marks = withHover(big, null, big.fileIds[30]!)!;
    const cap = highlightCap(256, marks);
    expect(cap[3]).toBeGreaterThan(-1); // a real cap, not the whole sphere
    expect(inside(cap, [-cap[0], -cap[1], -cap[2]])).toBe(false); // its antipode
    const c = centresOf(256);
    expect(Array.from({ length: 256 }, (_, i) => i).filter((i) => !inside(cap, [c[3 * i]!, c[3 * i + 1]!, c[3 * i + 2]!])).length).toBeGreaterThan(128);
    expect(highlightCap(256, null)).toEqual(WHOLE_SPHERE);
    expect(highlightCap(256, new Uint8Array(256).fill(MARK.context))).toEqual(WHOLE_SPHERE);
    expect(CAP_MARGIN).toBeGreaterThanOrEqual(1);
  });
});
