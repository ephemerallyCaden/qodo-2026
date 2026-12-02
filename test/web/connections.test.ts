// The connections panel's model (#212, U14): in / out / changes together for one file from the import and
// co-change views, grouped by planet and sorted by strength (the pair's co-change strength), the arrow
// weights, the external count, unknown imports said as unknown (Rule 1), the screen-reader labels and
// where a followed row lands on the map.
import { describe, expect, it } from 'vitest';
import { columnLabels, COLUMN_ROWS, connectionsOf, groups, placeOf } from '../../web/src/connections/model.js';
import { miniLayout } from '../fixtures/contract/mini.js';
import { COCHANGE, FOG, homeName, HOMES, IMPORTERS, IMPORTS, README, TERRITORY, TEST, VIEW } from '../fixtures/connections.js';

const paths = (rows: readonly { path: string }[]) => rows.map((r) => r.path);

describe('connectionsOf', () => {
  const c = connectionsOf({ fileId: FOG.fileId, path: FOG.path, home: null }, IMPORTS, COCHANGE, homeName);

  it('puts importers in, imports out, and co-change partners with no import in the dashed group', () => {
    expect(paths(c.in.rows)).toEqual([VIEW.path, ...IMPORTERS.map((f) => f.path)]);
    expect(paths(c.out.rows)).toEqual([TERRITORY.path, README.path]);
    expect(paths(c.together.rows)).toEqual([TEST.path]); // web/model/view.ts and territory.ts change with it too, but are imports
    expect(c.external).toBe(3);
    expect(c.outUnknown).toBeNull();
    expect(c.file.home).toBe(HOMES.SRC); // from the views when the caller didn't know it
  });

  it('groups rows by planet, the strongest group first, and sorts by strength, then statements, then path', () => {
    // web's group holds the strong pair (880), so it leads in; in out, src (territory, 200) leads the star (0).
    expect(groups(c.in.rows).map((g) => [g.home, g.rows.length])).toEqual([[HOMES.WEB, 11]]);
    expect(groups(c.out.rows).map((g) => g.home)).toEqual([HOMES.SRC, 'star']);
    const tied = connectionsOf({ fileId: FOG.fileId, path: FOG.path, home: HOMES.SRC }, IMPORTS, null, homeName);
    expect(paths(tied.in.rows)[0]).toBe(VIEW.path); // no co-change: 2 statements beat 1, then paths
    expect(groups(tied.out.rows).map((g) => g.home)).toEqual([HOMES.SRC, 'star']); // ties go by the body's name
  });

  it('weighs an import\'s arrow 1 + its co-change step, and a co-change row by its step', () => {
    const w = (rows: readonly { path: string; weight: number }[], p: string) => rows.find((r) => r.path === p)!.weight;
    expect(w(c.in.rows, VIEW.path)).toBe(3); // strong
    expect(w(c.in.rows, IMPORTERS[0]!.path)).toBe(1); // import only
    expect(w(c.out.rows, TERRITORY.path)).toBe(2); // weak
    expect(w(c.together.rows, TEST.path)).toBe(2); // mid
  });

  it('says why a file\'s own imports are unknown, never "imports nothing"', () => {
    const md = connectionsOf({ fileId: README.fileId, path: README.path, home: 'star' }, IMPORTS, COCHANGE, homeName);
    expect(md.outUnknown).toBe('language');
    expect(paths(md.in.rows)).toEqual([FOG.path]);
    const unread = connectionsOf({ fileId: FOG.fileId, path: FOG.path, home: null }, { ...IMPORTS, unread: [{ fileId: FOG.fileId, why: 'size' }] }, null, homeName);
    expect(unread.outUnknown).toBe('size');
    expect(columnLabels(unread, { in: 8, out: 8, together: 8 }).out).toBe('its imports weren\'t read: over the size limit');
    // no co-change view: what changes with it is unknown, never "no other file"
    expect(columnLabels(unread, { in: 8, out: 8, together: 8 }).together).toBe('what changes with it is unknown');
  });

  it('shows no rows from a view that is missing, never invented ones', () => {
    const none = connectionsOf({ fileId: FOG.fileId, path: FOG.path, home: null }, null, null, homeName);
    expect([none.in.rows, none.out.rows, none.together.rows, none.external]).toEqual([[], [], [], 0]);
  });

  it('labels each column for screen readers, naming the files shown and counting the rest', () => {
    const l = columnLabels(c, { in: COLUMN_ROWS, out: COLUMN_ROWS, together: COLUMN_ROWS });
    expect(l.in).toBe(`imported by 11 files: ${paths(c.in.rows).slice(0, 8).join(', ')}, and 3 more`);
    expect(l.out).toBe(`imports 2 files: ${TERRITORY.path}, ${README.path}; and 3 external imports`);
    expect(l.together).toBe(`changes together with 1 file it has no import with: ${TEST.path}`);
  });
});

describe('placeOf', () => {
  it('finds a settlement, a moon, a moonlet, or the planet or star of a file the map doesn\'t draw', () => {
    expect(placeOf(miniLayout, FOG)).toEqual({ kind: 'settlement', planet: HOMES.SRC, cell: 0 });
    expect(placeOf(miniLayout, TEST)).toEqual({ kind: 'moon', planet: HOMES.SRC });
    expect(placeOf(miniLayout, README)).toEqual({ kind: 'moonlet' });
    expect(placeOf(miniLayout, IMPORTERS[0]!)).toEqual({ kind: 'unplaced', planet: HOMES.WEB });
    expect(placeOf(miniLayout, { fileId: 'f_0000000000ff', path: 'x/y.ts', home: null })).toEqual({ kind: 'star' });
  });
});
