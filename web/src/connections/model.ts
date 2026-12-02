// The connections panel's model (#212, understanding mode U14): for one file, what flows in (the files
// that import it), what it reaches out to (the files it imports, plus one collapsed external count) and
// what changes with it without an import (its co-change partners, the dashed group). Rows are grouped by
// the body they're drawn on and sorted by strength: an import row's strength is the pair's co-change
// strength (0 when the two never change together), so coupling both ways ranks first. Pure: no DOM, no
// clock, codepoint order (Rule 3).
import { strengthStep, type CoChangeView } from '../../../src/core/contract/cochange.js';
import { importLanguage, type ImportView, type UnreadWhy } from '../../../src/core/contract/imports.js';
import type { DirId, FileId } from '../../../src/core/snapshot/types.js';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import type { Place } from '../tree/model.js';

/** At most this many rows per column, then "+N more" (AC4: readable at 1280×720); each "more" shows this many again. */
export const COLUMN_ROWS = 8;

export type Home = DirId | 'star';

/** A file the panel names. */
export interface ConnFile { fileId: FileId; path: string; home: Home | null }

export interface ConnRow extends ConnFile {
  home: Home;
  /** The base name, shown; the path is in the label. */
  name: string;
  /** The pair's co-change strength (Jaccard ×1000), 0 when they don't change together. */
  strengthMilli: number;
  /** The arrow's weight, 1 to 3: an import row is 1 + its co-change step (none, weak or mid, strong); a co-change row its step + 1. */
  weight: 1 | 2 | 3;
  /** Import statements behind the row (0 in the changes-together group). */
  statements: number;
}

/** A column's rows in display order (grouped by home, strongest group first, strongest row first in it). */
export interface Column { rows: ConnRow[] }

export interface Connections {
  file: ConnFile;
  /** The files that import it. */
  in: Column;
  /** The files it imports. */
  out: Column;
  /** Its unresolved imports (packages, the standard library, anything ambiguous): one collapsed row. */
  external: number;
  /** Why its own imports are unknown, or null: its language has no pattern set, or why the scan didn't read it. */
  outUnknown: 'language' | UnreadWhy | null;
  /** Its co-change partners that are neither imported nor importing (dashed). */
  together: Column;
  /** Whether each view is there to read (loaded, of this scan, not needing a rescan): one that isn't is unknown, never "none" (Rule 1). */
  known: { imports: boolean; cochange: boolean };
}

const byCodepoint = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1);
const pairKey = (a: string, b: string) => (a < b ? `${a}\0${b}` : `${b}\0${a}`);

/**
 * Orders rows: grouped by home, the group with the strongest row first (then the home's name), and in a
 * group by strength, then statements, then path.
 */
function ordered(rows: ConnRow[], homeName: (home: Home) => string): Column {
  const best = new Map<Home, number>();
  for (const r of rows) best.set(r.home, Math.max(best.get(r.home) ?? 0, r.strengthMilli));
  const groupOrder = [...best.keys()].sort((a, b) => best.get(b)! - best.get(a)! || byCodepoint(homeName(a), homeName(b)) || byCodepoint(a, b));
  const rank = new Map(groupOrder.map((h, i) => [h, i]));
  return { rows: [...rows].sort((a, b) => rank.get(a.home)! - rank.get(b.home)! || b.strengthMilli - a.strengthMilli
    || b.statements - a.statements || byCodepoint(a.path, b.path)) };
}

/**
 * The connections of `file` from the import view and the co-change view of the same scan (either may be
 * null: not loaded, failed, or of another scan, and then its rows are absent, never invented).
 */
export function connectionsOf(file: ConnFile, imports: ImportView | null, cochange: CoChangeView | null, homeName: (home: Home) => string): Connections {
  const files = new Map<string, ConnFile>();
  for (const f of cochange?.files ?? []) files.set(f.fileId, f);
  for (const f of imports?.files ?? []) files.set(f.fileId, f);
  const strength = new Map<string, number>();
  for (const l of cochange?.links ?? []) strength.set(pairKey(l.a, l.b), l.strengthMilli);
  const row = (id: FileId, statements: number, together: boolean): ConnRow | null => {
    const f = files.get(id);
    if (!f) return null;
    const s = strength.get(pairKey(file.fileId, id)) ?? 0;
    const step = s > 0 ? strengthStep(s) : -1;
    const weight = (together ? step + 1 : step < 0 ? 1 : step === 2 ? 3 : 2) as 1 | 2 | 3;
    return { fileId: id, path: f.path, home: f.home ?? 'star', name: baseName(f.path), strengthMilli: s, weight, statements };
  };
  const ins: ConnRow[] = [], outs: ConnRow[] = [];
  const linked = new Set<string>();
  for (const l of imports?.links ?? []) {
    if (l.to === file.fileId) { const r = row(l.from, l.statements, false); if (r) { ins.push(r); linked.add(l.from); } }
    if (l.from === file.fileId) { const r = row(l.to, l.statements, false); if (r) { outs.push(r); linked.add(l.to); } }
  }
  const together: ConnRow[] = [];
  for (const l of cochange?.links ?? []) {
    const other = l.a === file.fileId ? l.b : l.b === file.fileId ? l.a : null;
    if (other === null || linked.has(other)) continue;
    const r = row(other, 0, true);
    if (r) together.push(r);
  }
  const known = { imports: imports !== null && !imports.needsRescan, cochange: cochange !== null && !cochange.needsRescan };
  const outUnknown = importLanguage(file.path) === null ? 'language' : known.imports ? imports!.unread.find((u) => u.fileId === file.fileId)?.why ?? null : null;
  return {
    file: { ...file, home: file.home ?? files.get(file.fileId)?.home ?? null },
    in: ordered(ins, homeName), out: ordered(outs, homeName), together: ordered(together, homeName),
    external: imports?.external.find((x) => x.fileId === file.fileId)?.count ?? 0,
    outUnknown,
    known,
  };
}

/** Consecutive rows of one home, for the group headings. */
export function groups(rows: readonly ConnRow[]): { home: Home; rows: ConnRow[] }[] {
  const out: { home: Home; rows: ConnRow[] }[] = [];
  for (const r of rows) {
    const last = out[out.length - 1];
    if (last && last.home === r.home) last.rows.push(r);
    else out.push({ home: r.home, rows: [r] });
  }
  return out;
}

const files = (n: number) => `${n} ${n === 1 ? 'file' : 'files'}`;
const names = (rows: readonly ConnRow[], shown: number) => {
  const list = rows.slice(0, shown).map((r) => r.path).join(', ');
  return rows.length > shown ? `${list}, and ${rows.length - shown} more` : list;
};

/** The screen-reader label of each column, e.g. "imported by 3 files: a.ts, b.ts, c.ts". */
/** Why the scan didn't read a file's own imports, in words. */
export const UNREAD_TEXT: Readonly<Record<UnreadWhy, string>> = { size: 'over the size limit', budget: 'past the scan\'s read budget', failed: 'the read failed' };

export function columnLabels(c: Connections, shown: { in: number; out: number; together: number }): { in: string; out: string; together: string } {
  const inText = !c.known.imports ? 'what imports it is unknown'
    : c.in.rows.length === 0 ? 'imported by no file here' : `imported by ${files(c.in.rows.length)}: ${names(c.in.rows, shown.in)}`;
  const ext = c.external > 0 ? `${c.external} external ${c.external === 1 ? 'import' : 'imports'}` : '';
  const outText = c.outUnknown === 'language' ? 'its imports aren\'t read: no pattern set for its language'
    : c.outUnknown !== null ? `its imports weren't read: ${UNREAD_TEXT[c.outUnknown]}`
      : !c.known.imports ? 'what it imports is unknown'
        : c.out.rows.length === 0 ? `imports no file here${ext ? `; ${ext}` : ''}`
          : `imports ${files(c.out.rows.length)}: ${names(c.out.rows, shown.out)}${ext ? `; and ${ext}` : ''}`;
  const togetherText = !c.known.cochange ? 'what changes with it is unknown'
    : c.together.rows.length === 0 ? 'changes together with no other file'
      : `changes together with ${files(c.together.rows.length)} it has no import with: ${names(c.together.rows, shown.together)}`;
  return { in: inText, out: outText, together: togetherText };
}

/** Where a file is on the map, from the layout of the same scan: what the panel focuses when a row is followed. */
export function placeOf(layout: LayoutV1, file: ConnFile): Place {
  for (const p of layout.planets) {
    const s = p.surface.settlements.find((x) => x.fileId === file.fileId);
    if (s) return { kind: 'settlement', planet: p.dirId, cell: s.cell };
    if (p.moons.some((m) => m.fileId === file.fileId)) return { kind: 'moon', planet: p.dirId };
  }
  if (layout.star.moonlets.some((m) => m.fileId === file.fileId)) return { kind: 'moonlet' };
  return file.home && file.home !== 'star' && layout.planets.some((p) => p.dirId === file.home) ? { kind: 'unplaced', planet: file.home } : { kind: 'star' };
}
