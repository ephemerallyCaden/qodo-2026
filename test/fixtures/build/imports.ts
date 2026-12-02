// A scripted repo for #212's import scan (fixed identity and date, so its SHAs are the same every run): a
// little of each language with internal and external imports, a file over the 1 MiB read limit, an
// excluded folder, and a TS file whose name holds U+0001, a newline and a tab (AGENTS.md Rule 7).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gitIn, SELF } from './basic.js';
import { realTempDir } from '../tmp.js';

export interface ImportsRepo { dir: string; head: string }

/** The repo's files at HEAD (path → text). */
export const IMPORT_FILES: Readonly<Record<string, string>> = {
  'web/src/main.ts': "import { View } from './view.js';\nimport * as three from 'three';\nimport './style.css';\nconst lazy = () => import('./lazy');\n",
  'web/src/view.ts': "import type { Model } from './model/index.js';\nexport class View {}\n",
  'web/src/model/index.ts': "// import { View } from '../view.js';\nexport type Model = { n: number };\n",
  'web/src/lazy.tsx': 'export default 1;\n',
  'web/src/style.css': 'body {}\n',
  'web/src/big.ts': `import './view.js';\n${'// filler\n'.repeat(110_000)}`,
  'web/src/node_modules/dep/index.js': "require('../../view.js');\n",
  'web/src/odd\u0001\n\tname.ts': "import { View } from './view.js';\n",
  'py/app/__init__.py': '',
  'py/app/models.py': 'import os\n',
  'py/app/views.py': 'from . import models\nfrom .models import User\n"""\nimport app.views\n"""\n',
  'go.mod': 'module example.com/shop\n',
  'cmd/shop/main.go': 'package main\n\nimport (\n\t"fmt"\n\t"example.com/shop/internal/cart"\n)\n',
  'internal/cart/cart.go': 'package cart\n',
  'internal/cart/cart_test.go': 'package cart\n',
  'Cargo.toml': '[package]\nname = "shop"\n',
  'src/lib.rs': 'mod pricing;\nuse crate::pricing::Price;\nuse serde::Serialize;\n',
  'src/pricing.rs': 'use super::*;\n',
  'java/com/shop/App.java': 'package com.shop;\nimport com.shop.util.Money;\nimport java.util.List;\n',
  'java/com/shop/util/Money.java': 'package com.shop.util;\n',
  'README.md': "import nothing from './web/src/view.js';\n",
};

export async function buildImportsRepo(): Promise<ImportsRepo> {
  const dir = realTempDir('commet-imports-');
  const git = gitIn(dir);
  await git(['init', '-q', '-b', 'main']);
  for (const [k, v] of [['user.name', SELF.name], ['user.email', SELF.email], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) await git(['config', k!, v!]);
  for (const [p, text] of Object.entries(IMPORT_FILES)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), text);
  }
  const date = '2026-10-01T10:00:00Z';
  await git(['add', '-A']);
  await git(['commit', '-q', '-m', 'shop'], { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date });
  return { dir, head: await git(['rev-parse', 'HEAD']) };
}
