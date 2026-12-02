// #212 (U14): HEAD's import edges for the connections panel. The blobs of the snapshot's source files of a
// listed language, and every go.mod, are read by blob id (`ls-tree -r -z --long` for ids and sizes, then
// `cat-file --batch` on the ids: never a path on stdin, never the work tree), within the contract's
// limits, and their text goes to importsOf() (src/core/imports). A file that isn't read is listed as
// unread (Rule 1), never as importing nothing. Never rejects: a failed read leaves every file unread.
import { IMPORTS, importLanguage } from '../core/contract/imports.js';
import { fileId } from '../core/hash.js';
import { importsOf } from '../core/imports/index.js';
import type { Imports } from '../core/snapshot/types.js';
import type { Git } from './git.js';

const OID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

/**
 * Blobs from `ls-tree -r -z --long`: `<mode> <type> <object> <size>\t<path>`, each entry closed by NUL and
 * parsed by position (AGENTS.md Rule 7): the path is everything after the first tab, never trimmed. Other
 * entries (submodules) are skipped. Null when an entry is misframed or the output is cut off.
 */
export function parseLsTreeLong(out: string): Map<string, { oid: string; size: number }> | null {
  const rows = new Map<string, { oid: string; size: number }>();
  if (out === '') return rows;
  if (!out.endsWith('\0')) return null;
  for (const entry of out.slice(0, -1).split('\0')) {
    const tab = entry.indexOf('\t');
    if (tab < 0) return null;
    const [, type, oid, size, ...extra] = entry.slice(0, tab).split(/ +/);
    if (type !== 'blob') continue;
    if (extra.length > 0 || oid === undefined || !OID.test(oid) || size === undefined || !/^\d+$/.test(size)) return null;
    rows.set(entry.slice(tab + 1), { oid, size: Number(size) });
  }
  return rows;
}

/**
 * `cat-file --batch` output: per object `<oid> <type> <size>\n<size bytes>\n`, or `<oid> missing\n`. Each
 * blob's bytes by oid; null when the output is misframed or cut off.
 */
export function parseBatch(buf: Buffer): Map<string, Buffer> | null {
  const out = new Map<string, Buffer>();
  for (let at = 0; at < buf.length;) {
    const nl = buf.indexOf(10, at);
    if (nl < 0) return null;
    const header = buf.toString('latin1', at, nl);
    if (/^[0-9a-f]+ missing$/.test(header)) { at = nl + 1; continue; }
    const m = /^([0-9a-f]+) (\w+) (\d+)$/.exec(header);
    if (!m) return null;
    const end = nl + 1 + Number(m[3]);
    if (end >= buf.length || buf[end] !== 10) return null;
    if (m[2] === 'blob') out.set(m[1]!, buf.subarray(nl + 1, end));
    at = end + 1;
  }
  return out;
}

/** The snapshot's `imports` for the files at HEAD (`paths`, the snapshot's own, sorted by codepoint). */
export async function readImports(git: Git, head: string, paths: readonly string[]): Promise<Imports> {
  const files = paths.map((path) => ({ id: fileId(path), path }));
  const sources = paths.filter((p) => importLanguage(p) !== null);
  const all = (texts: ReadonlyMap<string, string>, unread: ReadonlySet<string>) => importsOf({ files, text: (p) => texts.get(p), unread });
  const none = () => all(new Map(), new Set(sources));
  try {
    const tree = parseLsTreeLong(await git(['ls-tree', '-r', '-z', '--long', '--full-tree', head]));
    if (tree === null || !git.bytes) return none();
    // go.mod files first (they decide how Go imports resolve), then the sources in path order, within the limits.
    const unread = new Set<string>();
    const want = new Map<string, string>(); // path → oid
    let total = 0;
    for (const p of [...paths.filter((x) => x === 'go.mod' || x.endsWith('/go.mod')), ...sources]) {
      const row = tree.get(p);
      if (row === undefined || row.size > IMPORTS.maxFileBytes || total + row.size > IMPORTS.maxReadBytes) { unread.add(p); continue; }
      total += row.size;
      want.set(p, row.oid);
    }
    const oids = [...new Set(want.values())];
    const blobs = oids.length === 0 ? new Map<string, Buffer>()
      : parseBatch(await git.bytes(['cat-file', '--batch'], `${oids.join('\n')}\n`, total + oids.length * 160 + 1024));
    if (blobs === null) return none();
    const texts = new Map<string, string>();
    for (const [p, oid] of want) {
      const blob = blobs.get(oid);
      if (blob === undefined) unread.add(p);
      else texts.set(p, blob.toString('utf8'));
    }
    return all(texts, unread);
  } catch {
    return none();
  }
}
