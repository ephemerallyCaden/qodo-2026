// Phase 2 contract amendment (#212, U14): the imports behind the connections panel. `commet scan` matches
// import, require and use lines in HEAD's source files with a small text pattern set per language (no
// AST, no parser: CONSTITUTION Tech stack exception, 2026-12-02), resolves each to a file at HEAD when the
// language's rules say exactly which one, and records the edges by file id. The server serves them at
// `GET /api/imports`. Imports nothing but types, so the view and the render stand-ins load it.
import type { DirId, FileId, Sha } from '../snapshot/types.js';

/**
 * The scan's limits, recorded in the snapshot with the edges (Rule 1: documented). A file over
 * `maxFileBytes`, or past `maxReadBytes` read in total (files in path order), isn't read: it is listed in
 * `unread`, never shown as importing nothing. `version` names the pattern set and resolution rules
 * (docs/contracts/phase2.md "Imports"); it changes whenever they do.
 */
export const IMPORTS = { version: 2, maxFileBytes: 1_048_576, maxReadBytes: 67_108_864 } as const;

/**
 * Why a file's own imports are unknown: over `maxFileBytes` (`size`), past `maxReadBytes` read before it in
 * path order (`budget`), or its read or reading failed (`failed`: git, a missing blob, a statement the
 * patterns couldn't finish). Its importers still link to it.
 */
export type UnreadWhy = 'size' | 'budget' | 'failed';

/** A file of a listed language whose own imports weren't read, and why. */
export interface ImportUnread { fileId: FileId; why: UnreadWhy }

/** The languages with a pattern set. */
export type ImportLanguage = 'ts' | 'python' | 'go' | 'rust' | 'java';

/** A Map, not an object, so an extension such as `constructor` names no language. */
const EXTENSIONS: ReadonlyMap<string, ImportLanguage> = new Map([
  ['ts', 'ts'], ['tsx', 'ts'], ['mts', 'ts'], ['cts', 'ts'], ['js', 'ts'], ['jsx', 'ts'], ['mjs', 'ts'], ['cjs', 'ts'],
  ['py', 'python'], ['pyi', 'python'], ['go', 'go'], ['rs', 'rust'], ['java', 'java'],
]);

/** A path's language by its extension (TS and JS share one pattern set), or null: a file of no listed language isn't read for imports. */
export function importLanguage(path: string): ImportLanguage | null {
  const base = path.slice(path.lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return null;
  return EXTENSIONS.get(base.slice(dot + 1)) ?? null;
}

/** `from` imports `to` (two files at HEAD, never the same): `statements` is how many of `from`'s import statements resolve to `to`. */
export interface ImportLink { from: FileId; to: FileId; statements: number }

/** A file's imports that resolve to no single file at HEAD (packages, the standard library, aliases, anything ambiguous): `count` distinct specifiers, never named. */
export interface ImportExternal { fileId: FileId; count: number }

/** A file the view names: its repo-relative path for labels, and the body it is drawn on (`home`, as the fog counts it). */
export interface ImportFile { fileId: FileId; path: string; home: DirId | 'star' }

export interface ImportView {
  schemaVersion: 'imports.1';
  /** HEAD of the snapshot the view was built from: shown only over that scan's layout (#64). */
  head: Sha;
  /** The snapshot predates #212, or its record is of another pattern version or other limits than `IMPORTS`: nothing to show, rescan. */
  needsRescan: boolean;
  /** Every edge, sorted by `from`, then `to`. */
  links: ImportLink[];
  /** Files with unresolved imports, sorted by `fileId`. */
  external: ImportExternal[];
  /** Files of a listed language that were read. */
  read: number;
  /** Files of a listed language that weren't, sorted by `fileId`, each with why: their own imports are unknown, never none (Rule 1). */
  unread: ImportUnread[];
  /** Every file a link, external count or `unread` names, sorted by `fileId`. */
  files: ImportFile[];
}
