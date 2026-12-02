// #212 (U14): imports resolved to files at HEAD, for the connections panel. The scan reads HEAD's blobs and
// hands their text to importsOf(), which reads each file's statements (./patterns.ts) and resolves them by
// the language's rules (docs/contracts/phase2.md "Imports"): to a file only when the rules name exactly
// one, else counted as external, never guessed (Rule 1). The server gives importView() the stored record
// and the fog's base. Pure: integers only (canonicalJson), no clock, codepoint order (Rule 3).
import { byCodepoint } from '../canonical-json.js';
import { IMPORTS, importLanguage, type ImportView, type UnreadWhy } from '../contract/imports.js';
import type { FogBase } from '../fog/index.js';
import type { FileId, Imports } from '../snapshot/types.js';
import { goModule, statementsOf, type Statement } from './patterns.js';

export { goModule, statementsOf, useTree, cLikeLines, pythonLines, type Statement } from './patterns.js';

/** What one statement names: files at HEAD (paths), or nothing that resolves (`external`, with the key it is counted under). */
type Resolved = { to: string[] } | { external: string };

const dirOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf('/')));
const join = (dir: string, rel: string) => (dir === '' ? rel : rel === '' ? dir : `${dir}/${rel}`);
const baseOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** `dir` joined with a relative path, `.` and `..` resolved; null when it leaves the repo. */
export function normalise(dir: string, rel: string): string | null {
  const out = dir === '' ? [] : dir.split('/');
  for (const seg of rel.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') { if (out.length === 0) return null; out.pop(); } else out.push(seg);
  }
  return out.join('/');
}

/** The ancestors of a folder, itself first, the repo root (`''`) last. */
function ancestors(dir: string): string[] {
  const out = [dir];
  for (let d = dir; d !== '';) { d = dirOf(d); out.push(d); }
  return out;
}

/** The files at HEAD, indexed for the resolvers. */
export interface FileIndex {
  has(path: string): boolean;
  /** Folder → its files directly in it. */
  readonly inDir: ReadonlyMap<string, readonly string[]>;
  /** Base name → every path with it (Java's suffix match). */
  readonly byBase: ReadonlyMap<string, readonly string[]>;
  /** Folder of each go.mod → its module path. */
  readonly goMods: ReadonlyMap<string, string>;
  /** Folders holding a Cargo.toml. */
  readonly crates: ReadonlySet<string>;
}

export function fileIndex(paths: readonly string[], goModText: (path: string) => string | undefined): FileIndex {
  const set = new Set(paths);
  const inDir = new Map<string, string[]>();
  const byBase = new Map<string, string[]>();
  const goMods = new Map<string, string>();
  const crates = new Set<string>();
  for (const p of paths) {
    const d = dirOf(p), b = baseOf(p);
    (inDir.get(d) ?? inDir.set(d, []).get(d)!).push(p);
    (byBase.get(b) ?? byBase.set(b, []).get(b)!).push(p);
    if (b === 'Cargo.toml') crates.add(d);
    if (b === 'go.mod') {
      const text = goModText(p);
      const mod = text === undefined ? null : goModule(text);
      if (mod !== null) goMods.set(d, mod);
    }
  }
  return { has: (p) => set.has(p), inDir, byBase, goMods, crates };
}

// ---- TS/JS ----

const TS_EXTS = ['.ts', '.tsx', '.d.ts', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.json'];
/** The ESM convention: `./a.js` names `a.ts` (and its declaration file) in a TypeScript project. */
const TS_TWINS: Readonly<Record<string, readonly string[]>> = {
  '.js': ['.ts', '.tsx', '.d.ts'], '.jsx': ['.tsx'], '.mjs': ['.mts', '.d.mts'], '.cjs': ['.cts', '.d.cts'],
};

function resolveTs(from: string, spec: string, ix: FileIndex): Resolved {
  const s = spec.replace(/[?#].*$/s, '');
  const relative = s === '.' || s === '..' || s.startsWith('./') || s.startsWith('../');
  const p = relative ? normalise(dirOf(from), s) : null;
  if (p === null) return { external: spec };
  const ext = /\.[cm]?jsx?$/.exec(p)?.[0];
  const candidates = [
    p,
    ...(ext ? (TS_TWINS[ext] ?? []).map((t) => p.slice(0, -ext.length) + t) : []),
    ...TS_EXTS.map((e) => p + e),
    ...TS_EXTS.map((e) => join(p, `index${e}`)),
  ];
  const hit = candidates.find((c) => c !== '' && ix.has(c));
  return hit === undefined ? { external: spec } : { to: [hit] };
}

// ---- Python ----

/** A module's file under `root`: the package's `__init__.py(i)` first, then `<module>.py(i)`, as Python finds them. */
function pyModuleAt(root: string, dotted: string, ix: FileIndex): string | null {
  const p = join(root, dotted.split('.').filter(Boolean).join('/'));
  const candidates = [join(p, '__init__.py'), join(p, '__init__.pyi'), ...(p === '' ? [] : [`${p}.py`, `${p}.pyi`])];
  return candidates.find((c) => ix.has(c)) ?? null;
}

/** A module's file: relative to the package folder, or absolute from exactly one root (the file's folder or one above it). */
function pyModule(from: string, dots: number, dotted: string, ix: FileIndex): string | 'ambiguous' | null {
  if (dots > 0) {
    let pkg: string | null = dirOf(from);
    for (let k = 1; k < dots && pkg !== null; k++) pkg = pkg === '' ? null : dirOf(pkg);
    return pkg === null ? null : pyModuleAt(pkg, dotted, ix);
  }
  const hits = new Set(ancestors(dirOf(from)).map((root) => pyModuleAt(root, dotted, ix)).filter((h): h is string => h !== null));
  return hits.size === 1 ? [...hits][0]! : hits.size > 1 ? 'ambiguous' : null;
}

function resolvePython(from: string, st: Extract<Statement, { lang: 'python' }>, ix: FileIndex): Resolved[] {
  const key = '.'.repeat(st.dots) + st.module;
  const module = () => {
    const m = pyModule(from, st.dots, st.module, ix);
    return typeof m === 'string' && m !== 'ambiguous' ? { to: [m] } : { external: key };
  };
  if (st.names === null) return [module()];
  // `from M import n`: a submodule `M.n` when it has a file, else a name inside M itself.
  const subs: string[] = [];
  let inModule = false;
  for (const n of st.names) {
    const sub = n === '*' ? null : pyModule(from, st.dots, st.module === '' ? n : `${st.module}.${n}`, ix);
    if (typeof sub === 'string' && sub !== 'ambiguous') subs.push(sub);
    else inModule = true;
  }
  return [...(subs.length > 0 ? [{ to: subs }] : []), ...(inModule ? [module()] : [])];
}

// ---- Go ----

function nearestGoMod(dir: string, ix: FileIndex): string | null {
  for (const d of ancestors(dir)) if (ix.goMods.has(d)) return d;
  return null;
}

function resolveGo(from: string, path: string, ix: FileIndex): Resolved {
  const modDir = nearestGoMod(dirOf(from), ix);
  const mod = modDir === null ? null : ix.goMods.get(modDir)!;
  if (modDir === null || mod === null || (path !== mod && !path.startsWith(`${mod}/`))) return { external: path };
  const folder = normalise(modDir, path.slice(mod.length + 1));
  // The package is the folder's own .go files, not its tests, and only inside this module (a nested go.mod is another one).
  const files = folder === null || nearestGoMod(folder, ix) !== modDir ? []
    : (ix.inDir.get(folder) ?? []).filter((p) => p.endsWith('.go') && !p.endsWith('_test.go'));
  return files.length > 0 ? { to: files } : { external: path };
}

// ---- Rust ----

/** A module's file under folder `base` (`a/b` → `base/a/b.rs`, then `base/a/b/mod.rs`); `ambiguous` when both exist. */
function rsModuleAt(base: string, segs: readonly string[], ix: FileIndex): string | 'ambiguous' | null {
  const p = join(base, segs.join('/'));
  const a = ix.has(`${p}.rs`), b = ix.has(join(p, 'mod.rs'));
  return a && b ? 'ambiguous' : a ? `${p}.rs` : b ? join(p, 'mod.rs') : null;
}

const ROOT_NAMES = new Set(['mod.rs', 'lib.rs', 'main.rs']);
const ROOT_DIRS = ['tests', 'examples', 'benches', 'src/bin'];

/** Where a Rust file sits: its crate folder, its module path under `<crate>/src` (null outside it, or under src/bin), and the folder of its child modules. */
function rsContext(from: string, ix: FileIndex): { crate: string; path: string[] | null; children: string } | null {
  const crate = ancestors(dirOf(from)).find((d) => ix.crates.has(d));
  if (crate === undefined) return null;
  const dir = dirOf(from), base = baseOf(from);
  const isRoot = ROOT_NAMES.has(base) || ROOT_DIRS.some((r) => dir === join(crate, r)) || from === join(crate, 'build.rs');
  const children = isRoot ? dir : join(dir, base.slice(0, -'.rs'.length));
  const src = join(crate, 'src');
  const inSrc = from.startsWith(`${src}/`) && !from.startsWith(`${src}/bin/`);
  if (!inSrc) return { crate, path: null, children };
  const segs = from.slice(src.length + 1, -'.rs'.length).split('/');
  if (segs[segs.length - 1] === 'mod' || (segs.length === 1 && (segs[0] === 'lib' || segs[0] === 'main'))) segs.pop();
  return { crate, path: segs, children };
}

/** The deepest module file along `segs` under `base` (an item lives in the deepest module that exists), else `rootFile`. */
function rsDeepest(base: string, segs: readonly string[], rootFile: string | null, ix: FileIndex): string | null {
  for (let k = segs.length; k > 0; k--) {
    const hit = rsModuleAt(base, segs.slice(0, k), ix);
    if (hit === 'ambiguous') return null;
    if (hit !== null) return hit;
  }
  return rootFile;
}

function resolveRust(from: string, st: Extract<Statement, { lang: 'rust' }>, ix: FileIndex): Resolved {
  if (st.kind === 'extern') return { external: `extern crate ${st.name}` };
  if (st.kind === 'unreadable') return { external: `use tree at line ${st.line}` };
  const ctx = rsContext(from, ix);
  if (st.kind === 'mod') {
    // inside an inline `mod x { … }` a file module lives under x's folder: conservative, external (Qodo 96c4793c)
    const hit = ctx === null || st.inline ? null : rsModuleAt(ctx.children, [st.name], ix);
    return hit === null || hit === 'ambiguous' ? { external: `mod ${st.name}` } : { to: [hit] };
  }
  const key = (st.absolute ? '::' : '') + st.path.join('::');
  if (ctx === null || st.absolute || st.path.length === 0) return { external: key };
  const [first, ...rest] = st.path as [string, ...string[]];
  // inside an inline mod, self::, super:: and a child module name that module's items: only crate:: is the file's own path
  if (st.inline && first !== 'crate') return { external: key };
  const src = join(ctx.crate, 'src');
  const crateRoot = ix.has(join(src, 'lib.rs')) ? join(src, 'lib.rs') : ix.has(join(src, 'main.rs')) ? join(src, 'main.rs') : null;
  let hit: string | null = null;
  if (first === 'crate') hit = ctx.path === null ? null : rsDeepest(src, rest, crateRoot, ix);
  else if (first === 'super') {
    if (ctx.path === null) return { external: key };
    // Each `super` is one module up; above the crate root is external.
    let up = ctx.path, tail = st.path;
    for (; tail[0] === 'super'; tail = tail.slice(1)) {
      if (up.length === 0) return { external: key };
      up = up.slice(0, -1);
    }
    const parent = up.length === 0 ? crateRoot : rsModuleAt(src, up, ix);
    hit = parent === 'ambiguous' ? null : rsDeepest(join(src, up.join('/')), tail, parent, ix);
  } else {
    // `self::p`, or a first segment naming one of the file's child modules (Rust 2018 paths); anything else is another crate.
    const segs = first === 'self' ? rest : st.path;
    if (first !== 'self') {
      const child = rsModuleAt(ctx.children, [first], ix);
      if (child === null || child === 'ambiguous') return { external: key };
    }
    hit = rsDeepest(ctx.children, segs, from, ix);
  }
  return hit === null ? { external: key } : { to: [hit] };
}

// ---- Java ----

/** A Java name drops at most this many trailing segments (a static member, then nested classes) looking for its class's file. */
const JAVA_DROPS = 4;
/** A Java name longer than this is no class anyone wrote: external, never tried (Qodo 99fbd6dd). */
const JAVA_SEGMENTS = 256;

function resolveJava(st: Extract<Statement, { lang: 'java' }>, ix: FileIndex): Resolved {
  const key = `${st.isStatic ? 'static ' : ''}${st.name.join('.')}${st.wildcard ? '.*' : ''}`;
  // `import a.b.*;` names a package, not a file; `import static a.b.C.*;` names class C.
  if ((st.wildcard && !st.isStatic) || st.name.length > JAVA_SEGMENTS) return { external: key };
  // At most JAVA_DROPS + 1 tries, each one suffix: linear in the name's length.
  for (let n = st.name.length; n >= Math.max(2, st.name.length - JAVA_DROPS); n--) {
    const suffix = `${st.name.slice(0, n).join('/')}.java`;
    const hits = (ix.byBase.get(`${st.name[n - 1]}.java`) ?? []).filter((p) => p === suffix || p.endsWith(`/${suffix}`));
    if (hits.length === 1) return { to: hits };
    if (hits.length > 1) return { external: key }; // ambiguous: never a guess
  }
  return { external: key };
}

/** One statement of file `from`, resolved. */
export function resolveStatement(from: string, st: Statement, ix: FileIndex): Resolved[] {
  switch (st.lang) {
    case 'ts': return [resolveTs(from, st.spec, ix)];
    case 'python': return resolvePython(from, st, ix);
    case 'go': return [resolveGo(from, st.path, ix)];
    case 'rust': return [resolveRust(from, st, ix)];
    case 'java': return [resolveJava(st, ix)];
  }
}

export interface ImportInput {
  /** The snapshot's files at HEAD, by path. */
  files: readonly { id: FileId; path: string }[];
  /** A file's text when it was read (a source file of a listed language, or a go.mod). */
  text(path: string): string | undefined;
  /** Source files of a listed language that weren't read, and why. */
  unread: ReadonlyMap<string, UnreadWhy>;
}

/** One file's edges (statements per target, never itself) and its distinct external specifiers. */
function fileEdges(path: string, lang: NonNullable<ReturnType<typeof importLanguage>>, text: string, ix: FileIndex, idOf: ReadonlyMap<string, FileId>):
  { mine: { to: FileId; n: number }[]; ext: Set<string> } {
  const count = new Map<FileId, number>();
  const ext = new Set<string>();
  for (const st of statementsOf(lang, text)) {
    for (const r of resolveStatement(path, st, ix)) {
      if ('external' in r) { ext.add(r.external); continue; }
      for (const to of new Set(r.to)) {
        if (to === path) continue;
        const id = idOf.get(to)!;
        count.set(id, (count.get(id) ?? 0) + 1);
      }
    }
  }
  return { mine: [...count].map(([to, n]) => ({ to, n })), ext };
}

/**
 * The snapshot's `imports`: every read file's statements resolved against the files at HEAD. A statement
 * adds one to each distinct file it names (a Go package's files each); one that names the importing file
 * itself is no edge. Unresolved specifiers are counted per file, distinct, never stored.
 */
export function importsOf(input: ImportInput): Imports {
  const paths = input.files.map((f) => f.path);
  const idOf = new Map(input.files.map((f) => [f.path, f.id]));
  const ix = fileIndex(paths, (p) => input.text(p));
  const edges = new Map<string, { from: FileId; to: FileId; statements: number }>();
  const external: { fileId: FileId; count: number }[] = [];
  const unread: { fileId: FileId; why: UnreadWhy }[] = [];
  let read = 0;
  for (const f of input.files) {
    const lang = importLanguage(f.path);
    if (lang === null) continue;
    const why = input.unread.get(f.path);
    if (why !== undefined) { unread.push({ fileId: f.id, why }); continue; }
    // One file at a time: a file that fails is unread on its own, and every other keeps its edges (Qodo fc2b0f1b).
    let mine: { to: FileId; n: number }[];
    let ext: Set<string>;
    try {
      const text = input.text(f.path);
      if (text === undefined) { unread.push({ fileId: f.id, why: 'failed' }); continue; }
      ({ mine, ext } = fileEdges(f.path, lang, text, ix, idOf));
    } catch {
      unread.push({ fileId: f.id, why: 'failed' });
      continue;
    }
    read++;
    for (const { to, n } of mine) {
      const k = `${f.id}\0${to}`;
      const e = edges.get(k);
      if (e) e.statements += n;
      else edges.set(k, { from: f.id, to, statements: n });
    }
    if (ext.size > 0) external.push({ fileId: f.id, count: ext.size });
  }
  return {
    settings: { ...IMPORTS },
    read,
    unread: unread.sort((a, b) => byCodepoint(a.fileId, b.fileId)),
    edges: [...edges.values()].sort((a, b) => byCodepoint(a.from, b.from) || byCodepoint(a.to, b.to)),
    external: external.sort((a, b) => byCodepoint(a.fileId, b.fileId)),
  };
}

const isCount = (v: unknown, min = 0): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= min;
const SETTINGS = Object.keys(IMPORTS) as (keyof Imports['settings'])[];

/**
 * Why a stored record (snapshot.json, read back from disk) can't be served, or null: settings whole
 * numbers; every id a file at HEAD; edges sorted and unique by (`from`, `to`), never a self-edge, at least
 * one statement; external and unread sorted and unique, counts at least 1. Never quotes the record.
 */
export function importsProblem(rec: unknown, base: FogBase): string | null {
  if (typeof rec !== 'object' || rec === null) return 'imports record is not an object';
  const r = rec as Partial<Imports>;
  if (!Array.isArray(r.edges) || !Array.isArray(r.external) || !Array.isArray(r.unread) || !isCount(r.read)) return 'imports record has the wrong shape';
  const set = r.settings as Record<string, unknown> | undefined;
  if (typeof set !== 'object' || set === null || !SETTINGS.every((k) => isCount(set[k]))) return 'imports settings are damaged';
  const ids = new Set<string>(base.files.map((f) => f.id));
  for (const [k, e] of r.edges.entries()) {
    if (typeof e !== 'object' || e === null || !ids.has(e.from) || !ids.has(e.to) || e.from === e.to || !isCount(e.statements, 1)) return 'import edge is damaged';
    const prev = r.edges[k - 1];
    if (prev && (byCodepoint(prev.from, e.from) || byCodepoint(prev.to, e.to)) >= 0) return 'import edges are not sorted and unique';
  }
  for (const [k, x] of r.external.entries()) {
    if (typeof x !== 'object' || x === null || !ids.has(x.fileId) || !isCount(x.count, 1)) return 'external import count is damaged';
    const prev = r.external[k - 1];
    if (prev && byCodepoint(prev.fileId, x.fileId) >= 0) return 'external import counts are not sorted and unique';
  }
  for (const [k, u] of r.unread.entries()) {
    if (typeof u !== 'object' || u === null || !ids.has(u.fileId) || !WHYS.has(u.why)) return 'unread import file is damaged';
    const prev = r.unread[k - 1];
    if (prev !== undefined && byCodepoint(prev.fileId, u.fileId) >= 0) return 'unread import files are not sorted and unique';
  }
  // every snapshot file of a listed language is read or unread (Qodo 8fb6ce25)
  const sources = base.files.filter((f) => importLanguage(f.path) !== null).length;
  if (r.read + r.unread.length !== sources) return 'imports record does not cover the source files';
  return null;
}

const WHYS = new Set<unknown>(['size', 'budget', 'failed'] satisfies UnreadWhy[]);

/** A record of another pattern version or other limits than this commet's (Qodo 045f6c50): needs a rescan, never served as current. */
const current = (rec: Imports) => SETTINGS.every((k) => rec.settings[k] === IMPORTS[k]);

/**
 * GET /api/imports: the snapshot's edges, external counts and unread files, with the path and home of every
 * file they name, from the fog's base (so the view names and places files as the fog counts them). The
 * stored record must have passed importsProblem.
 */
export function importView(base: FogBase): ImportView {
  const s = base.snapshot;
  const rec = s.imports;
  if (!rec || !current(rec)) return { schemaVersion: 'imports.1', head: s.repo.head, needsRescan: true, links: [], external: [], read: 0, unread: [], files: [] };
  const links = rec.edges.map((e) => ({ from: e.from, to: e.to, statements: e.statements }));
  const external = rec.external.map((x) => ({ fileId: x.fileId, count: x.count }));
  const named = new Set<string>([...links.flatMap((l) => [l.from, l.to]), ...external.map((x) => x.fileId), ...rec.unread.map((u) => u.fileId)]);
  const files = base.files.filter((f) => named.has(f.id)).map((f) => ({ fileId: f.id, path: f.path, home: base.home.get(f.id) ?? ('star' as const) }));
  return { schemaVersion: 'imports.1', head: s.repo.head, needsRescan: false, links, external, read: rec.read, unread: rec.unread.map((u) => ({ fileId: u.fileId, why: u.why })), files };
}
