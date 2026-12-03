// Fog of war's state (#74, R5): territories, the fogged bit, events, the pulse, the cell rows the
// shader reads and the view's fog tickets. Pure (web/src/model/{territory,fog}.ts); the drawing is
// test/render's.
import { describe, expect, it } from 'vitest';
import type { FileFog, FogView } from '../../src/core/contract/fog.js';
import { fibonacciCell } from '../../src/core/contract/layout.js';
import {
  cellRows, FOG_EVENT_FRAMES, FOG_TEX_ROWS, FogLedger, eventLife, fileFogAt, fogChanges, levelBy, mergeEvents,
  planetPulse, planetTally, surfacePlan, systemTally, type FogEvent,
} from '../../web/src/model/fog.js';
import { centresOf, coverRadius, neighbours, searchWindow, territories } from '../../web/src/model/territory.js';
import { miniFog, miniLayout } from '../fixtures/contract/mini.js';

const HEAD = miniLayout.source.head;
/** The mini fog with some files' states replaced. */
const withStates = (states: Record<string, FileFog['state']>, base: FogView = miniFog): FogView =>
  ({ ...base, files: base.files.map((f) => (f.fileId in states ? { ...f, state: states[f.fileId]!, reasons: states[f.fileId] === 'fogged' ? ['agent' as const] : [] } : f)) });

/** n distinct cells, spread over the grid the way #18's continents cluster them (deterministic). */
const someCells = (n: number, count: number) => Array.from({ length: count }, (_, k) => (k * 37 + Math.floor(k / 5) * 3) % n).filter((c, i, a) => a.indexOf(c) === i);

describe('territories (F1, F2: a parcel per file, sharing every cell)', () => {
  for (const [n, count] of [[256, 48], [256, 1], [256, 64], [64, 3], [64, 1], [2, 2], [2, 1], [1, 1], [7, 3]] as const) {
    it(`shares all ${n} cells among ${count} file(s): each keeps its own cell, gets its share, and anchors inside its parcel`, () => {
      const cells = someCells(n, count);
      const t = territories(cells, n);
      expect([...t.owner].every((o) => o >= 0 && o < cells.length)).toBe(true);
      cells.forEach((c, k) => expect(t.owner[c]).toBe(k));
      expect([...t.size].reduce((a, b) => a + b, 0)).toBe(n);
      for (let k = 0; k < cells.length; k++) {
        expect(t.owner[t.anchor[k]!]).toBe(k);
        expect(t.size[k]).toBe([...t.owner].filter((o) => o === k).length);
      }
      // a front from the anchor that has travelled `reach` has crossed every cell of the parcel
      const c = (i: number) => fibonacciCell(i, n);
      for (let i = 0; i < n; i++) {
        const k = t.owner[i]!, a = c(t.anchor[k]!), p = c(i);
        expect(Math.acos(Math.min(1, a[0] * p[0] + a[1] * p[1] + a[2] * p[2]))).toBeLessThanOrEqual(t.reach[k]!);
      }
    });
  }

  it('gives near-equal shares when nothing is boxed in (48 files on 256 cells: 5 or 6, at most a few cells off)', () => {
    const t = territories(someCells(256, 48), 256);
    const sizes = [...t.size];
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(1);
    expect(sizes.filter((s) => s >= 4 && s <= 8).length).toBeGreaterThan(40);
  });

  it('is deterministic, and depends only on the cells (not on file names)', () => {
    const cells = someCells(256, 30);
    expect(territories(cells, 256)).toEqual(territories([...cells], 256));
  });

  it('a whole-planet parcel is anchored on its file\'s own cell (the centroid is the sphere\'s centre)', () => {
    expect(territories([17], 64).anchor[0]).toBe(17);
  });

  it('gives a file off the grid, or on a taken cell, no cells: it is drawn nowhere and counted in the fog view instead', () => {
    const t = territories([3, 3, 99], 64);
    expect(t.size[0]).toBe(64);
    expect([t.size[1], t.size[2]]).toEqual([0, 0]);
    expect(t.anchor[1]).toBe(-1);
  });

  it('searches a window that holds the two nearest cells of any point (the shader\'s fogNearest)', () => {
    for (const n of [2, 3, 7, 64, 256]) {
      const w = searchWindow(n), cs = Array.from({ length: n }, (_, i) => fibonacciCell(i, n));
      for (let k = 0; k < 2000; k++) {
        const y = 1 - (2 * (k + 0.5)) / 2000, r = Math.sqrt(1 - y * y), a = k * 2.399963229728653;
        const p = [Math.cos(a) * r, y, Math.sin(a) * r];
        const order = cs.map((c, i) => [c[0] * p[0]! + c[1] * p[1]! + c[2] * p[2]!, i] as const).sort((x, z) => z[0] - x[0] || x[1] - z[1]);
        const i0 = n <= 1 ? 0 : Math.floor((1 - p[1]!) * 0.5 * (n - 1) + 0.5);
        for (const [, i] of order.slice(0, Math.min(2, n))) expect(Math.abs(i - i0), `n=${n} point ${k}`).toBeLessThanOrEqual(w);
      }
    }
    expect(coverRadius(256)).toBeCloseTo(0.168, 3);
  });
});

describe('neighbours (the 6 nearest cells, made symmetric)', () => {
  // The windowed search (#228, for the fog sky's 1500 and 3061 sites) against sorting every cell, as before.
  const sorted = (n: number) => {
    const c = centresOf(n), dot = (a: number, b: number) => c[3 * a]! * c[3 * b]! + c[3 * a + 1]! * c[3 * b + 1]! + c[3 * a + 2]! * c[3 * b + 2]!;
    const sets = Array.from({ length: n }, () => new Set<number>());
    for (let i = 0; i < n; i++) {
      const near = Array.from({ length: n }, (_, j) => j).filter((j) => j !== i).sort((a, b) => dot(i, b) - dot(i, a) || a - b).slice(0, 6);
      for (const j of near) { sets[i]!.add(j); sets[j]!.add(i); }
    }
    return sets.map((x) => [...x].sort((a, b) => a - b));
  };
  it.each([1, 2, 3, 7, 16, 64, 256, 1500])('finds the same neighbours as sorting every cell, on %i cells', (n) => {
    expect(neighbours(n)).toEqual(sorted(n));
  });
});

describe('fog levels (#201: 0 clear, 1 haze, 2 fogged; without evidence a file is fogged, Rule 1)', () => {
  const plan = surfacePlan({ cells: 64, settlements: miniLayout.planets[0]!.surface.settlements });

  it('is 0 for clear, 1 for haze, 2 for fogged, and 2 for a file the view does not list or a state it does not know', () => {
    const f = levelBy(withStates({ f_00000000000a: 'haze', f_00000000000b: 'clear', f_00000000000c: 'fogged' }));
    expect([f('f_00000000000a'), f('f_00000000000b'), f('f_00000000000c'), f('f_ffffffffffff')]).toEqual([1, 0, 2, 2]);
    const odd = { ...miniFog, files: miniFog.files.map((x) => (x.fileId === 'f_00000000000a' ? { ...x, state: 'charted' as never } : x)) };
    expect(levelBy(odd)('f_00000000000a')).toBe(2);
  });

  it('is fogged for every file with no usable fog view', () => {
    expect(levelBy(null)('f_00000000000a')).toBe(2);
  });

  it('gives the shader three distinct cell rows for the three levels', () => {
    const rows = (fog: FogView) => { const f = levelBy(fog); return Buffer.from(cellRows(plan, plan.fileIds.map((id) => fileFogAt(f(id), undefined, 0))).buffer); };
    const all = (state: FileFog['state']) => withStates(Object.fromEntries(plan.fileIds.map((id) => [id, state])));
    const [clear, haze, fogged] = [rows(all('clear')), rows(all('haze')), rows(all('fogged'))];
    expect(haze).not.toEqual(clear);
    expect(haze).not.toEqual(fogged);
    expect(fogged).not.toEqual(clear);
    expect(rows(miniFog)).toEqual(clear); // mini's src files are all clear
  });
});

describe('a planet whose settlements are all off its grid (Rule 1, Qodo PR #117 r5)', () => {
  const plan = surfacePlan({ cells: 64, settlements: [{ fileId: 'f_00000000000a', cell: 99999 }, { fileId: 'f_00000000000b', cell: -3 }] as never });
  it('owns no cell, so its cells are drawn at its foggiest file\'s level (and under no fog view, every file is fogged)', () => {
    expect([...plan.territory.owner].every((k) => k === -1)).toBe(true);
    const fogged = cellRows(plan, plan.fileIds.map((id) => fileFogAt(levelBy(null)(id), undefined, 0)));
    for (let i = 0; i < 64; i++) expect(fogged[i * 4], `cell ${i}`).toBe(2);
    const hazed = cellRows(plan, [fileFogAt(0, undefined, 0), fileFogAt(1, undefined, 0)]);
    for (let i = 0; i < 64; i++) expect(hazed[i * 4], `cell ${i}`).toBe(1);
    // not vacuous: with every file known clear, the unowned cells are clear
    const clear = cellRows(plan, plan.fileIds.map(() => fileFogAt(0, undefined, 0)));
    for (let i = 0; i < 64; i++) expect(clear[i * 4], `cell ${i}`).toBe(0);
  });
});

describe('cell rows (the fog shader\'s data texture)', () => {
  const planet = miniLayout.planets[0]!;
  const plan = surfacePlan({ cells: planet.surface.grid.cells, settlements: planet.surface.settlements });

  it('lays out cells x 3 RGBA texels: rest level + anchor + reach, event + progress + from level, cell centre + owned', () => {
    // file 0 clear, file 1 fogged, file 2 haze in the middle of a clear front from fogged
    const at = plan.fileIds.map((_, k) => (k === 2 ? { level: 1 as const, from: 2 as const, kind: 1 as const, progress: 0.5 } : fileFogAt(k === 1 ? 2 : 0, undefined, 0)));
    const rows = cellRows(plan, at);
    const n = plan.territory.cells;
    expect(rows.length).toBe(n * FOG_TEX_ROWS * 4);
    for (let i = 0; i < n; i++) {
      const k = plan.territory.owner[i]!;
      expect(rows[i * 4]).toBe([0, 2, 1][k]);
      expect(rows[i * 4 + 1]).toBe(plan.territory.anchor[k]);
      expect(rows[i * 4 + 2]).toBe(Math.fround(plan.territory.reach[k]!));
      expect([rows[(n + i) * 4], rows[(n + i) * 4 + 1], rows[(n + i) * 4 + 2]]).toEqual([k === 2 ? 1 : 0, k === 2 ? 0.5 : 0, [0, 2, 2][k]]);
      const c = fibonacciCell(i, n);
      expect(rows[(2 * n + i) * 4]).toBeCloseTo(c[0], 6);
      expect(rows[(2 * n + i) * 4 + 3]).toBe(1);
    }
  });
});

describe('events (F5 clear, F6 refog)', () => {
  const ids = ['f_00000000000a', 'f_00000000000b', 'f_00000000000c', 'f_00000000000d'];
  const before = withStates({ f_00000000000a: 'fogged', f_00000000000b: 'clear', f_00000000000c: 'haze', f_00000000000d: 'fogged' });
  const after = withStates({ f_00000000000a: 'haze', f_00000000000b: 'fogged', f_00000000000c: 'haze', f_00000000000d: 'fogged' });

  it('clears a file whose fog thinned, refogs one whose fog thickened, from the level it was at, and leaves the rest', () => {
    expect(fogChanges(before, after, ids, 90)).toEqual([
      { fileId: 'f_00000000000a', kind: 'clear', from: 2, start: 90 },
      { fileId: 'f_00000000000b', kind: 'refog', from: 0, start: 90 },
    ]);
  });

  it('#201: a quiz (haze → clear) thins, a change to a cleared file (clear → haze) thickens', () => {
    const quizzed = withStates({ f_00000000000a: 'clear', f_00000000000c: 'clear' }, after);
    expect(fogChanges(after, quizzed, ids, 5)).toEqual([
      { fileId: 'f_00000000000a', kind: 'clear', from: 1, start: 5 },
      { fileId: 'f_00000000000c', kind: 'clear', from: 1, start: 5 },
    ]);
    expect(fogChanges(quizzed, after, ids, 7)).toEqual([
      { fileId: 'f_00000000000a', kind: 'refog', from: 0, start: 7 },
      { fileId: 'f_00000000000c', kind: 'refog', from: 0, start: 7 },
    ]);
  });

  it('snaps between "no usable view" and a view: no review happened, so no front', () => {
    expect(fogChanges(null, after, ids, 0)).toEqual([]);
    expect(fogChanges(after, null, ids, 0)).toEqual([]);
  });

  it('runs a clear for 1 s and a refog for 2.4 s of loop frames, from 0 to 1, then rests', () => {
    expect(FOG_EVENT_FRAMES).toEqual({ clear: 30, refog: 72, pulse: 27 });
    const e: FogEvent = { fileId: 'f_1', kind: 'refog', from: 0, start: 100 };
    expect(fileFogAt(2, e, 100)).toEqual({ level: 2, from: 0, kind: 2, progress: 0 });
    expect(fileFogAt(2, e, 136)).toEqual({ level: 2, from: 0, kind: 2, progress: 0.5 });
    expect(fileFogAt(2, e, 172)).toEqual({ level: 2, from: 2, kind: 0, progress: 0 });
    expect(fileFogAt(1, { ...e, kind: 'clear', from: 2 }, 115)).toEqual({ level: 1, from: 2, kind: 1, progress: 0.5 });
  });

  it('keeps one event per file (the newer wins) and drops events once over, a clear only after its pulse', () => {
    const a: FogEvent = { fileId: 'f_1', kind: 'clear', from: 2, start: 0 }, b: FogEvent = { fileId: 'f_1', kind: 'refog', from: 1, start: 10 };
    expect(mergeEvents([a], [b], 10)).toEqual([b]);
    expect(eventLife(a)).toBe(30 + 27);
    expect(mergeEvents([a], [], 56)).toEqual([a]);
    expect(mergeEvents([a], [], 57)).toEqual([]);
  });
});

describe('the planet-clear pulse (F5\'s landing moment)', () => {
  const plan = surfacePlan({ cells: 64, settlements: miniLayout.planets[0]!.surface.settlements });
  const [f0, f1] = plan.fileIds;
  const events = new Map<string, FogEvent>([[f0!, { fileId: f0!, kind: 'clear', from: 2, start: 0 }], [f1!, { fileId: f1!, kind: 'clear', from: 2, start: 6 }]]);

  it('runs once the last front is done, from the last parcel charted, only when the view counts no fogged file left', () => {
    expect(planetPulse(plan, events, [], 0, 35)).toBeNull(); // f1's front still running
    expect(planetPulse(plan, events, [], 0, 36)).toEqual({ cell: plan.territory.anchor[1], progress: 0 });
    expect(planetPulse(plan, events, [], 0, 36 + 27)).toBeNull();
  });

  it('never fires while the planet still has a fogged file anywhere (an unplaced file, a moon) or its count is unknown (Rule 1)', () => {
    expect(planetPulse(plan, events, [], 1, 40)).toBeNull();
    expect(planetPulse(plan, events, [], null, 40)).toBeNull();
  });

  it('waits for a moon\'s clear too, and starts from the last surface parcel', () => {
    const withMoon = new Map(events).set('f_moon', { fileId: 'f_moon', kind: 'clear', from: 2, start: 20 });
    expect(planetPulse(plan, withMoon, [{ fileId: 'f_moon', testOf: f0! }], 0, 49)).toBeNull();
    expect(planetPulse(plan, withMoon, [{ fileId: 'f_moon', testOf: f0! }], 0, 50)).toEqual({ cell: plan.territory.anchor[1], progress: 0 });
  });

  it('#388: a moon charted last, with no surface front left, starts it from the parcel of the file it tests (Qodo 9ae69435)', () => {
    const moonOnly = new Map<string, FogEvent>([['f_moon', { fileId: 'f_moon', kind: 'clear', from: 2, start: 20 }]]);
    expect(planetPulse(plan, moonOnly, [{ fileId: 'f_moon', testOf: f0! }], 0, 49)).toBeNull(); // its front still running
    expect(planetPulse(plan, moonOnly, [{ fileId: 'f_moon', testOf: f0! }], 0, 50)).toEqual({ cell: plan.territory.anchor[0], progress: 0 });
    // a moon whose file isn't on this surface (an overflow file): the planet's first parcel, never no pulse
    expect(planetPulse(plan, moonOnly, [{ fileId: 'f_moon', testOf: 'f_elsewhere' }], 0, 50)).toEqual({ cell: plan.territory.anchor[0], progress: 0 });
    expect(planetPulse(plan, moonOnly, [{ fileId: 'f_moon', testOf: f1! }], 0, 50)).toEqual({ cell: plan.territory.anchor[1], progress: 0 });
  });

  it('#428 Qodo 79faed59: deciding the pulse is linear in the planet\'s files, with no search per file per frame', () => {
    // A cleared planet asks every frame while any front runs anywhere; searching the file list for each of its
    // files made that quadratic. The plan's list counts its searches.
    class Counted extends Array<string> { searches = 0; override indexOf(x: string, from?: number): number { this.searches++; return super.indexOf(x, from); } }
    const n = 2000;
    const big = surfacePlan({ cells: 4096, settlements: Array.from({ length: n }, (_, i) => ({ fileId: `f_${i.toString(16).padStart(12, '0')}`, cell: i })) });
    const ids = new Counted(...big.fileIds);
    const counted = { ...big, fileIds: ids };
    const moons = [{ fileId: 'f_moon', testOf: big.fileIds[7]! }];
    expect(planetPulse(counted, new Map(), moons, 0, 100), 'no front on this planet: no pulse').toBeNull();
    const last = new Map<string, FogEvent>([[big.fileIds[n - 1]!, { fileId: big.fileIds[n - 1]!, kind: 'clear', from: 2, start: 0 }]]);
    expect(planetPulse(counted, last, moons, 0, 30)).toEqual({ cell: big.territory.anchor[n - 1], progress: 0 });
    const moonOnly = new Map<string, FogEvent>([['f_moon', { fileId: 'f_moon', kind: 'clear', from: 2, start: 0 }]]);
    expect(planetPulse(counted, moonOnly, moons, 0, 30)).toEqual({ cell: big.territory.anchor[7], progress: 0 });
    expect(ids.searches, 'at most one search per moon with a front, never one per surface file').toBeLessThanOrEqual(1);
  });

  it('#201: a quiz clearing a hazed file is not a chart of a fogged one, so it runs no pulse', () => {
    const quizzes = new Map<string, FogEvent>([[f0!, { fileId: f0!, kind: 'clear', from: 1, start: 0 }]]);
    expect(planetPulse(plan, quizzes, [], 0, 30)).toBeNull();
  });
});

describe('fog counts in words (F2, exact)', () => {
  it('reads each planet\'s and the whole repo\'s counts by level from the view, and nothing without one', () => {
    expect(planetTally(miniFog, 'd_00000000000c')).toEqual({ fogged: 1, haze: 0, clear: 24, total: 25, weight: 126, clearWeight: 96 }); // #210: with its weights
    expect(planetTally(miniFog, 'd_00000000000d')).toEqual({ fogged: 0, haze: 1, clear: 2, total: 3, weight: 26, clearWeight: 20 });
    expect(planetTally(miniFog, 'd_ffffffffffff')).toBeNull();
    expect(systemTally(miniFog)).toEqual({ fogged: 2, haze: 2, clear: 33, total: 37, weight: 256, clearWeight: 208 });
    expect(systemTally(null)).toBeNull();
  });
});

describe('the view\'s fog ledger (tickets, the head check, fronts)', () => {
  const ids = miniFog.files.map((f) => f.fileId);
  const charted = withStates({ f_000000000003: 'haze' });

  it('drops an answer older than one already applied (Qodo #75 local r1 #3: a reload\'s fog never lands over a newer chart answer)', () => {
    const l = new FogLedger();
    l.setLayout(HEAD, true);
    const a = l.ticket(), b = l.ticket();
    expect(l.apply(charted, b, ids, 0, true)).toBe(true);
    expect(l.apply(miniFog, a, ids, 0, true)).toBe(false);
    expect(l.fog).toBe(charted);
  });

  it('draws a fog from another scan than the layout as no view (all fogged), and says why', () => {
    const l = new FogLedger();
    l.setLayout(HEAD, true);
    expect(l.apply({ ...miniFog, head: '2'.repeat(40) }, l.ticket(), ids, 0, true)).toBe(true);
    expect([l.fog, l.mismatch]).toEqual([null, true]);
    l.apply(miniFog, l.ticket(), ids, 0, true);
    expect([l.fog, l.mismatch]).toEqual([miniFog, false]);
    // a new layout from another scan drops the fog drawn for the old one
    expect(l.setLayout('3'.repeat(40), true)).toBe(true);
    expect(l.fog).toBeNull();
  });

  it('#387: a fog of another scan, or none, drops the fronts running too: no front draws a level the fog no longer shows (Qodo 88f94b60)', () => {
    for (const unusable of [{ ...charted, head: '2'.repeat(40) }, null]) {
      const l = new FogLedger();
      l.setLayout(HEAD, true);
      l.apply(miniFog, l.ticket(), ids, 0, true);
      l.apply(charted, l.ticket(), ids, 40, true);
      expect(l.events.map((e) => [e.fileId, e.kind])).toEqual([['f_000000000003', 'clear']]); // its front is running
      expect(l.apply(unusable, l.ticket(), ids, 45, true)).toBe(true);
      expect(l.fog, 'drawn as no view: every file fogged (Rule 1)').toBeNull();
      expect(l.events, 'and no front left drawing f_000000000003 part way to haze').toEqual([]);
      // the next usable fog is still measured against the last one drawn (#128): its own change rolls in
      expect(l.apply(miniFog, l.ticket(), ids, 50, true)).toBe(true);
      expect(l.events).toEqual([{ fileId: 'f_000000000003', kind: 'refog', from: 1, start: 50 }]);
    }
  });

  it('forgets the last change when a new layout drops its fog, so a reload never announces it again (Qodo local r1)', () => {
    const l = new FogLedger();
    l.setLayout(HEAD, true);
    l.apply(miniFog, l.ticket(), ids, 0, true);
    l.apply(charted, l.ticket(), ids, 40, true);
    expect(l.change).toEqual({ cleared: 1, refogged: 0 });
    expect(l.setLayout('3'.repeat(40), true)).toBe(true);
    expect(l.change).toEqual({ cleared: 0, refogged: 0 });
  });

  it('measures the fog of a new scan against the fog its layout replaced, so a refog arriving with a scan still rolls in (Qodo PR #117 r3)', () => {
    const l = new FogLedger();
    l.setLayout(HEAD, true);
    l.apply(charted, l.ticket(), ids, 0, true);
    const NEXT = '3'.repeat(40);
    expect(l.setLayout(NEXT, true)).toBe(true); // the old fog is dropped for the new layout
    expect(l.fog).toBeNull();
    expect(l.apply({ ...miniFog, head: NEXT }, l.ticket(), ids, 10, true)).toBe(true); // f_000000000003 is fogged again
    expect(l.events).toEqual([{ fileId: 'f_000000000003', kind: 'refog', from: 1, start: 10 }]);
    expect(l.change).toEqual({ cleared: 0, refogged: 1 });
    // unknown to known still snaps: nothing to measure against
    l.setLayout(HEAD, true);
    l.apply(null, l.ticket(), ids, 20, true);
    l.apply(miniFog, l.ticket(), ids, 30, true);
    expect(l.events.filter((e) => e.start === 30)).toEqual([]);
  });

  it('#120: holds an answer of another scan (hold), never drawing it or dropping the fog drawn, and gives it to that scan\'s layout when newer', () => {
    const NEXT = '3'.repeat(40);
    const l = new FogLedger();
    l.setLayout(HEAD, true);
    l.apply(charted, l.ticket(), ids, 0, true);
    const reload = l.ticket();
    const next = { ...miniFog, head: NEXT };
    expect(l.hold(next, l.ticket())).toBe(true);
    expect([l.fog, l.mismatch]).toEqual([charted, false]);
    expect(l.hold(charted, l.ticket()), 'a fog of the layout drawn is applied, not held').toBe(false);
    expect(l.hold(null, l.ticket()), 'and so is no view').toBe(false);
    l.setLayout(NEXT, true);
    expect(l.answer({ ...next }, reload).fog, 'the held answer is newer than the reload\'s').toBe(next);
    expect(l.answer(null, reload), 'taken once').toEqual({ fog: null, ticket: reload });
  });

  it('#120: the held answer stands in for a load\'s answer that isn\'t of its scan; one held for another scan is dropped with the next layout', () => {
    const NEXT = '3'.repeat(40);
    const l = new FogLedger();
    l.setLayout(HEAD, true);
    const next = { ...miniFog, head: NEXT };
    const ticket = l.ticket();
    l.hold(next, ticket);
    l.setLayout(NEXT, true);
    const later = l.ticket();
    expect(l.answer(null, later)).toEqual({ fog: next, ticket });
    const FIVE = '5'.repeat(40);
    expect(l.hold({ ...miniFog, head: FIVE }, l.ticket())).toBe(true);
    l.setLayout('4'.repeat(40), true); // a layout of yet another scan: the answer held for FIVE is stale now
    l.setLayout(FIVE, true);
    expect(l.answer(null, l.ticket()).fog).toBeNull();
  });

  it('#120: a newer ticket applied over the layout replaced never bars the new layout\'s own answer', () => {
    const NEXT = '3'.repeat(40);
    const l = new FogLedger();
    l.setLayout(HEAD, true);
    const reload = l.ticket();
    l.apply(charted, l.ticket(), ids, 0, true); // an answer of the outgoing scan, landing while the reload compiles
    l.setLayout(NEXT, true);
    expect(l.apply({ ...miniFog, head: NEXT }, reload, ids, 0, true)).toBe(true);
    expect(l.fog?.head).toBe(NEXT);
    // within one scan the order still holds
    expect(l.apply({ ...charted, head: NEXT }, reload, ids, 0, true)).toBe(false);
  });

  it('#128: no usable view in between keeps the last usable fog to measure against, so the refog still rolls in', () => {
    const NEXT = '3'.repeat(40);
    const l = new FogLedger();
    l.setLayout(HEAD, true);
    l.apply(charted, l.ticket(), ids, 0, true);
    l.setLayout(NEXT, true);
    l.apply(null, l.ticket(), ids, 5, true); // the reload's fog fetch failed
    expect(l.change).toEqual({ cleared: 0, refogged: 0 });
    expect(l.apply({ ...miniFog, head: NEXT }, l.ticket(), ids, 10, true)).toBe(true);
    expect(l.events).toEqual([{ fileId: 'f_000000000003', kind: 'refog', from: 1, start: 10 }]);
    expect(l.change).toEqual({ cleared: 0, refogged: 1 });
    // the same layout losing its fog, then getting it back changed
    l.apply(null, l.ticket(), ids, 20, true);
    l.apply({ ...charted, head: NEXT }, l.ticket(), ids, 30, true);
    expect(l.change).toEqual({ cleared: 1, refogged: 0 });
    // a first fog ever still snaps: nothing to measure against
    const first = new FogLedger();
    first.setLayout(HEAD, true);
    first.apply(null, first.ticket(), ids, 0, true);
    first.apply(miniFog, first.ticket(), ids, 10, true);
    expect([first.events, first.change]).toEqual([[], { cleared: 0, refogged: 0 }]);
  });

  it('starts fronts at the frame seen, only when animating, and counts the change either way', () => {
    const l = new FogLedger();
    l.setLayout(HEAD, true);
    l.apply(miniFog, l.ticket(), ids, 0, true);
    expect(l.apply(charted, l.ticket(), ids, 40, true)).toBe(true);
    expect(l.events).toEqual([{ fileId: 'f_000000000003', kind: 'clear', from: 2, start: 40 }]);
    expect(l.change).toEqual({ cleared: 1, refogged: 0 });
    expect(l.prune(40 + 56)).toBe(false);
    expect(l.prune(40 + 57)).toBe(true);
    l.apply(miniFog, l.ticket(), ids, 200, false);
    expect([l.events, l.change]).toEqual([[], { cleared: 0, refogged: 1 }]);
  });

  it('#201 under reduced motion (animate false) every level change snaps: no front, still counted', () => {
    const l = new FogLedger();
    l.setLayout(HEAD, true);
    l.apply(miniFog, l.ticket(), ids, 0, false);
    const quizzed = withStates({ f_000000000010: 'clear', f_00000000000a: 'haze' });
    l.apply(quizzed, l.ticket(), ids, 10, false);
    expect([l.events, l.change]).toEqual([[], { cleared: 1, refogged: 1 }]);
  });

  it('ends every front at once for reduced motion', () => {
    const l = new FogLedger();
    l.setLayout(HEAD, true);
    l.apply(miniFog, l.ticket(), ids, 0, true);
    l.apply(charted, l.ticket(), ids, 5, true);
    expect(l.settle()).toBe(true);
    expect(l.events).toEqual([]);
    expect(l.settle()).toBe(false);
  });
});

describe('fog colours (Rule 5: palette roles only; #224: no dark veil)', () => {
  it('draws moons and moonlets in the cloud, the mist and the teal, and nothing darker for mist than the cloud\'s cream', async () => {
    const { palette } = await import('../../src/core/palette.js');
    const { toonMaterial } = await import('../../web/src/render/materials.js');
    const hex = (c: { getHexString(): string }) => `#${c.getHexString()}`;
    const u = toonMaterial(palette.world.moonBody).uniforms;
    expect((u['uMoonCloud']!.value as { getHexString(): string }[]).map(hex)).toEqual([...palette.world.cloud]);
    expect((u['uMoonMist']!.value as { getHexString(): string }[]).map(hex)).toEqual([...palette.fog.mist]);
    expect((u['uMoonTeal']!.value as { getHexString(): string }[]).map(hex)).toEqual([...palette.accent.teal]);
    expect(u['uRampFog']).toBeUndefined(); // the D2d veil is gone
  });
});
