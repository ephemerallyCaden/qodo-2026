// #212 (U14): the import pattern sets, one per language: line-level text matching of import, require and
// use lines (CONSTITUTION Tech stack exception, 2026-12-02). No AST, no parser: comments are blanked line
// by line, then a statement is read only where it begins its line. Pure, no clock (Rule 3). The rules
// and their known limits are docs/contracts/phase2.md "Imports".
import type { ImportLanguage } from '../contract/imports.js';

/** One import statement, in its language's own terms; resolution (./index.ts) turns it into files. */
export type Statement =
  | { lang: 'ts'; spec: string }
  /** `import a.b` (names null), or `from <dots><module> import <names>` (`*` is the module itself). */
  | { lang: 'python'; dots: number; module: string; names: string[] | null }
  | { lang: 'go'; path: string }
  /** `use` (one path per leaf of its tree; `absolute` for a leading `::`), `mod name;` or `extern crate`. */
  /** `inline`: inside an inline `mod x { … }`, where `self::`, `super::` and child modules mean that module (resolved as external). */
  | { lang: 'rust'; kind: 'use'; path: string[]; absolute: boolean; inline?: true }
  | { lang: 'rust'; kind: 'mod'; name: string; inline?: true }
  | { lang: 'rust'; kind: 'extern'; name: string }
  /** A use tree that doesn't read (malformed, or nested past USE_TREE_DEPTH): one external import of its file, keyed by its line. */
  | { lang: 'rust'; kind: 'unreadable'; line: number }
  | { lang: 'java'; name: string[]; wildcard: boolean; isStatic: boolean };

/** A multi-line statement is joined over at most this many lines, then given up (contract: 200). */
export const MAX_JOIN = 200;

const splitLines = (text: string): string[] => text.split('\n').map((l) => (l.endsWith('\r') ? l.slice(0, -1) : l));

/**
 * C-like source, comments blanked: `//` to the end of the line and `/* … *\/` across lines (nested when
 * `nested`, as Rust's are). A quote in `quotes` opens a string that ends at its match or the end of the
 * line (a string spanning lines is read as code: the known limit), and comment marks inside it are text.
 */
export function cLikeLines(text: string, quotes: string, nested = false, regex = false): string[] {
  let depth = 0;
  return splitLines(text).map((line) => {
    let out = '';
    let quote: string | null = null;
    // With `regex`: the line's regex reader, and the index of the last non-space character `out` took from the line (-1: none).
    const ends = regex ? regexEnds(line) : null;
    let last = -1;
    for (let i = 0; i < line.length; i++) {
      const c = line[i]!, d = line[i + 1];
      if (depth > 0) {
        if (c === '*' && d === '/') { depth--; i++; if (depth === 0) out += ' '; } else if (nested && c === '/' && d === '*') { depth++; i++; }
        continue;
      }
      if (quote !== null) {
        out += c;
        if (c === '\\' && d !== undefined) { out += d; i++; } else if (c === quote) { quote = null; last = i; }
        continue;
      }
      if (c === '/' && d === '/') break;
      if (c === '/' && d === '*') { depth = 1; i++; continue; }
      // `out` is the line with its comments as spaces, so its code before the `/` ends at `last` (see regexMayFollow).
      const end = ends && c === '/' ? ends(i, last + 1) : -1;
      if (end > 0) { out += line.slice(i, end + 1); i = end; last = end; continue; } // a regex literal is text: its quotes and slashes open nothing
      if (quotes.includes(c)) quote = c;
      out += c;
      if (!isSpace(c)) last = i;
    }
    return out;
  });
}

/** Before a `/`, the keywords that make it a regex literal rather than a division. */
const REGEX_KEYWORDS = ['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'void', 'yield', 'await', 'delete', 'new', 'throw', 'instanceof'];
const KEYWORD_MAX = Math.max(...REGEX_KEYWORDS.map((k) => k.length));
/** Before a `/`, what makes it a regex literal rather than a division: nothing, an operator or opening punctuation, or a keyword. */
const REGEX_AFTER = new RegExp(String.raw`(?:^|[(,=:[!&|?{};+\-*%<>~^]|\b(?:${REGEX_KEYWORDS.join('|')}))\s*$`);
const SPACE = /\s/;
const WORD = /\w/;
/** A character REGEX_AFTER's `\s` matches; most code is printable ASCII, which never is. */
const isSpace = (c: string): boolean => (c > ' ' && c < '\x7f' ? false : SPACE.test(c));

/**
 * Whether a `/` after `line.slice(0, end)` may open a regex literal: REGEX_AFTER on that prefix, tested on
 * its last token only (its last non-space character, or the word it ends with, up to one past the longest
 * keyword). Each `/` costs the spaces before it and a dozen characters, never the whole prefix (#378).
 */
function regexMayFollow(line: string, end: number): boolean {
  let k = end;
  while (k > 0 && isSpace(line[k - 1]!)) k--;
  let w = k;
  while (w > 0 && k - w <= KEYWORD_MAX && WORD.test(line[w - 1]!)) w--;
  return REGEX_AFTER.test(w < k ? ` ${line.slice(w, k)}` : line.slice(Math.max(0, k - 1), k));
}

/**
 * A line's regex-literal reader: for a `/` at `at` with the code before it ending at `before`, the index of
 * the `/` closing the JS regex literal it opens (escapes and `[…]` classes followed), or -1: the `/` is a
 * division, or the literal isn't closed on its line. Where each literal would close is worked out once per
 * line, from its end, on the first `/` that may open one, so no `/` scans the rest of the line again (#378).
 */
function regexEnds(line: string): (at: number, before: number) => number {
  let closers: Int32Array | null = null;
  return (at, before) => {
    const next = line[at + 1];
    if (next === '/' || next === '*' || next === undefined || !regexMayFollow(line, before)) return -1;
    closers ??= regexClosers(line);
    return closers[2 * (at + 1)]!;
  };
}

/**
 * Per index j and state (2j outside a `[…]` class, 2j + 1 inside one), the `/` that closes a regex literal
 * read on from j: the scan `\` skips one, `[` and `]` enter and leave a class, and the first `/` outside
 * one closes it; -1 when none does.
 */
function regexClosers(line: string): Int32Array {
  const n = line.length;
  const r = new Int32Array(2 * (n + 2)).fill(-1);
  for (let j = n - 1; j >= 0; j--) {
    const ch = line[j];
    for (let s = 0; s < 2; s++) {
      r[2 * j + s] = ch === '\\' ? r[2 * (j + 2) + s]!
        : ch === '[' ? r[2 * (j + 1) + 1]!
          : ch === ']' ? r[2 * (j + 1)]!
            : ch === '/' && s === 0 ? j
              : r[2 * (j + 1) + s]!;
    }
  }
  return r;
}

/**
 * Per character of a code line (comments already blanked), whether it is inside a string opened by one of
 * `quotes` or (with `regex`) a JS regex literal: a keyword matched there is text, never a statement. A string
 * ends at its match or the end of the line.
 */
export function codeMask(line: string, quotes: string, regex = false): boolean[] {
  const mask = new Array<boolean>(line.length).fill(false);
  let quote: string | null = null;
  const ends = regex ? regexEnds(line) : null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (quote === null) {
      const end = ends && c === '/' ? ends(i, i) : -1;
      if (end > 0) { mask.fill(true, i, end + 1); i = end; continue; }
      if (quotes.includes(c)) { quote = c; mask[i] = true; }
      continue;
    }
    mask[i] = true;
    if (c === '\\') { if (i + 1 < line.length) mask[++i] = true; } else if (c === quote) quote = null;
  }
  return mask;
}

/** `line` split at each `sep` outside the strings of `quotes`. */
function splitOutside(line: string, sep: string, quotes: string): string[] {
  const mask = codeMask(line, quotes);
  const out: string[] = [];
  let from = 0;
  for (let i = 0; i < line.length; i++) if (line[i] === sep && !mask[i]) { out.push(line.slice(from, i)); from = i + 1; }
  out.push(line.slice(from));
  return out;
}

/** How many of `open` minus `close` brackets a line has outside its strings. */
function bracketDepth(line: string, quotes: string): number {
  const mask = codeMask(line, quotes);
  let d = 0;
  for (let i = 0; i < line.length; i++) {
    if (mask[i]) continue;
    const c = line[i];
    if (c === '(' || c === '[' || c === '{') d++;
    else if (c === ')' || c === ']' || c === '}') d--;
  }
  return d;
}

/** Python source, comments and triple-quoted strings blanked: `#` to the end of the line, and `"""` / `'''` strings across lines. */
export function pythonLines(text: string): string[] {
  let triple: string | null = null;
  return splitLines(text).map((line) => {
    let out = '';
    let quote: string | null = null;
    for (let i = 0; i < line.length; i++) {
      const c = line[i]!;
      if (triple !== null) {
        if (c === '\\') i++;
        else if (line.startsWith(triple, i)) { triple = null; i += 2; out += ' '; }
        continue;
      }
      if (quote !== null) {
        out += c;
        if (c === '\\' && i + 1 < line.length) { out += line[i + 1]; i++; } else if (c === quote) quote = null;
        continue;
      }
      if (c === '#') break;
      if (line.startsWith('"""', i) || line.startsWith("'''", i)) { triple = line.slice(i, i + 3); i += 2; continue; }
      if (c === '"' || c === "'") quote = c;
      out += c;
    }
    return out;
  });
}

// ---- TS/JS ----

/** A statement keyword at the start of the line (`import.meta` and `importer` aren't). */
const TS_START = /^\s*(?:import|export)(?![\w$.])/;
const TS_FROM = /\bfrom\s*(['"])([^'"\n]*)\1/g;
/** The side-effect form, at the start of the line or after a `;`. */
const TS_SIDE = /(?:^|;)\s*import\s*(['"])([^'"\n]*)\1/g;
/** `require('x')` / `import('x')` anywhere on a code line, never `.require(…)`; a backtick literal only without `${`. */
const TS_DYNAMIC = /(?<![.\w$])(?:require|import)\s*\(\s*(?:(['"])([^'"\n]*)\1|`([^`$\n]*)`)\s*[,)]/g;
/** `import {`, `export type {`, `import x, {`: a `{` list the line doesn't close. */
const TS_OPEN = /^\s*(?:import|export)(?:\s+type)?\s+(?:[\w$]+\s*,\s*)?\{[^}]*$/;

function tsStatements(text: string): Statement[] {
  const out: Statement[] = [];
  const add = (spec: string) => out.push({ lang: 'ts', spec });
  const lines = cLikeLines(text, '\'"`', false, true);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    // keywords inside a string or a regex literal are text (Qodo 9a8d4c22, befd7748)
    const text = codeMask(line, '\'"`', true);
    const code = (at: number) => !text[at];
    for (const m of line.matchAll(TS_DYNAMIC)) if (code(m.index)) add(m[2] ?? m[3]!);
    if (!TS_START.test(line)) continue;
    let found = false;
    for (const m of line.matchAll(TS_SIDE)) if (code(m.index + m[0].indexOf('import'))) { add(m[2]!); found = true; }
    for (const m of line.matchAll(TS_FROM)) if (code(m.index)) { add(m[2]!); found = true; }
    if (found || !TS_OPEN.test(line)) continue;
    // A `{` list over several lines: its specifier is on the line that closes it (`} from './x'`), if any.
    for (let j = i + 1; j < lines.length && j <= i + MAX_JOIN; j++) {
      const next = lines[j]!;
      if (TS_START.test(next)) break; // a new statement: the list had no `from` (a local `export { a, b }`)
      if (!next.includes('}')) continue;
      const m = /\}\s*from\s*(['"])([^'"\n]*)\1/.exec(next);
      if (m) add(m[2]!);
      i = j - 1; // the closing line is read again for its own dynamic imports
      break;
    }
  }
  return out;
}

// ---- Python ----

const PY_ID = String.raw`[\p{L}\p{N}_]+`;
const PY_IMPORT = new RegExp(String.raw`^import\s+(.+)$`, 'u');
const PY_FROM = new RegExp(String.raw`^from\s+(\.*)\s*((?:${PY_ID}(?:\s*\.\s*${PY_ID})*)?)\s+import\s+(.+)$`, 'u');
const PY_MODULE = new RegExp(String.raw`^(${PY_ID}(?:\s*\.\s*${PY_ID})*)(?:\s+as\s+${PY_ID})?$`, 'u');
const PY_NAME = new RegExp(String.raw`^(${PY_ID}|\*)(?:\s+as\s+${PY_ID})?$`, 'u');

function pythonStatements(text: string): Statement[] {
  const out: Statement[] = [];
  const quotes = '\'"';
  const lines = pythonLines(text);
  for (let i = 0; i < lines.length; i++) {
    // A logical line: continued by a trailing `\`, or by brackets left open outside its strings, up to MAX_JOIN lines.
    let logical = lines[i]!;
    let depth = bracketDepth(logical, quotes);
    for (let j = 0; j < MAX_JOIN && i + 1 < lines.length; j++) {
      if (logical.trimEnd().endsWith('\\')) logical = `${logical.trimEnd().slice(0, -1)} `;
      else if (depth <= 0) break;
      const next = lines[++i]!;
      depth += bracketDepth(next, quotes);
      logical += ` ${next}`;
    }
    if (!/\b(?:import|from)\b/.test(logical)) continue;
    // Its statements, split at `;` outside strings: an import may follow another statement (Qodo c34ed903, cb14c81d).
    for (const part of splitOutside(logical, ';', quotes)) {
      const s = part.trim();
      const imp = PY_IMPORT.exec(s);
      if (imp) {
        for (const item of imp[1]!.split(',')) {
          const m = PY_MODULE.exec(item.trim());
          if (m) out.push({ lang: 'python', dots: 0, module: m[1]!.replace(/\s+/g, ''), names: null });
        }
        continue;
      }
      const from = PY_FROM.exec(s);
      if (!from) continue;
      const names = from[3]!.replace(/[()]/g, ' ').split(',').map((n) => PY_NAME.exec(n.trim())?.[1]).filter((n): n is string => n !== undefined);
      if (names.length > 0) out.push({ lang: 'python', dots: from[1]!.length, module: from[2]!.replace(/\s+/g, ''), names });
    }
  }
  return out;
}

// ---- Go ----

const GO_SPEC = /(?:^|;)\s*(?:(?:[\p{L}_][\p{L}\p{N}_]*|\.)\s+)?(?:"([^"\n]*)"|`([^`\n]*)`)/gu;

function goStatements(text: string): Statement[] {
  const out: Statement[] = [];
  const specs = (s: string) => { for (const m of s.matchAll(GO_SPEC)) out.push({ lang: 'go', path: m[1] ?? m[2]! }); };
  const lines = cLikeLines(text, '"\'`');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const block = /^\s*import\s*\((.*)$/.exec(line);
    if (!block) {
      const one = /^\s*import\s+(.*)$/.exec(line);
      if (one) specs(one[1]!);
      continue;
    }
    // `import ( … )`: one spec per line (or `;`-separated) up to the `)`.
    let rest = block[1]!;
    for (let j = 0; j <= MAX_JOIN; j++) {
      const close = rest.indexOf(')');
      specs((close >= 0 ? rest.slice(0, close) : rest).trim());
      if (close >= 0 || i + 1 >= lines.length) break;
      rest = lines[++i]!;
    }
  }
  return out;
}

// ---- Rust ----

const RS_ID = String.raw`(?:r#)?[\p{L}_][\p{L}\p{N}_]*`;
/** Attributes (`#[cfg(test)]`) and a visibility (`pub`, `pub(crate)`) before the keyword. */
const RS_PREFIX = String.raw`^\s*(?:#\[[^\]]*\]\s*)*(?:pub(?:\s*\([^)]*\))?\s+)?`;
const RS_USE = new RegExp(`${RS_PREFIX}use\\s+(.*)$`, 'u');
const RS_MOD = new RegExp(`${RS_PREFIX}mod\\s+(${RS_ID})\\s*;`, 'u');
const RS_EXTERN = new RegExp(`${RS_PREFIX}extern\\s+crate\\s+(${RS_ID})`, 'u');
const RS_TOKEN = new RegExp(`\\s*(::|\\{|\\}|,|\\*|${RS_ID})`, 'uy');

/** How deep a use tree's groups may nest; past it the tree doesn't read (a stack is never at risk: Qodo fc2b0f1b). */
export const USE_TREE_DEPTH = 32;

/** The leaves of a use tree (`a::{b, c::{d, e}}`), each a path; `self` in a group is its prefix, `*` the prefix module, `as x` dropped. Null when it doesn't read, or nests past USE_TREE_DEPTH. */
export function useTree(tree: string): { path: string[]; absolute: boolean }[] | null {
  const tokens: string[] = [];
  for (let at = 0; at < tree.length;) {
    RS_TOKEN.lastIndex = at;
    const m = RS_TOKEN.exec(tree);
    if (!m) return /^\s*$/.test(tree.slice(at)) ? walk() : null;
    tokens.push(m[1]!);
    at = RS_TOKEN.lastIndex;
  }
  return walk();

  function walk(): { path: string[]; absolute: boolean }[] | null {
    let k = 0;
    const absolute = tokens[0] === '::';
    if (absolute) k++;
    const leaves: { path: string[]; absolute: boolean }[] = [];
    const node = (prefix: string[], depth: number): boolean => {
      if (depth > USE_TREE_DEPTH) return false;
      const path = [...prefix];
      for (;;) {
        const t = tokens[k];
        if (t === '{') {
          k++;
          for (;;) {
            if (tokens[k] === '}') { k++; return true; }
            if (!node(path, depth + 1)) return false;
            if (tokens[k] === ',') k++;
            else if (tokens[k] === '}') { k++; return true; } else return false;
          }
        }
        if (t === '*') { k++; leaves.push({ path, absolute }); return true; }
        if (t === undefined || t === '::' || t === ',' || t === '}') return false;
        k++;
        if (t === 'self' && path.length > 0 && prefix.length === path.length) { /* `{self}`: the prefix itself */ } else path.push(t.replace(/^r#/, ''));
        if (tokens[k] === '::') { k++; continue; }
        if (tokens[k] === 'as') k += 2;
        leaves.push({ path, absolute });
        return true;
      }
    };
    if (!node([], 0) || k !== tokens.length) return null;
    return leaves;
  }
}

const RS_INLINE_MOD = new RegExp(`\\bmod\\s+${RS_ID}\\s*\\{`, 'gu');

/**
 * Per line, whether it starts inside an inline `mod x { … }` (Qodo 96c4793c): braces counted outside strings
 * and char literals (`'{'`, `'\\''`), each inline mod's from its `{` to the `}` that closes it.
 */
function inlineModLines(lines: readonly string[]): boolean[] {
  let depth = 0;
  const opened: number[] = [];
  return lines.map((line) => {
    const inside = opened.length > 0;
    const openers = new Set([...line.matchAll(RS_INLINE_MOD)].map((m) => m.index + m[0].length - 1));
    let quote = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i]!;
      if (quote) { if (c === '\\') i++; else if (c === '"') quote = false; continue; }
      if (c === '"') { quote = true; continue; }
      if (c === "'") {
        if (line[i + 2] === "'") { i += 2; continue; } // 'x'
        if (line[i + 1] === '\\') { const close = line.indexOf("'", i + 3); if (close > 0 && close - i <= 12) { i = close; continue; } } // '\n', '\u{7d}'
        continue; // a lifetime
      }
      if (c === '{') { depth++; if (openers.has(i)) opened.push(depth); } else if (c === '}') { if (opened[opened.length - 1] === depth) opened.pop(); depth--; }
    }
    return inside;
  });
}

function rustStatements(text: string): Statement[] {
  const out: Statement[] = [];
  const lines = cLikeLines(text, '"', true);
  const inline = inlineModLines(lines);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const at = inline[i] ? { inline: true as const } : {};
    const mod = RS_MOD.exec(line);
    if (mod) { out.push({ lang: 'rust', kind: 'mod', name: mod[1]!.replace(/^r#/, ''), ...at }); continue; }
    const ext = RS_EXTERN.exec(line);
    if (ext) { out.push({ lang: 'rust', kind: 'extern', name: ext[1]!.replace(/^r#/, '') }); continue; }
    const use = RS_USE.exec(line);
    if (!use) continue;
    // Up to its `;`, over several lines when the tree spans them.
    const first = i;
    let body = use[1]!;
    for (let j = 0; !body.includes(';') && j < MAX_JOIN && i + 1 < lines.length; j++) body += ` ${lines[++i]!}`;
    const semi = body.indexOf(';');
    if (semi < 0) continue;
    const leaves = useTree(body.slice(0, semi));
    if (leaves === null) { out.push({ lang: 'rust', kind: 'unreadable', line: first + 1 }); continue; }
    for (const leaf of leaves) out.push({ lang: 'rust', kind: 'use', ...leaf, ...at });
  }
  return out;
}

// ---- Java ----

const JAVA_IMPORT = /^\s*import\s+(static\s+)?([\p{L}\p{N}_$]+(?:\s*\.\s*[\p{L}\p{N}_$]+)*(?:\s*\.\s*\*)?)\s*;/u;

function javaStatements(text: string): Statement[] {
  const out: Statement[] = [];
  const lines = cLikeLines(text, '"\'');
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]!;
    if (!/^\s*import\s/.test(line)) continue;
    for (let j = 0; !line.includes(';') && j < MAX_JOIN && i + 1 < lines.length; j++) line += ` ${lines[++i]!}`;
    const m = JAVA_IMPORT.exec(line);
    if (!m) continue;
    const name = m[2]!.split('.').map((s) => s.trim());
    const wildcard = name[name.length - 1] === '*';
    out.push({ lang: 'java', name: wildcard ? name.slice(0, -1) : name, wildcard, isStatic: m[1] !== undefined });
  }
  return out;
}

/** The import statements of one file's text, in the order they appear. */
export function statementsOf(lang: ImportLanguage, text: string): Statement[] {
  switch (lang) {
    case 'ts': return tsStatements(text);
    case 'python': return pythonStatements(text);
    case 'go': return goStatements(text);
    case 'rust': return rustStatements(text);
    case 'java': return javaStatements(text);
  }
}

/** A go.mod's module path (its `module` line, quoted or not), or null. */
export function goModule(text: string): string | null {
  for (const line of cLikeLines(text, '')) {
    const m = /^\s*module\s+(?:"([^"\s]+)"|([^\s"]+))\s*$/.exec(line);
    if (m) return m[1] ?? m[2]!;
  }
  return null;
}
