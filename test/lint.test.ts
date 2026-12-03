import { readFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import { expect, it } from 'vitest';

const root = new URL('..', import.meta.url).pathname;
const eslint = new ESLint({ cwd: root });
const errors = async (code: string, filePath: string) =>
  (await eslint.lintText(code, { filePath }))[0]!.messages.map((m) => m.ruleId);

it('bans clocks and unseeded randomness in pipeline code', async () => {
  expect(await errors('export const r = Math.random();\n', 'src/core/x.ts')).toContain('no-restricted-properties');
  expect(await errors('export const t = Date.now();\n', 'src/core/x.ts')).toContain('no-restricted-properties');
  expect(await errors('export const t = Date.now();\n', 'src/attrib/x.ts')).toContain('no-restricted-properties');
  expect(await errors('export const d = new Date();\n', 'src/scan/x.ts')).toContain('no-restricted-syntax');
  expect(await errors("export const s = ['b', 'a'].sort((a, b) => a.localeCompare(b));\n", 'src/core/x.ts')).toContain('no-restricted-syntax');
});

it('keeps src/core isomorphic', async () => {
  expect(await errors("import { readFileSync } from 'node:fs';\nexport const f = readFileSync;\n", 'src/core/x.ts')).toContain('no-restricted-imports');
  expect(await errors("import { scan } from '../scan/index.js';\nexport const s = scan;\n", 'src/core/x.ts')).toContain('no-restricted-imports');
});

it('allows clocks outside the pipeline (CLI)', async () => {
  expect(await errors('export const t = Date.now();\n', 'src/cli/x.ts')).toEqual([]);
});

it('bans clocks and unseeded randomness in the web view (#30)', async () => {
  expect(await errors('export const r = Math.random();\n', 'web/src/render/x.ts')).toContain('no-restricted-properties');
  expect(await errors('export const t = performance.now();\n', 'web/src/view.ts')).toContain('no-restricted-properties');
  expect(await errors("import * as THREE from 'three';\nexport const c = new THREE.Clock();\n", 'web/src/render/x.ts')).toContain('no-restricted-syntax');
});

it('lets only web/src/loop.ts read display time (#30)', async () => {
  const raf = 'export const h = requestAnimationFrame(() => {});\n';
  expect(await errors(raf, 'web/src/view.ts')).toContain('no-restricted-globals');
  expect(await errors('export const h = window.requestAnimationFrame(() => {});\n', 'web/src/view.ts')).toContain('no-restricted-properties');
  expect(await errors(raf, 'web/src/loop.ts')).toEqual([]);
  expect(await errors('export const r = Math.random();\n', 'web/src/loop.ts')).toContain('no-restricted-properties');
});

/** Every module that parses git output (#142): the scanner, attribution, and the rest of src/** and factory/**. */
const GIT_PARSERS = ['src/scan/x.ts', 'src/attrib/x.ts', 'src/attrib/parsers/x.ts', 'src/cli/x.ts', 'src/state/x.ts', 'src/agent/x.ts',
  'src/hooks/x.ts', 'src/server/x.ts', 'src/core/x.ts', 'src/x.ts', 'factory/x.ts', 'factory/runner.ts'];

it('bans U+0001 framing of git output in every module that parses it (AGENTS.md Rule 7, #24, #142)', async () => {
  // The planted literals: the old windowCommits format and split, then each other way to write U+0001.
  const planted = [
    "export const f = ['log', '--numstat', '-z', '--format=%x01%H'];\n",
    "export const s = (out: string) => out.split('\\x01');\n",
    "export const s = '\\u0001';\n",
    "export const s = '\\u{1}';\n",
    "export const s = 'a\u0001b';\n",
    'export const f = (h: string) => `--format=%x01${h}`;\n',
    'export const s = `\\x01`;\n',
    'export const r = /\\x01/;\n',
    'export const r = /[\\u0001]/;\n',
    'export const r = /\\cA/;\n',
  ];
  for (const code of planted) {
    for (const file of GIT_PARSERS) expect(await errors(code, file), `${file}: ${code}`).toContain('no-restricted-syntax');
  }
  // NUL framing passes, and the determinism selectors still apply alongside.
  for (const file of GIT_PARSERS) {
    expect(await errors("export const f = ['log', '-z', '--format=%x00%H'];\nexport const s = (o: string) => o.split('\\0');\n", file), file).toEqual([]);
  }
  expect(await errors("export const s = ['b', 'a'].sort((a, b) => a.localeCompare(b));\n", 'src/attrib/x.ts')).toContain('no-restricted-syntax');
  expect(await errors('export const d = new Date();\n', 'src/scan/x.ts')).toContain('no-restricted-syntax');
  expect(await errors('export const d = new Date();\n', 'src/cli/x.ts')).toEqual([]);
  // Outside the code that parses git output (tests, the web view), U+0001 is not a git framing byte.
  for (const file of ['test/x.test.ts', 'web/src/x.ts']) expect(await errors("export const s = '\\x01';\n", file), file).toEqual([]);
});

it('requires -z on every git call that lists paths (AGENTS.md Rule 7, #142)', async () => {
  const listings = [
    "export const a = ['log', '--name-only', 'HEAD'];\n",
    "export const a = ['diff', '--name-status', 'a', 'b'];\n",
    "export const a = ['log', '--numstat', '--format=%H'];\n",
    "export const a = ['diff-tree', '-r', '--raw', 'HEAD'];\n",
    "export const a = ['ls-tree', '-r', 'HEAD'];\n",
    "export const a = ['ls-files', '--error-unmatch', '--', 'x'];\n",
    "export const a = ['grep', '-I', '-e', 'TODO'];\n",
    "export const a = (h: string) => ['--literal-pathspecs', 'diff', '--name-only', `${h}...HEAD`];\n",
  ];
  for (const code of listings) {
    // factory/runner.ts included: its verify() reads `diff --name-only -z` since #420, so it has no exemption.
    for (const file of GIT_PARSERS) expect(await errors(code, file), `${file}: ${code}`).toContain('no-restricted-syntax');
    // The same call with -z (or --null) in its argv passes.
    for (const z of ["'-z'", "'--null'"]) expect(await errors(code.replace('];', `, ${z}];`), 'src/cli/x.ts'), `${z}: ${code}`).toEqual([]);
    // Tests are out of scope.
    expect(await errors(code, 'test/x.test.ts'), code).toEqual([]);
  }
  // A call whose output lists no paths needs no -z.
  expect(await errors("export const a = ['rev-parse', '--verify', 'HEAD'];\nexport const b = ['log', '-p', '--format=%H'];\n", 'src/scan/x.ts')).toEqual([]);
  // Nor does a Qodo CLI read (factory/wisdom.ts's `qodo read codebase grep`): git has no `read` command, and its output is JSON.
  for (const file of ['factory/x.ts', 'factory/wisdom.ts']) {
    expect(await errors("export const a = ['read', 'codebase', 'grep', '--pattern', 'x', '--json'];\n", file), file).toEqual([]);
  }
});

it('keeps state-file writes in src/state (AGENTS.md Rule 10, #126)', async () => {
  // Only this ban's own reports: test/** has its own no-restricted-imports (mkdtemp, #53).
  const restricted = async (code: string, filePath: string) => (await eslint.lintText(code, { filePath }))[0]!.messages
    .filter((m) => m.message.includes('AGENTS.md Rule 10')).map((m) => m.ruleId);
  const writes = [
    ...['writeFileSync', 'appendFileSync', 'renameSync', 'unlinkSync', 'mkdirSync', 'rmSync', 'rmdirSync', 'copyFileSync', 'symlinkSync',
      'chmodSync', 'truncateSync', 'writeSync', 'createWriteStream', 'promises'].map((name) => `import { ${name} } from 'node:fs';\nexport const f = ${name};\n`),
    ...['writeFile', 'rename', 'unlink', 'mkdir', 'rm', 'cp', 'chmod'].map((name) => `import { ${name} } from 'fs/promises';\nexport const f = ${name};\n`),
    "import { writeFileSync as put } from 'fs';\nexport const f = put;\n",
    "import * as fs from 'node:fs';\nexport const f = fs.readFileSync;\n",
    "import fs from 'node:fs';\nexport const f = fs.readFileSync;\n",
    "import { open } from 'node:fs/promises';\nexport const f = (p: string) => open(p, 'w');\n",
    "import { openSync } from 'node:fs';\nexport const f = (p: string) => openSync(p, 'a+');\n",
    "import { openSync } from 'node:fs';\nexport const f = (p: string) => openSync(p, 'r+');\n",
    "import { constants, openSync } from 'node:fs';\nexport const f = (p: string) => openSync(p, constants.O_WRONLY | constants.O_CREAT);\n",
    "import { constants } from 'node:fs';\nexport const flags = constants.O_RDWR;\n",
    "export const f = () => import('node:fs');\n",
    "export const f = () => import('fs/promises');\n",
    "// eslint-disable-next-line @typescript-eslint/no-require-imports\nexport const fs = require('fs');\n",
  ];
  for (const code of writes) {
    for (const file of ['src/cli/x.ts', 'src/hooks/x.ts', 'src/scan/x.ts', 'src/attrib/parsers/x.ts', 'src/agent/x.ts', 'src/server/x.ts', 'src/x.ts']) {
      expect(await restricted(code, file), `${file}: ${code}`).not.toEqual([]);
    }
    // src/state holds the guarded helpers; tests and the agent runner keep their own (Rule 10's "Applies to").
    for (const file of ['src/state/x.ts', 'test/x.test.ts', 'factory/x.ts']) expect(await restricted(code, file), `${file}: ${code}`).toEqual([]);
  }
  // Reads stay allowed outside src/state: this ban is on writes only.
  const reads = [
    "import { lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';\nexport const f = [lstatSync, readFileSync, realpathSync, statSync];\n",
    "import { open, readFile } from 'node:fs/promises';\nexport const f = (p: string) => [open(p, 'r'), open(p), readFile(p)];\n",
    "import { constants, openSync } from 'node:fs';\nexport const f = (p: string) => openSync(p, constants.O_RDONLY | constants.O_NOFOLLOW);\n",
  ];
  for (const code of reads) expect(await restricted(code, 'src/cli/x.ts'), code).toEqual([]);
  // src/core stays isomorphic: any fs import is refused there by its own rule.
  expect(await errors("import { readFileSync } from 'node:fs';\nexport const f = readFileSync;\n", 'src/core/x.ts')).toContain('no-restricted-imports');
});

it('makes tests take temp dirs from tempDir(), which removes them (#53)', async () => {
  for (const code of ["import { mkdtempSync } from 'node:fs';\nexport const d = mkdtempSync('x');\n",
    "import { mkdtemp } from 'fs/promises';\nexport const d = mkdtemp('x');\n"]) {
    for (const file of ['test/x.test.ts', 'test/fixtures/x.ts', 'test/factory/x.ts']) expect(await errors(code, file), `${file}: ${code}`).toContain('no-restricted-imports');
  }
  expect(await errors("import { mkdtempSync } from 'node:fs';\nexport const d = mkdtempSync('x');\n", 'test/fixtures/tmp.ts')).toEqual([]);
  expect(await errors("import { mkdirSync } from 'node:fs';\nexport const d = mkdirSync('x');\n", 'test/x.test.ts')).toEqual([]);
});

it('passes the fixed windowCommits (#24), and every git parser and state writer as they stand (#142, #126)', async () => {
  const file = 'src/scan/repo.ts';
  expect(await errors(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), file)).toEqual([]);
  const results = await eslint.lintFiles(['src/**/*.ts', 'factory/**/*.ts']);
  expect(results.length).toBeGreaterThan(0);
  expect(results.flatMap((r) => r.messages.map((m) => `${r.filePath.slice(root.length)}: ${m.ruleId}`))).toEqual([]);
});
