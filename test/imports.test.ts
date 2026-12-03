// #212 (U14): the import pattern sets and their resolution, per language, against small in-memory repos:
// every form the contract reads, the adversarial lines it must not (imports inside comments and strings),
// multi-line statements, and each resolution rule, external and ambiguous cases included
// (docs/contracts/phase2.md "Imports"). Pure: no git, no disk.
import { describe, expect, it } from 'vitest';
import { byCodepoint, canonicalJson } from '../src/core/canonical-json.js';
import { IMPORTS, importLanguage, type UnreadWhy } from '../src/core/contract/imports.js';
import type { FogBase } from '../src/core/fog/index.js';
import { fileId } from '../src/core/hash.js';
import { cLikeLines, importsOf, importsProblem, importView, normalise, pythonLines, statementsOf, useTree } from '../src/core/imports/index.js';
import { codeMask } from '../src/core/imports/patterns.js';
import type { Imports, SnapshotV02 } from '../src/core/snapshot/types.js';
import { prng } from './fixtures/fog-model.js';

/** importsOf over a repo of `files` (path → text), with lookups by path. */
function repo(files: Record<string, string>, unread: string[] | Record<string, UnreadWhy> = []) {
  const paths = Object.keys(files).sort(byCodepoint);
  const why = new Map<string, UnreadWhy>(Array.isArray(unread) ? unread.map((p) => [p, 'size']) : Object.entries(unread));
  const rec = importsOf({ files: paths.map((p) => ({ id: fileId(p), path: p })), text: (p) => files[p], unread: why });
  const pathOf = new Map(paths.map((p) => [fileId(p), p]));
  return {
    rec,
    /** The files `from` imports, sorted. */
    out: (from: string) => rec.edges.filter((e) => e.from === fileId(from)).map((e) => pathOf.get(e.to)!).sort(byCodepoint),
    statements: (from: string, to: string) => rec.edges.find((e) => e.from === fileId(from) && e.to === fileId(to))?.statements ?? 0,
    /** How many of `from`'s specifiers are external. */
    ext: (from: string) => rec.external.find((x) => x.fileId === fileId(from))?.count ?? 0,
  };
}

describe('importLanguage', () => {
  it('reads TS/JS, Python, Go, Rust and Java by extension, and nothing else', () => {
    expect(['a.ts', 'a.tsx', 'a.d.ts', 'a.mts', 'a.cts', 'a.js', 'a.jsx', 'a.mjs', 'a.cjs'].map(importLanguage)).toEqual(Array(9).fill('ts'));
    expect(['a.py', 'a.pyi', 'x/a.go', 'src/lib.rs', 'A.java'].map(importLanguage)).toEqual(['python', 'python', 'go', 'rust', 'java']);
    expect(['README.md', 'a.kt', '.ts', 'Makefile', 'a.constructor', 'a.toString', 'go.mod'].map(importLanguage)).toEqual(Array(7).fill(null));
  });
});

describe('comment blanking', () => {
  it('blanks // and /* */ outside strings, across lines, nested for Rust', () => {
    expect(cLikeLines('a // b\n"//" c /* d\n e */ f', '"')).toEqual(['a ', '"//" c ', '  f']);
    expect(cLikeLines('/* a /* b */ c */ d', '"', true)).toEqual(['  d']);
    expect(cLikeLines('/* a /* b */ c */ d', '"', false)).toEqual(['  c */ d']);
    expect(cLikeLines("'/*' x", "'")).toEqual(["'/*' x"]);
  });
  it('blanks # comments and triple-quoted strings for Python', () => {
    expect(pythonLines('a # b\n"#" c\n"""\nimport os\n"""\nd')).toEqual(['a ', '"#" c', '', '', ' ', 'd']);
    expect(pythonLines("x = '''one''' # two")).toEqual(['x =   ']);
  });
});

describe('TS/JS', () => {
  const lib = { 'src/a.ts': '', 'src/b.tsx': '', 'src/c/index.ts': '', 'src/d.js': '', 'src/e.json': '{}', 'src/types.d.ts': '', 'src/shader.glsl': '', 'README.md': '' };

  it('reads every static form: default, named, namespace, type-only, side effect, re-exports, import = require', () => {
    const r = repo({ ...lib, 'src/main.ts': [
      "import a from './a';",
      "import { B } from './b';",
      "import * as c from './c';",
      "import type { T } from './types';",
      "import './e.json';",
      "export * from './d';",
      "export { x } from './a';",
      "export type { Y } from './b';",
      "import d = require('./d');",
    ].join('\n') });
    expect(r.out('src/main.ts')).toEqual(['src/a.ts', 'src/b.tsx', 'src/c/index.ts', 'src/d.js', 'src/e.json', 'src/types.d.ts']);
    expect(r.statements('src/main.ts', 'src/a.ts')).toBe(2); // import and re-export
    expect(r.statements('src/main.ts', 'src/d.js')).toBe(2);
  });

  it('joins a { list over several lines to the line that closes it', () => {
    const r = repo({ ...lib, 'src/main.ts': 'import {\n  one, // a comment\n  two,\n} from "./a";\nimport type {\n  T,\n} from "./b";' });
    expect(r.out('src/main.ts')).toEqual(['src/a.ts', 'src/b.tsx']);
  });

  it('a local export { … } list is no import, and the statement after it is still read', () => {
    const r = repo({ ...lib, 'src/main.ts': 'export {\n  a,\n  b\n}\nimport c from "./c";\nexport {\n  d,\n};' });
    expect(r.out('src/main.ts')).toEqual(['src/c/index.ts']);
    expect(r.ext('src/main.ts')).toBe(0);
  });

  it('reads require() and import() with one string literal anywhere on a code line, never x.require() or a non-literal', () => {
    const r = repo({ ...lib, 'src/main.js': [
      "const a = require('./a');",
      'const b = await import("./b");',
      'const c = import(`./c`);',
      'const d = import(`./${name}`);',
      'const e = require(name);',
      "const f = loader.require('./d');",
      "lazy(() => import('./e.json', { with: { type: 'json' } }));",
    ].join('\n') });
    expect(r.out('src/main.js')).toEqual(['src/a.ts', 'src/b.tsx', 'src/c/index.ts', 'src/e.json']);
    expect(r.ext('src/main.js')).toBe(0); // the non-literal ones aren't specifiers at all
  });

  it('never reads an import inside a comment or a one-line string', () => {
    const r = repo({ ...lib, 'src/main.ts': [
      "// import a from './a';",
      '/*',
      "import b from './b';",
      '*/',
      "/* import './c'; */ const x = 1;",
      "const s = \"import d from './d'\";",
      "const t = 'require(\"./e.json\")'.length; // require('./a')",
      " * import x from './a'",
    ].join('\n') });
    expect(r.out('src/main.ts')).toEqual([]);
    // A string before a real require() on the same line doesn't hide it.
    expect(statementsOf('ts', "const t = 'x(' + require('./a') + \"')\";")).toEqual([{ lang: 'ts', spec: './a' }]);
  });

  it('known limit: a line inside a template literal spanning lines that begins with an import is read', () => {
    const r = repo({ ...lib, 'src/gen.ts': "const code = `\nimport a from './a';\n`;" });
    expect(r.out('src/gen.ts')).toEqual(['src/a.ts']);
  });

  it('resolves relative paths: the ESM .js → .ts twin, extensions, index files, ?query; the first that exists wins', () => {
    const r = repo({ ...lib, 'src/x/main.ts': [
      "import a from '../a.js';",
      "import b from '../b.jsx';",
      "import c from '..';", // src/ has no index: external
      "import c2 from '../c';",
      "import t from '../types.js';",
      "import g from '../shader.glsl?raw';",
      "import d from '../d';",
    ].join('\n') });
    expect(r.out('src/x/main.ts')).toEqual(['src/a.ts', 'src/b.tsx', 'src/c/index.ts', 'src/d.js', 'src/shader.glsl', 'src/types.d.ts']);
    expect(r.ext('src/x/main.ts')).toBe(1);
  });

  it('counts bare specifiers, aliases, absolute paths, unresolved files and paths out of the repo as external, distinct', () => {
    const r = repo({ ...lib, 'src/main.ts': [
      "import React from 'react';",
      "import { useState } from 'react';",
      "import fs from 'node:fs';",
      "import x from '@scope/pkg/sub';",
      "import y from '@/components/y';",
      "import z from '/abs/z';",
      "import w from './missing';",
      "import v from '../../outside';",
      "import 'virtual:commet-palette.css';",
    ].join('\n') });
    expect(r.out('src/main.ts')).toEqual([]);
    expect(r.ext('src/main.ts')).toBe(8); // react once
  });

  it('a file importing itself is no edge', () => {
    const r = repo({ 'src/a.ts': "import { me } from './a';" });
    expect(r.rec.edges).toEqual([]);
    expect(r.ext('src/a.ts')).toBe(0);
  });
});

describe('Python', () => {
  const pkg = {
    'app/__init__.py': '', 'app/models.py': '', 'app/views.py': '', 'app/sub/__init__.py': '', 'app/sub/deep.py': '',
    'ns/mod.py': '', 'tools/run.py': '',
  };

  it('reads import a.b, import a, b as c, from-imports with parentheses or a backslash, *, and indented imports', () => {
    const r = repo({ ...pkg, 'app/main.py': [
      'import app.models',
      'import app.views as v, ns.mod',
      'from app.sub import (',
      '    deep,',
      '    other,  # a name in app/sub/__init__.py',
      ')',
      'from app import \\',
      '    views',
      'from app.models import *',
      'if TYPE_CHECKING:',
      '    from app.sub.deep import Thing',
      'import os; import app.sub',
    ].join('\n') });
    expect(r.out('app/main.py')).toEqual(['app/models.py', 'app/sub/__init__.py', 'app/sub/deep.py', 'app/views.py', 'ns/mod.py']);
    expect(r.ext('app/main.py')).toBe(1); // os
  });

  it('resolves relative imports from the package folder, submodules first, then the module itself', () => {
    const r = repo({ ...pkg, 'app/sub/leaf.py': 'from . import deep\nfrom .. import models\nfrom ..models import User\nfrom . import helper\nfrom ... import nothing' });
    expect(r.out('app/sub/leaf.py')).toEqual(['app/models.py', 'app/sub/__init__.py', 'app/sub/deep.py']);
    expect(r.statements('app/sub/leaf.py', 'app/models.py')).toBe(2);
    expect(r.ext('app/sub/leaf.py')).toBe(1); // `...` leaves the repo
  });

  it('`from . import x` in a package __init__ naming no submodule is no edge to itself', () => {
    const r = repo({ 'pkg/__init__.py': 'from . import version' });
    expect(r.rec.edges).toEqual([]);
  });

  it('resolves an absolute module from exactly one root (the file\'s folder or one above), else it is ambiguous: external', () => {
    const r = repo({ 'src/app/models.py': '', 'src/app/views.py': 'from app.models import User\nimport utils',
      'src/app/utils.py': '', 'utils.py': '', 'tests/test_views.py': 'import app.models' });
    expect(r.out('src/app/views.py')).toEqual(['src/app/models.py']);
    expect(r.ext('src/app/views.py')).toBe(1); // utils: src/app/utils.py and utils.py both match
    expect(r.ext('tests/test_views.py')).toBe(1); // app isn't under tests/ or the root
  });

  it('never reads imports in comments, docstrings or strings, or importlib calls', () => {
    const r = repo({ ...pkg, 'app/main.py': [
      '# import app.models',
      '"""',
      'import app.views',
      '"""',
      "s = 'import app.models'",
      "importlib.import_module('app.views')",
      "__import__('app.models')",
      "x = '''from app import views'''",
    ].join('\n') });
    expect(r.out('app/main.py')).toEqual([]);
    expect(r.ext('app/main.py')).toBe(0);
  });

  it('prefers a package to a module of the same name, as Python does', () => {
    const r = repo({ 'lib/__init__.py': '', 'lib.py': '', 'main.py': 'import lib' });
    expect(r.out('main.py')).toEqual(['lib/__init__.py']);
  });
});

describe('Go', () => {
  const mod = {
    'go.mod': '// the app\nmodule example.com/app\n\ngo 1.22\n',
    'internal/db/db.go': '', 'internal/db/pool.go': '', 'internal/db/db_test.go': '', 'internal/empty/README.md': '',
    'tools/go.mod': 'module "example.com/app/tools"\n', 'tools/gen/gen.go': '',
  };

  it('reads single imports, aliases, blank and dot imports, blocks and raw strings; a package import links to its files', () => {
    const r = repo({ ...mod, 'cmd/main.go': [
      'package main',
      'import "fmt"',
      'import db "example.com/app/internal/db"',
      'import (',
      '  _ "example.com/app/internal/db" // the driver',
      '  . "strings"',
      '  // "example.com/app/internal/empty"',
      '  `example.com/app/internal/empty`',
      '  "os"; "io"',
      ')',
      '/* import "example.com/app/tools/gen" */',
    ].join('\n') });
    expect(r.out('cmd/main.go')).toEqual(['internal/db/db.go', 'internal/db/pool.go']); // never the _test.go
    expect(r.statements('cmd/main.go', 'internal/db/db.go')).toBe(2);
    expect(r.ext('cmd/main.go')).toBe(5); // fmt, strings, os, io, and the folder with no .go files
  });

  it('a path into a nested module, or a file with no go.mod above it, is external', () => {
    const r = repo({ ...mod, 'cmd/x.go': 'import "example.com/app/tools/gen"', 'tools/gen/use.go': 'import "example.com/app/tools/gen"' });
    expect(r.out('cmd/x.go')).toEqual([]);
    expect(r.ext('cmd/x.go')).toBe(1);
    const lone = repo({ 'a/a.go': 'import "x/b"', 'b/b.go': '' });
    expect(lone.ext('a/a.go')).toBe(1);
  });
});

describe('Rust', () => {
  const crate = {
    'Cargo.toml': '[package]\nname = "app"\n', 'src/lib.rs': 'mod a;\npub mod b;\n#[cfg(test)]\nmod tests;\nmod inline { }\nmod gone;',
    'src/a.rs': 'mod c;\nuse self::c::Thing;\nuse c::Other;', 'src/a/c.rs': 'use super::Helper;\nuse super::super::b::Item;\nuse crate::b;',
    'src/b/mod.rs': 'use crate::{\n  a::c::Thing,\n  b::{self, Inner as I},\n};', 'src/tests.rs': '',
    'tests/it.rs': 'mod common;\nuse crate::a;\nuse app::b;', 'tests/common/mod.rs': '',
  };

  it('resolves mod declarations: <stem>.rs then <stem>/mod.rs, beside a crate root or under a module\'s own folder', () => {
    const r = repo(crate);
    expect(r.out('src/lib.rs')).toEqual(['src/a.rs', 'src/b/mod.rs', 'src/tests.rs']);
    expect(r.ext('src/lib.rs')).toBe(1); // mod gone; (an inline mod with a body is no file)
    expect(r.out('tests/it.rs')).toEqual(['tests/common/mod.rs']);
  });

  it('resolves crate::, self::, super:: and a child module first segment to the deepest module file', () => {
    const r = repo(crate);
    expect(r.out('src/a.rs')).toEqual(['src/a/c.rs']);
    expect(r.statements('src/a.rs', 'src/a/c.rs')).toBe(3); // mod c, self::c::Thing, c::Other
    expect(r.out('src/a/c.rs')).toEqual(['src/a.rs', 'src/b/mod.rs']);
    expect(r.out('src/b/mod.rs')).toEqual(['src/a/c.rs']); // `b::{self, …}` is itself
  });

  it('counts other crates, crate:: outside src/ and extern crate as external', () => {
    const r = repo({ ...crate, 'src/main.rs': 'extern crate serde;\nuse std::io::{self, Read};\nuse ::log::info;\nuse serde::Deserialize;' });
    expect(r.out('src/main.rs')).toEqual([]);
    expect(r.ext('src/main.rs')).toBe(5);
    expect(r.ext('tests/it.rs')).toBe(2);
  });

  it('never reads use lines in comments, nested block comments included', () => {
    const r = repo({ ...crate, 'src/a.rs': '// use crate::b;\n/* outer /* inner */\nuse crate::b;\n*/\n/// use crate::b::Item;' });
    expect(r.out('src/a.rs')).toEqual([]);
  });

  it('a module with both <stem>.rs and <stem>/mod.rs is ambiguous: external', () => {
    const r = repo({ 'Cargo.toml': '', 'src/lib.rs': 'mod x;', 'src/x.rs': '', 'src/x/mod.rs': '' });
    expect(r.out('src/lib.rs')).toEqual([]);
    expect(r.ext('src/lib.rs')).toBe(1);
  });

  it('expands use trees', () => {
    expect(useTree('a::{b, c::{d, e as f}, self, *}')?.map((l) => l.path.join('::'))).toEqual(['a::b', 'a::c::d', 'a::c::e', 'a', 'a']);
    expect(useTree('::std::io')).toEqual([{ path: ['std', 'io'], absolute: true }]);
    expect(useTree('a::{b')).toBeNull();
  });
});

describe('Java', () => {
  const src = {
    'core/src/main/java/com/acme/util/Strings.java': '', 'core/src/main/java/com/acme/util/Lists.java': '',
    'a/src/main/java/com/acme/dup/Foo.java': '', 'b/src/main/java/com/acme/dup/Foo.java': '',
  };

  it('resolves a class by its unique path suffix, static and nested names by their class, never a package wildcard', () => {
    const r = repo({ ...src, 'app/src/main/java/com/acme/App.java': [
      'package com.acme;',
      'import com.acme.util.Strings;',
      'import static com.acme.util.Strings.join;',
      'import com.acme.util.Strings.Builder;',
      'import static com.acme.util.Lists.*;',
      'import com.acme.util.*;',
      'import java.util.List;',
      'import com.acme.dup.Foo;',
      '// import com.acme.util.Lists;',
      'import com.acme',
      '    .util.Lists;',
    ].join('\n') });
    expect(r.out('app/src/main/java/com/acme/App.java')).toEqual(['core/src/main/java/com/acme/util/Lists.java', 'core/src/main/java/com/acme/util/Strings.java']);
    expect(r.statements('app/src/main/java/com/acme/App.java', 'core/src/main/java/com/acme/util/Strings.java')).toBe(3);
    expect(r.ext('app/src/main/java/com/acme/App.java')).toBe(3); // the wildcard, java.util.List, the ambiguous Foo
  });
});

describe('importsOf', () => {
  it('lists unread files, counts the read ones, and is sorted and byte-identical across runs', () => {
    const files = { 'b.ts': "import './a';", 'a.ts': "import './b';", 'big.ts': "import './a';", 'doc.md': "import './a';" };
    const r = repo(files, ['big.ts']);
    expect(r.rec.read).toBe(2);
    expect(r.rec.unread).toEqual([{ fileId: fileId('big.ts'), why: 'size' }]);
    expect(r.rec.edges.map((e) => [e.from, e.to])).toEqual([[fileId('a.ts'), fileId('b.ts')], [fileId('b.ts'), fileId('a.ts')]].sort((x, y) => byCodepoint(x[0]!, y[0]!)));
    expect(r.rec.settings).toEqual({ ...IMPORTS });
    expect(canonicalJson(repo(files, ['big.ts']).rec)).toBe(canonicalJson(r.rec));
    expect(canonicalJson(r.rec)).not.toMatch(/\.ts|\.\/a/); // ids and counts only
  });

  it('normalises relative paths and refuses ones that leave the repo', () => {
    expect([normalise('a/b', '../c'), normalise('a', './b/../c'), normalise('', '..'), normalise('a', '../..')]).toEqual(['a/c', 'a/c', null, null]);
  });
});

describe('importsProblem and importView', () => {
  const paths = ['src/a.ts', 'src/b.ts', 'web/c.ts'];
  const ids = paths.map(fileId);
  const files = paths.map((p) => ({ id: fileId(p), path: p })).sort((x, y) => byCodepoint(x.id, y.id));
  const base = (imports?: Imports) => ({
    snapshot: { repo: { head: 'a'.repeat(40) }, imports } as unknown as SnapshotV02,
    files, home: new Map([[ids[0]!, 'd_000000000001'], [ids[1]!, 'd_000000000001'], [ids[2]!, null]]),
  }) as unknown as FogBase;
  const good = importsOf({ files: paths.map((p) => ({ id: fileId(p), path: p })), unread: new Map([['web/c.ts', 'budget' as const]]),
    text: (p) => ({ 'src/a.ts': "import './b'; import 'react';", 'src/b.ts': '' } as Record<string, string>)[p] });

  it('accepts what importsOf records, and refuses damaged records without quoting them', () => {
    expect(importsProblem(good, base(good))).toBeNull();
    const bad: [string, unknown][] = [
      ['not an object', 1],
      ['wrong shape', { ...good, edges: null }],
      ['settings', { ...good, settings: { ...good.settings, version: -1 } }],
      ['edge', { ...good, edges: [{ from: ids[0], to: ids[0], statements: 1 }] }],
      ['edge', { ...good, edges: [{ from: ids[0], to: 'f_ffffffffffff', statements: 1 }] }],
      ['edge', { ...good, edges: [{ from: ids[0], to: ids[1], statements: 0 }] }],
      ['sorted', { ...good, edges: [good.edges[0], good.edges[0]] }],
      ['external', { ...good, external: [{ fileId: ids[0], count: 0 }] }],
      ['unread', { ...good, unread: [{ fileId: 'f_ffffffffffff', why: 'size' }] }],
      ['unread', { ...good, unread: [{ fileId: ids[2], why: 'lost' }] }],
      ['unread', { ...good, unread: [ids[2]] }],
      ['sorted', { ...good, unread: [good.unread[0], good.unread[0]] }],
      ['cover', { ...good, read: 1 }],
    ];
    for (const [why, rec] of bad) expect(importsProblem(rec, base(good)), why).toMatch(/imports? .*(damaged|shape|object|sorted|cover)/);
  });

  it('serves links, external counts and unread files with the path and home of each file they name', () => {
    const v = importView(base(good));
    expect(v).toMatchObject({ schemaVersion: 'imports.1', head: 'a'.repeat(40), needsRescan: false, read: 2, unread: [{ fileId: fileId('web/c.ts'), why: 'budget' }],
      links: [{ from: fileId('src/a.ts'), to: fileId('src/b.ts'), statements: 1 }], external: [{ fileId: fileId('src/a.ts'), count: 1 }] });
    expect(v.files).toEqual(files.map((f) => ({ fileId: f.id, path: f.path, home: f.path.startsWith('src') ? 'd_000000000001' : 'star' })));
  });

  it('says rescan for a snapshot from before #212', () => {
    expect(importView(base(undefined))).toMatchObject({ needsRescan: true, links: [], external: [], unread: [], files: [] });
  });

  it('needs a rescan for a record of another pattern version or other limits, never serving it as current (Qodo 045f6c50)', () => {
    for (const settings of [{ ...good.settings, version: IMPORTS.version + 1 }, { ...good.settings, maxFileBytes: 1 }, { ...good.settings, maxReadBytes: 1 }]) {
      const old = { ...good, settings };
      expect(importsProblem(old, base(old))).toBeNull(); // not damage: another commet's scan
      expect(importView(base(old))).toMatchObject({ needsRescan: true, links: [], external: [], unread: [], files: [] });
    }
  });
});

describe('PR #281 round 1', () => {
  it('resolves a Java import of thousands of segments in linear time, as external (Qodo 99fbd6dd)', () => {
    const name = Array.from({ length: 20_000 }, () => 'a').join('.');
    const t0 = performance.now();
    const r = repo({ 'a.java': '', 'b/a.java': '', 'B.java': `import ${name};` });
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(r.ext('B.java')).toBe(1);
    expect(r.out('B.java')).toEqual([]);
  });

  it('a Rust use tree nested past the depth limit is one external import of its file; the other files keep theirs (Qodo fc2b0f1b)', () => {
    const deep = `use crate::${'a::{'.repeat(50_000)}b${'}'.repeat(50_000)};`;
    const r = repo({ 'Cargo.toml': '', 'src/lib.rs': `mod x;\n${deep}\nuse crate::x::Y;`, 'src/x.rs': '', 'web/a.ts': "import './b';", 'web/b.ts': '' });
    expect(r.out('src/lib.rs')).toEqual(['src/x.rs']);
    expect(r.statements('src/lib.rs', 'src/x.rs')).toBe(2);
    expect(r.ext('src/lib.rs')).toBe(1);
    expect(r.out('web/a.ts')).toEqual(['web/b.ts']);
    expect(useTree(`${'a::{'.repeat(40)}b${'}'.repeat(40)}`)).toBeNull();
    expect(useTree(`${'a::{'.repeat(20)}b${'}'.repeat(20)}`)).toHaveLength(1);
  });

  it('a file that fails is unread ("failed") on its own; every other file keeps its edges (Qodo fc2b0f1b)', () => {
    const files: Record<string, string> = { 'a.ts': "import './b';", 'b.ts': '', 'bad.ts': "import './a';" };
    const rec = importsOf({ files: ['a.ts', 'b.ts', 'bad.ts'].map((p) => ({ id: fileId(p), path: p })), unread: new Map(),
      text: (p) => { if (p === 'bad.ts') throw new RangeError('Maximum call stack size exceeded'); return files[p]; } });
    expect(rec.unread).toEqual([{ fileId: fileId('bad.ts'), why: 'failed' }]);
    expect(rec.read).toBe(2);
    expect(rec.edges).toEqual([{ from: fileId('a.ts'), to: fileId('b.ts'), statements: 1 }]);
  });

  it('never takes a from, require() or import() inside a string or a regex literal; a division is no regex (Qodo 9a8d4c22, befd7748)', () => {
    const r = repo({ 'src/a.ts': '', 'src/b.ts': '', 'src/c.ts': '', 'src/main.ts': [
      'export const msg = "from \'./b\'";',
      "export const re = /require('.\\/b')/;",
      "export const re2 = /import('.\\/b')/g, quote = /'/;",
      "import { x } from './c'; const t = \"from './b'\";",
      "const half = total / 2; const m = await import('./a'); const d = n / 4;",
    ].join('\n') });
    expect(r.out('src/main.ts')).toEqual(['src/a.ts', 'src/c.ts']);
    expect(r.ext('src/main.ts')).toBe(0);
  });

  it('reads a Python import after a `;`, and never splits on a `;` inside a string (Qodo c34ed903, cb14c81d)', () => {
    const r = repo({ 'app/__init__.py': '', 'app/models.py': '', 'app/views.py': '', 'app/main.py': [
      'x = 1; import app.models',
      'import os; s = "x; import app.views; y"',
      "y = 2; from app import (",
      '    views,',
      ')',
    ].join('\n') });
    expect(r.out('app/main.py')).toEqual(['app/models.py', 'app/views.py']);
    expect(r.statements('app/main.py', 'app/views.py')).toBe(1); // the from-import, never the string
    expect(r.ext('app/main.py')).toBe(1); // os
  });

  it('counts self::, super:: and child-module paths inside an inline mod as external, and still resolves crate:: there (Qodo 96c4793c)', () => {
    const r = repo({ 'Cargo.toml': '', 'src/lib.rs': 'mod a;\npub mod b;', 'src/b/mod.rs': '', 'src/a/c.rs': '', 'src/a.rs': [
      'mod c;',
      '#[cfg(test)]',
      'mod tests {',
      '    use super::c::Thing;',
      "    const BRACE: char = '}';",
      '    use self::helpers::H;',
      '    use crate::b::Item;',
      '    mod deep;',
      '}',
      'use c::Other;',
    ].join('\n') });
    expect(r.out('src/a.rs')).toEqual(['src/a/c.rs', 'src/b/mod.rs']);
    expect(r.statements('src/a.rs', 'src/a/c.rs')).toBe(2); // mod c; and the use after the inline mod
    expect(r.ext('src/a.rs')).toBe(3); // super::c::Thing, self::helpers::H and mod deep; inside it
  });
});

describe('#378: long one-line JS (Qodo 78920512)', () => {
  // The code before #378, verbatim: the reference the linear reader must match byte for byte (Rule 3).
  const OLD_REGEX_AFTER = /(?:^|[(,=:[!&|?{};+\-*%<>~^]|\b(?:return|typeof|case|do|else|in|of|void|yield|await|delete|new|throw|instanceof))\s*$/;
  function oldRegexEnd(line: string, at: number, before: string): number {
    const next = line[at + 1];
    if (next === '/' || next === '*' || next === undefined || !OLD_REGEX_AFTER.test(before)) return -1;
    let inClass = false;
    for (let j = at + 1; j < line.length; j++) {
      const ch = line[j];
      if (ch === '\\') j++;
      else if (ch === '[') inClass = true;
      else if (ch === ']') inClass = false;
      else if (ch === '/' && !inClass) return j;
    }
    return -1;
  }
  function oldCLikeLines(text: string, quotes: string, nested = false, regex = false): string[] {
    let depth = 0;
    return text.split('\n').map((l) => (l.endsWith('\r') ? l.slice(0, -1) : l)).map((line) => {
      let out = '';
      let quote: string | null = null;
      for (let i = 0; i < line.length; i++) {
        const c = line[i]!, d = line[i + 1];
        if (depth > 0) {
          if (c === '*' && d === '/') { depth--; i++; if (depth === 0) out += ' '; } else if (nested && c === '/' && d === '*') { depth++; i++; }
          continue;
        }
        if (quote !== null) {
          out += c;
          if (c === '\\' && d !== undefined) { out += d; i++; } else if (c === quote) quote = null;
          continue;
        }
        if (c === '/' && d === '/') break;
        if (c === '/' && d === '*') { depth = 1; i++; continue; }
        const end = regex && c === '/' ? oldRegexEnd(line, i, out) : -1;
        if (end > 0) { out += line.slice(i, end + 1); i = end; continue; }
        if (quotes.includes(c)) quote = c;
        out += c;
      }
      return out;
    });
  }
  function oldCodeMask(line: string, quotes: string, regex = false): boolean[] {
    const mask = new Array<boolean>(line.length).fill(false);
    let quote: string | null = null;
    for (let i = 0; i < line.length; i++) {
      const c = line[i]!;
      if (quote === null) {
        const end = regex && c === '/' ? oldRegexEnd(line, i, line.slice(0, i)) : -1;
        if (end > 0) { mask.fill(true, i, end + 1); i = end; continue; }
        if (quotes.includes(c)) { quote = c; mask[i] = true; }
        continue;
      }
      mask[i] = true;
      if (c === '\\') { if (i + 1 < line.length) mask[++i] = true; } else if (c === quote) quote = null;
    }
    return mask;
  }

  it('reads a 1 MB one-line file in bounded time, whatever its slashes', () => {
    const MB = 1 << 20;
    // Divisions, closed regex literals, regex openers never closed (an open class), keywords and comments before slashes.
    for (const unit of ['a=b/c;', 'x=/a/;', '=/[', '(/ ', 'return /**/ /\\/ ', "s='/';t=`/`;", 'x / 2 ; y = /[/]/g ;']) {
      const line = unit.repeat(Math.ceil(MB / unit.length)).slice(0, MB);
      const t0 = performance.now();
      expect(statementsOf('ts', `${line}\nimport './a';`)).toEqual([{ lang: 'ts', spec: './a' }]);
      expect(performance.now() - t0, unit).toBeLessThan(10_000);
    }
  });

  it('is byte-identical to the reader before it on seeded random lines (Rule 3)', () => {
    const rand = prng(378);
    const TOKENS = ['/', '/', '/', '/', '*', '[', ']', '\\', "'", '"', '`', '(', ')', '=', ';', ',', '+', '}', '{', '<', '!', '.', ' ', ' ', '\t',
      '\u00a0', '\u2028', '\ufeff', '\u3000', '\x0b', 'a', 'x', '_', '1', '$', '\u00e9', '\u{1f600}', 'return', 'typeof', 'in', 'of', 'instanceof',
      'xinstanceof', 'ainstanceofb', 'return_', '$return', 'do', 'undo', 'await', 'case', 'new', 'abcdefghijkreturn', '\n', '\r\n', '/*', '*/', '//',
      "'x'", '"y"', '`z`', '/a/', '/[/]/', 'a/b', '\\/'];
    for (let n = 0; n < 5000; n++) {
      const text = Array.from({ length: rand.int(60) }, () => rand.pick(TOKENS)).join('');
      for (const [quotes, nested, regex] of [['\'"`', false, true], ['\'"`', false, false], ['"', true, false]] as const) {
        const lines = cLikeLines(text, quotes, nested, regex);
        expect(lines, JSON.stringify(text)).toEqual(oldCLikeLines(text, quotes, nested, regex));
        for (const line of [...lines, ...text.split('\n')]) expect(codeMask(line, quotes, regex), JSON.stringify(line)).toEqual(oldCodeMask(line, quotes, regex));
      }
    }
  });
});
