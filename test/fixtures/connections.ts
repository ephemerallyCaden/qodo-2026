// #212: an import view and a co-change view over the mini layout's planets, for the connections panel's
// model and DOM tests. The focused file `src/core/fog.ts` is imported by 11 files (8 shown, then "+3
// more"), imports 2 and 3 external specifiers, and changes together with one file it has no import with.
import type { CoChangeView } from '../../src/core/contract/cochange.js';
import type { ImportView } from '../../src/core/contract/imports.js';
import type { DirId, FileId } from '../../src/core/snapshot/types.js';
import { miniLayout } from './contract/mini.js';

const [SRC, WEB, DOCS] = miniLayout.planets.map((p) => p.dirId) as [DirId, DirId, DirId];
export const HOMES = { SRC, WEB, DOCS } as const;
export const HEAD = miniLayout.source.head;

const id = (n: number): FileId => `f_${(0xc000 + n).toString(16).padStart(12, '0')}`;
/** mini's settlements, moon and moonlet, so following a row lands on a real place. */
export const FOG = { fileId: 'f_00000000000a', path: 'src/core/fog.ts', home: SRC } as const;
export const TERRITORY = { fileId: 'f_00000000000b', path: 'src/core/territory.ts', home: SRC } as const;
export const VIEW = { fileId: 'f_00000000000d', path: 'web/model/view.ts', home: WEB } as const;
export const TEST = { fileId: 'f_0000000000a1', path: 'test/fog.test.ts', home: SRC } as const;
export const README = { fileId: 'f_000000000001' as FileId, path: 'README.md', home: 'star' as const };
/** Importers of fog.ts with no co-change: web/a00.ts … web/a09.ts (10 files). */
export const IMPORTERS = Array.from({ length: 10 }, (_, i) => ({ fileId: id(16 + i), path: `web/a${String(i).padStart(2, '0')}.ts`, home: WEB }));

export const IMPORTS: ImportView = {
  schemaVersion: 'imports.1', head: HEAD, needsRescan: false, read: 14, unread: [],
  links: [
    { from: VIEW.fileId, to: FOG.fileId, statements: 2 },
    ...IMPORTERS.map((f) => ({ from: f.fileId, to: FOG.fileId, statements: 1 })),
    { from: FOG.fileId, to: TERRITORY.fileId, statements: 1 },
    { from: FOG.fileId, to: README.fileId, statements: 1 },
  ],
  external: [{ fileId: FOG.fileId, count: 3 }],
  files: [FOG, VIEW, TERRITORY, README, ...IMPORTERS],
};

export const COCHANGE: CoChangeView = {
  schemaVersion: 'cochange.1', head: HEAD, needsRescan: false, dismissed: 0, flags: [],
  links: [
    { a: FOG.fileId, b: VIEW.fileId, strengthMilli: 880 },
    { a: FOG.fileId, b: TERRITORY.fileId, strengthMilli: 200 },
    { a: FOG.fileId, b: TEST.fileId, strengthMilli: 350 },
  ],
  files: [FOG, VIEW, TERRITORY, TEST],
};

export const homeName = (h: string) => (h === 'star' ? 'the star' : miniLayout.planets.find((p) => p.dirId === h)?.path ?? h);
