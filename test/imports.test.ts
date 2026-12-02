// #212 (U14): the import pattern sets and their resolution, per language, against small in-memory repos:
// every form the contract reads, the adversarial lines it must not (imports inside comments and strings),
// multi-line statements, and each resolution rule, external and ambiguous cases included
// (docs/contracts/phase2.md "Imports"). Pure: no git, no disk.
import { describe, expect, it } from 'vitest';
import { byCodepoint, canonicalJson } from '../src/core/canonical-json.js';
import { IMPORTS, importLanguage } from '../src/core/contract/imports.js';
import type { FogBase } from '../src/core/fog/index.js';
import { fileId } from '../src/core/hash.js';
import { cLikeLines, importsOf, importsProblem, importView, normalise, pythonLines, statementsOf, useTree } from '../src/core/imports/index.js';
import type { Imports, SnapshotV02 } from '../src/core/snapshot/types.js';

/** importsOf over a repo of `files` (path → text), with lookups by path. */
function repo(files: Record<string, string>, unread: string[] = []) {
  const paths = Object.keys(files).sort(byCodepoint);
  const rec = importsOf({ files: paths.map((p) => ({ id: fileId(p), path: p })), text: (p) => files[p], unread: new Set(unread) });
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
    expect(r.rec.unread).toEqual([fileId('big.ts')]);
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
  const good = importsOf({ files: paths.map((p) => ({ id: fileId(p), path: p })), unread: new Set(['web/c.ts']),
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
      ['unread', { ...good, unread: ['f_ffffffffffff'] }],
      ['sorted', { ...good, unread: [ids[2], ids[2]] }],
    ];
    for (const [why, rec] of bad) expect(importsProblem(rec, base(good)), why).toMatch(/imports? .*(damaged|shape|object|sorted)/);
  });

  it('serves links, external counts and unread files with the path and home of each file they name', () => {
    const v = importView(base(good));
    expect(v).toMatchObject({ schemaVersion: 'imports.1', head: 'a'.repeat(40), needsRescan: false, read: 2, unread: [fileId('web/c.ts')],
      links: [{ from: fileId('src/a.ts'), to: fileId('src/b.ts'), statements: 1 }], external: [{ fileId: fileId('src/a.ts'), count: 1 }] });
    expect(v.files).toEqual(files.map((f) => ({ fileId: f.id, path: f.path, home: f.path.startsWith('src') ? 'd_000000000001' : 'star' })));
  });

  it('says rescan for a snapshot from before #212', () => {
    expect(importView(base(undefined))).toMatchObject({ needsRescan: true, links: [], external: [], unread: [], files: [] });
  });
});
