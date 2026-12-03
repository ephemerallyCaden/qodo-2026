// Issue #71: content roots. The planet rule shared by layout and fog, the guess, roots as typed,
// choosing them (flags, the saved answer, the prompt with the terminal injected) and the scan's output.
import { execFileSync } from 'node:child_process';
import { chmodSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { beforeAll, describe, expect, it } from 'vitest';
import { chooseRoots, terminalAsk, type Ask, type RootFlags } from '../src/cli/roots.js';
import type { LayoutV1 } from '../src/core/contract/layout.js';
import { CommetError, EXIT } from '../src/core/errors.js';
import { foldersOf, guessRoot, normalizeRoot, parseRoots } from '../src/core/roots.js';
import { folderHome, planetHome } from '../src/core/structure.js';
import { readFog, readScanPair } from '../src/state/chart.js';
import { cli, scripted } from './fixtures/cli.js';
import { miniRepo, type MiniRepo } from './fixtures/mini.js';
import { realTempDir } from './fixtures/tmp.js';


describe('#71 C6 and A1: which planet a file is on', () => {
  const content = (path: string, depth: number) => ({ path, depth, zone: 'content' });
  const outer = (path: string) => ({ path, depth: 1, zone: 'outer' });
  it.each([
    // path, roots, home
    ['src/core/a.ts', [], outer('src')],
    ['src/core/a.ts', ['src'], content('src/core', 2)],
    ['src/core/deep/a.ts', ['src'], content('src/core', 2)],
    ['src/cli.ts', ['src'], null], // A1: directly inside a root, a moonlet of the star
    ['README.md', ['src'], null],
    ['docs/guide/x.md', ['src'], outer('docs')],
    ['src/core/a.test.ts', ['src'], null], // a test rides as a moon
    ['src/core/__fixtures__/x.json', ['src'], null], // test data is counted on the star
    ['packages/p/x.ts', ['packages', 'src'], content('packages/p', 2)],
    ['apps/web/src/a/x.ts', ['apps/web/src'], content('apps/web/src/a', 4)],
    ['apps/web/src/x.ts', ['apps/web/src'], null],
    ['apps/web/x.ts', ['apps/web/src'], outer('apps')], // beside a nested root, its top-level folder is an outer planet
    ['srcx/a/b.ts', ['src'], outer('srcx')], // a prefix of a name isn't inside it
  ] as const)('%s with roots %j', (path, roots, home) => {
    expect(planetHome(path, roots)).toEqual(home);
  });

  it('a root itself and the repo root hold no planet; a folder under a root names its subfolder', () => {
    expect([folderHome('src', ['src']), folderHome('', ['src']), folderHome('src/core/x', ['src'])])
      .toEqual([null, null, content('src/core', 2)]);
  });
});

describe('#71 C1: the guess', () => {
  const f = (path: string, loc: number) => ({ path, loc });

  it('is the top-level folder with the largest share of code, tests and test data left out', () => {
    expect(guessRoot([f('src/a/x.ts', 70), f('src/b/y.ts', 10), f('web/z.ts', 20), f('README.md', 0),
      f('test/big.test.ts', 900), f('tests/fixtures/huge.json', 900), f('src/a/x.test.ts', 900)])).toEqual({ root: 'src', sharePct: 80 });
  });

  it('is offered only for a folder with two or more subfolders holding code', () => {
    expect(guessRoot([f('src/a/x.ts', 70), f('src/b/x.test.ts', 10), f('src/y.ts', 5), f('web/z.ts', 20)])).toBeNull();
    expect(guessRoot([f('src/a/x.ts', 1), f('src/b/y.ts', 1)])).toEqual({ root: 'src', sharePct: 100 });
  });

  it('rounds the share down, breaks ties by codepoint, and needs some code', () => {
    expect(guessRoot([f('b/x/1.ts', 1), f('b/y/1.ts', 1), f('a/x/1.ts', 1), f('a/y/1.ts', 1), f('c.ts', 2)])).toEqual({ root: 'a', sharePct: 33 });
    expect(guessRoot([f('test/a.test.ts', 10)])).toBeNull();
    expect(guessRoot([])).toBeNull();
  });
});

describe('#71 C4 and C10: roots as typed', () => {
  it('spelling is normalised: ./src/ is src', () => {
    expect(['src', './src/', 'src//', '././a/b'].map(normalizeRoot)).toEqual([{ root: 'src' }, { root: 'src' }, { root: 'src' }, { root: 'a/b' }]);
  });

  it('absolute, home, drive and escaping paths are refused without being echoed', () => {
    for (const bad of [`${homedir()}/src`, '/etc', '~/src', 'C:\\src', 'c:/src', '\\\\host\\share', '..', 'a/../b', 'a//b', '.', '']) {
      const r = normalizeRoot(bad);
      expect('error' in r, bad).toBe(true);
      if ('error' in r && bad.length > 2) expect(r.error.includes(bad), bad).toBe(false);
    }
  });

  it('roots must be folders at HEAD, are sorted without repeats, and never nest', () => {
    const folders = new Set(['src', 'src/core', 'web', 'packages']);
    expect(parseRoots(['web', 'src/', 'web', 'packages'], folders)).toEqual({ roots: ['packages', 'src', 'web'] });
    expect(parseRoots(['lib'], folders)).toEqual({ error: 'no folder "lib" at HEAD' });
    expect(parseRoots(['src/core', 'src'], folders)).toEqual({ error: 'roots can\'t nest: "src/core" is inside "src"' });
    expect(parseRoots([], folders)).toEqual({ roots: [] });
  });
});

// src holds 13 of the 16 lines of code (81%) and has two subfolders with code.
const FILES = [['src/core/a.ts', 5], ['src/scan/b.ts', 5], ['src/cli.ts', 3], ['web/w.ts', 2], ['docs/d.md', 1], ['test/a.test.ts', 9]]
  .map(([path, loc]) => ({ path: path as string, loc: loc as number }));
const QUESTION = 'Use src as the system root? [Y/n/other] ';
const head = (files: { path: string; loc: number }[], commonDir: string) => ({ commonDir, repoId: 'test-repo', files, folders: foldersOf(files.map((f) => f.path)) });

/** chooseRoots on FILES in a fresh state dir: what it returned, printed and saved. */
async function choose(flags: RootFlags, ask?: Ask, saved?: string) {
  const common = realTempDir('commet-roots-');
  if (saved !== undefined) {
    mkdirSync(join(common, 'commet'), { mode: 0o700 });
    writeFileSync(join(common, 'commet/config.json'), saved, { mode: 0o600 });
  }
  let out = '';
  const roots = await chooseRoots(flags, head(FILES, common), (t) => (out += t), ask);
  const file = join(common, 'commet/config.json');
  let config: string | null = null;
  try {
    config = readFileSync(file, 'utf8');
    expect(statSync(file).mode & 0o777).toBe(0o600);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
  // Exactly one line says which roots, whatever happened (C3).
  expect(out.split('\n').filter((l) => l.startsWith('roots: '))).toHaveLength(1);
  return { roots, out, config: config === null ? null : JSON.parse(config) as unknown, common };
}
const DEFAULT: RootFlags = { kind: 'default' };

describe('#71 C2: the prompt (terminal injected)', () => {
  it('suggests the guess with its share; Enter or y takes it, and the answer is saved', async () => {
    for (const answer of ['', 'y', 'YES ']) {
      const ask = scripted([answer]);
      const r = await choose(DEFAULT, ask);
      expect(ask.asked).toEqual([QUESTION]);
      expect(r.out).toContain('src holds 81% of the code.\n');
      expect([r.roots, r.config]).toEqual([['src'], { roots: ['src'] }]);
      expect(r.out).toContain('roots: src (saved; change with --root <dir>, --no-root or `commet scan --ask`)');
    }
  });

  it('n means no root (#18\'s mapping), saved', async () => {
    const r = await choose(DEFAULT, scripted(['n']));
    expect([r.roots, r.config]).toEqual([[], { roots: [] }]);
  });

  it('"other" takes space-separated folders, each checked; a bad answer is explained and asked again', async () => {
    const ask = scripted(['other', 'web  nope', 'web src/']);
    const r = await choose(DEFAULT, ask);
    expect(ask.asked).toEqual([QUESTION, expect.stringMatching(/^Folders to use as system roots/), expect.stringMatching(/^Folders/)]);
    expect(r.out).toContain('no folder "nope" at HEAD\n');
    expect([r.roots, r.config]).toEqual([['src', 'web'], { roots: ['src', 'web'] }]);
    const direct = scripted(['/etc', 'web']);
    expect((await choose(DEFAULT, direct)).roots).toEqual(['web']);
    expect(direct.asked).toEqual([QUESTION, QUESTION]);
  });

  it('the end of input answers nothing: the guess is used and not saved', async () => {
    const r = await choose(DEFAULT, scripted([]));
    expect([r.roots, r.config]).toEqual([['src'], null]);
  });

  it('a saved answer is used without asking; --ask asks again', async () => {
    const quiet = scripted(['n']);
    const saved = await choose(DEFAULT, quiet, '{"roots":["web"]}');
    expect([quiet.asked, saved.roots]).toEqual([[], ['web']]);
    expect(saved.out).toBe('roots: web (saved; change with --root <dir>, --no-root or `commet scan --ask`)\n');
    const again = await choose({ kind: 'ask' }, scripted(['y']), '{"roots":["web"]}');
    expect([again.roots, again.config]).toEqual([['src'], { roots: ['src'] }]);
    // Asked again but not answered: the saved answer stands.
    expect((await choose({ kind: 'ask' }, scripted([]), '{"roots":["web"]}')).roots).toEqual(['web']);
  });

  it('with no folder to suggest, nothing is asked unless --ask', async () => {
    const common = realTempDir('commet-roots-');
    const files = [{ path: 'src/a/x.ts', loc: 1 }, { path: 'web/w.ts', loc: 1 }];
    const quiet = scripted(['web']);
    let out = '';
    expect(await chooseRoots(DEFAULT, head(files, common), (t) => (out += t), quiet)).toEqual([]);
    expect([quiet.asked, out]).toEqual([[], 'roots: none (no main folder to suggest; set one with --root <dir>)\n']);
    const asked = scripted(['src']);
    expect(await chooseRoots({ kind: 'ask' }, head(files, common), () => undefined, asked)).toEqual(['src']);
    expect(asked.asked).toEqual([expect.stringMatching(/^Folders to use as system roots/)]);
  });
});

describe('#71 C3: no terminal, no question', () => {
  it('uses the guess, unsaved, and says how to confirm or change it', async () => {
    const r = await choose(DEFAULT);
    expect([r.roots, r.config]).toEqual([['src'], null]);
    expect(r.out).toBe('roots: src (guessed: src holds 81% of the code; not saved: confirm with `commet scan --ask` in a terminal, '
      + 'or pass --root <dir> or --no-root)\n');
  });

  it('uses the saved answer; --ask without a terminal says it could not ask', async () => {
    expect((await choose(DEFAULT, undefined, '{"roots":["web"]}')).roots).toEqual(['web']);
    const r = await choose({ kind: 'ask' }, undefined, '{"roots":["web"]}');
    expect(r.out).toMatch(/^roots: web \(not asked: no terminal; saved;/);
    expect((await choose({ kind: 'ask' })).out).toMatch(/^roots: src \(not asked: no terminal; guessed:/);
  });

  it('a saved root that is no longer a folder is left out, and said so', async () => {
    const r = await choose(DEFAULT, undefined, '{"roots":["gone","web"]}');
    expect(r.roots).toEqual(['web']);
    expect(r.out).toContain('roots: web (saved; gone no longer a folder at HEAD, left out;');
  });

  it('only a real TTY on both stdin and stdout can be asked', async () => {
    const tty = () => Object.assign(new PassThrough(), { isTTY: true });
    expect(terminalAsk(new PassThrough(), tty())).toBeUndefined();
    expect(terminalAsk(tty(), new PassThrough())).toBeUndefined();
    expect(terminalAsk(Object.assign(new PassThrough(), { isTTY: false }), tty())).toBeUndefined();
    const [input, output] = [tty(), tty()];
    const ask = terminalAsk(input, output)!;
    const answer = ask(QUESTION);
    input.write('other\n');
    expect(await answer).toBe('other');
    const ended = ask(QUESTION);
    input.end();
    expect(await ended).toBeNull();
  });
});

describe('#71 C4 and C5: flags and the saved file', () => {
  it('--root overrides and saves; --no-root saves none', async () => {
    const set = await choose({ kind: 'set', roots: ['web', './src/'] }, scripted(['n']), '{"roots":[]}');
    expect([set.roots, set.config]).toEqual([['src', 'web'], { roots: ['src', 'web'] }]);
    expect(set.out).toBe('roots: src, web (from --root, saved; change with --root <dir>, --no-root or `commet scan --ask`)\n');
    const none = await choose({ kind: 'none' }, undefined, '{"roots":["src"]}');
    expect([none.roots, none.config]).toEqual([[], { roots: [] }]);
  });

  it('an unknown or invalid --root is a usage error (exit 2) that never echoes an absolute path', async () => {
    for (const bad of ['nope', `${homedir()}/src`, 'src/../web']) {
      const err = await chooseRoots({ kind: 'set', roots: [bad] }, head(FILES, realTempDir('commet-roots-')), () => undefined, undefined).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(CommetError);
      expect((err as CommetError).exitCode).toBe(EXIT.usage);
      if (bad.startsWith('/')) expect((err as CommetError).message).not.toContain(homedir());
    }
  });

  it('PR #72 r1 #3: a damaged config.json names only recoveries that work, and they replace it (a symlink itself, never its target)', async () => {
    const err = await choose(DEFAULT, undefined, 'not json').catch((e: unknown) => e) as CommetError;
    expect(err.exitCode).toBe(EXIT.state);
    const advertised = [...err.message.matchAll(/--(root|no-root|ask)\b/g)].map((m) => m[1]);
    expect(advertised).toEqual(['root', 'no-root']);
    expect((await choose({ kind: 'set', roots: ['src'] }, undefined, 'not json')).config).toEqual({ roots: ['src'] });
    expect((await choose({ kind: 'none' }, undefined, 'not json')).config).toEqual({ roots: [] });
    // --ask still refuses it: the saved answer would be its fallback, so it is never silently reset.
    expect(((await choose({ kind: 'ask' }, scripted(['y']), 'not json').catch((e: unknown) => e)) as CommetError).exitCode).toBe(EXIT.state);
    const common = realTempDir('commet-roots-');
    mkdirSync(join(common, 'commet'), { mode: 0o700 });
    writeFileSync(join(common, 'target.json'), 'not json');
    symlinkSync(join(common, 'target.json'), join(common, 'commet/config.json'));
    await chooseRoots({ kind: 'set', roots: ['web'] }, head(FILES, common), () => undefined, undefined);
    expect(lstatSync(join(common, 'commet/config.json')).isSymbolicLink()).toBe(false);
    expect(readFileSync(join(common, 'target.json'), 'utf8')).toBe('not json');
  });

  it('Qodo local r1 #2: saved roots that nest are damaged state (exit 5), not a usage error; order and repeats are only spelling', async () => {
    const err = await choose(DEFAULT, undefined, '{"roots":["src","src/core"]}').catch((e: unknown) => e);
    expect((err as CommetError).exitCode).toBe(EXIT.state);
    expect((err as CommetError).message).toContain('roots can\'t nest');
    expect((await choose(DEFAULT, undefined, '{"roots":["web","src","web"]}')).roots).toEqual(['src', 'web']);
  });

  it('config.json holds { roots } only; anything else, or a symlink, is a state error (exit 5), never reset', async () => {
    for (const bad of ['{"roots":["src"],"x":1}', '{"roots":["/etc"]}', '{"roots":"src"}', 'not json', '[]']) {
      const err = await choose(DEFAULT, undefined, bad).catch((e: unknown) => e);
      expect((err as CommetError).exitCode, bad).toBe(EXIT.state);
    }
    const common = realTempDir('commet-roots-');
    mkdirSync(join(common, 'commet'), { mode: 0o700 });
    writeFileSync(join(common, 'elsewhere.json'), '{"roots":["web"]}');
    symlinkSync(join(common, 'elsewhere.json'), join(common, 'commet/config.json'));
    const err = await chooseRoots(DEFAULT, head(FILES, common), () => undefined, undefined).catch((e: unknown) => e);
    expect((err as CommetError).exitCode).toBe(EXIT.state);
    expect(lstatSync(join(common, 'commet/config.json')).isSymbolicLink()).toBe(true);
  });
});

describe('#71 through commet scan', () => {
  let repo: MiniRepo;
  const NO_LOGS = { CLAUDE_CONFIG_DIR: realTempDir('commet-roots-claude-') };
  const at = (n: number) => `2026-01-0${n}T00:00:00Z`;
  const layoutOf = () => JSON.parse(readFileSync(join(repo.dir, '.git/commet/layout.json'), 'utf8')) as LayoutV1;
  const config = () => {
    try {
      return JSON.parse(readFileSync(join(repo.dir, '.git/commet/config.json'), 'utf8')) as unknown;
    } catch {
      return null;
    }
  };

  beforeAll(() => {
    repo = miniRepo([
      { id: 'a', at: at(1), path: 'src/core/a.ts', lines: ['a', 'b', 'c', 'd', 'e'] },
      { id: 'b', at: at(2), path: 'src/scan/b.ts', lines: ['a', 'b', 'c', 'd', 'e'] },
      { id: 'c', at: at(3), path: 'src/cli.ts', lines: ['a', 'b', 'c'] },
      { id: 'd', at: at(4), path: 'web/w.ts', lines: ['a', 'b'] },
      { id: 'e', at: at(5), path: 'test/a.test.ts', lines: ['t'] },
    ]);
  });

  it('without a terminal, the first scan uses the guess, says so once, saves nothing and never blocks', async () => {
    const r = await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS);
    expect(r).toMatchObject({ code: 0, err: '' });
    expect(r.out.split('\n').filter((l) => l.startsWith('roots: '))).toEqual([expect.stringMatching(/^roots: src \(guessed: src holds 86% /)]);
    const l = layoutOf();
    expect(l.source.roots).toEqual(['src']);
    expect(l.planets.map((p) => [p.path, p.zone])).toEqual([['src/core', 'content'], ['src/scan', 'content'], ['web', 'outer']]);
    expect(config()).toBeNull();
  });

  it('at a terminal the first scan asks, and the answer is saved and used', async () => {
    const ask = scripted(['n']);
    const r = await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS, ask);
    expect(r.code).toBe(0);
    expect(ask.asked).toEqual([QUESTION]);
    expect([layoutOf().source.roots, layoutOf().planets.map((p) => p.zone), config()]).toEqual([[], ['outer', 'outer'], { roots: [] }]);
    // Saved: the next scan doesn't ask.
    const again = scripted(['y']);
    expect((await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS, again)).code).toBe(0);
    expect(again.asked).toEqual([]);
  });

  it('--root sets and saves; a bad --root or combined flags exit 2, writing nothing', async () => {
    expect((await cli(['scan', '--no-ingest', '--root', 'src'], repo.dir, NO_LOGS)).code).toBe(0);
    expect([layoutOf().source.roots, config()]).toEqual([['src'], { roots: ['src'] }]);
    const before = readFileSync(join(repo.dir, '.git/commet/layout.json'), 'utf8');
    for (const args of [['--root', 'nope'], ['--root', join(repo.dir, 'src')], ['--root', 'src', '--no-root'], ['--ask', '--no-root'], ['--root']]) {
      const r = await cli(['scan', '--no-ingest', ...args], repo.dir, NO_LOGS);
      expect(r.code, args.join(' ')).toBe(EXIT.usage);
      expect(r.err).not.toContain(repo.dir);
    }
    expect(readFileSync(join(repo.dir, '.git/commet/layout.json'), 'utf8')).toBe(before);
    expect(config()).toEqual({ roots: ['src'] });
  });

  it('C8: fog counts the planets of the layout beside the snapshot, content and outer', async () => {
    for (const args of [['--root', 'src'], ['--no-root']]) {
      expect((await cli(['scan', '--no-ingest', ...args], repo.dir, NO_LOGS)).code).toBe(0);
      const fog = await readFog(repo.dir);
      expect(fog.planets.map((p) => p.dirId).sort(), args[0]).toEqual(layoutOf().planets.map((p) => p.dirId).sort());
    }
    expect((await readFog(repo.dir)).planets).toHaveLength(2);
  });

  it('fog reads the roots of the layout from the snapshot\'s own scan: none without a layout or from before roots (#64 AC 3)', async () => {
    const dir = realTempDir('commet-roots-state-');
    const head = 'a'.repeat(40);
    const snapshot = { schemaVersion: '0.2', repo: { head, repoId: 'r', selfPersonIds: [] }, files: [], dirs: [], commits: [] };
    writeFileSync(join(dir, 'snapshot.json'), JSON.stringify(snapshot), { mode: 0o600 });
    const roots = async () => (await readScanPair(dir)).roots;
    const refusal = async () => ((await readScanPair(dir).catch((e: unknown) => e)) as CommetError);
    expect(await roots()).toEqual([]);
    const write = (source: object | string) =>
      writeFileSync(join(dir, 'layout.json'), typeof source === 'string' ? source : JSON.stringify({ schemaVersion: 'layout.1', source }), { mode: 0o600 });
    write({ repoId: 'r', head }); // before #71
    expect(await roots()).toEqual([]);
    write({ repoId: 'r', head, roots: ['src'] });
    expect(await roots()).toEqual(['src']);
    for (const bad of ['{', '[]', { repoId: 'r', head, roots: ['/etc'] }, { repoId: 'r', head, roots: 'src' }, { repoId: 'r', head, roots: null },
      { repoId: 'r', head, roots: ['src', 'src/core'] }, { repoId: 'r', head, roots: ['web', 'src'] }, { roots: ['src'] },
      { repoId: 'r', head: 'h' }, { repoId: 'r', head: `--output=${head}` }, { head }, { repoId: 7, head }]) {
      write(bad);
      const e = await refusal();
      expect([e.exitCode, e.message], JSON.stringify(bad)).toEqual([EXIT.state,
        'state error: .git/commet/layout.json is damaged or from another commet version; run `commet scan`']);
    }
    // Another scan's layout, from before roots or not, is refused rather than read for its roots.
    for (const other of [{ repoId: 'r', head: 'b'.repeat(40) }, { repoId: 'r', head: 'b'.repeat(40), roots: ['src'] }, { repoId: 'r2', head, roots: [] }]) {
      write(other);
      const e = await refusal();
      expect(e.exitCode, JSON.stringify(other)).toBe(EXIT.state);
      expect(e.message).toMatch(/^state error: the snapshot \(of aaaaaaa\) and the layout \(of (bbbbbbb|aaaaaaa, another repository's)\) come from different scans/);
    }
  });

  it('C10: no absolute path in config.json, the prompt or the output', async () => {
    const ask = scripted(['other', join(repo.dir, 'web'), 'web']);
    const r = await cli(['scan', '--no-ingest', '--ask'], repo.dir, NO_LOGS, ask);
    expect(r.code).toBe(0);
    const config = readFileSync(join(repo.dir, '.git/commet/config.json'), 'utf8');
    for (const text of [config, r.out, r.err, ask.asked.join('\n')]) {
      for (const abs of [repo.dir, homedir(), realpathSync(tmpdir())]) expect(text.includes(abs)).toBe(false);
    }
  });
});

describe('#73 unattended scans keep the last layout\'s roots and never save a guess', () => {
  const NO_LOGS = { CLAUDE_CONFIG_DIR: realTempDir('commet-roots73-claude-') };
  const at = (n: number) => `2026-01-0${n}T00:00:00Z`;
  const lines = (n: number) => Array.from({ length: n }, (_, i) => `l${i}`);
  const state = (repo: MiniRepo, file: string) => join(repo.dir, '.git/commet', file);
  const rootsLine = (out: string) => out.split('\n').filter((l) => l.startsWith('roots: '));
  const layoutRoots = (repo: MiniRepo) => (JSON.parse(readFileSync(state(repo, 'layout.json'), 'utf8')) as LayoutV1).source.roots;
  const exists = (path: string) => {
    try {
      lstatSync(path);
      return true;
    } catch {
      return false;
    }
  };
  // src is the biggest folder with two code subfolders, so it is guessed.
  const srcRepo = () => miniRepo([
    { id: 'a', at: at(1), path: 'src/core/a.ts', lines: lines(10) },
    { id: 'b', at: at(2), path: 'src/scan/b.ts', lines: lines(10) },
    { id: 'c', at: at(3), path: 'web/w.ts', lines: lines(2) },
  ]);
  const overtake = (repo: MiniRepo) => {
    for (const p of ['lib/x/big.ts', 'lib/y/big.ts']) {
      mkdirSync(join(repo.dir, p, '..'), { recursive: true });
      writeFileSync(join(repo.dir, p), lines(200).join('\n') + '\n');
    }
    execFileSync('git', ['add', 'lib'], { cwd: repo.dir });
    execFileSync('git', ['commit', '-q', '-m', 'test: lib overtakes src'], { cwd: repo.dir,
      env: { ...process.env, GIT_AUTHOR_DATE: at(4), GIT_COMMITTER_DATE: at(4) } });
  };

  it('AC5, AC1, AC3: another folder overtakes the guess in LOC, and the next unattended scan keeps src', async () => {
    const repo = srcRepo();
    const first = await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS);
    expect(first.code).toBe(0);
    expect(rootsLine(first.out)).toEqual([expect.stringMatching(/^roots: src \(guessed: src holds \d+% of the code; not saved: /)]);
    overtake(repo);
    const second = await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS);
    expect(second.code).toBe(0);
    expect(layoutRoots(repo)).toEqual(['src']);
    expect(rootsLine(second.out)).toEqual([expect.stringMatching(
      /^roots: src \(kept from the last scan; not saved: confirm with `commet scan --ask` in a terminal, or pass --root <dir> or --no-root\)$/)]);
  });

  it('AC2, AC6: an unattended scan leaves config.json absent, and a later terminal scan still asks (and saves only its answer)', async () => {
    const repo = srcRepo();
    for (let i = 0; i < 2; i++) expect((await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS)).code).toBe(0);
    expect(exists(state(repo, 'config.json'))).toBe(false);
    const ask = scripted(['n']);
    expect((await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS, ask)).code).toBe(0);
    expect(ask.asked).toEqual([QUESTION]);
    expect(JSON.parse(readFileSync(state(repo, 'config.json'), 'utf8'))).toEqual({ roots: [] });
    expect(layoutRoots(repo)).toEqual([]);
  });

  it('AC4: the first terminal scan guesses, asks, and saves only the answer', async () => {
    const repo = srcRepo();
    const ask = scripted(['y']);
    expect((await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS, ask)).code).toBe(0);
    expect(ask.asked).toEqual([QUESTION]);
    expect(JSON.parse(readFileSync(state(repo, 'config.json'), 'utf8'))).toEqual({ roots: ['src'] });
  });

  it('--no-root on the last scan is kept as none even once config.json is gone',async () => {
    const repo = srcRepo();
    expect((await cli(['scan', '--no-ingest', '--no-root'], repo.dir, NO_LOGS)).code).toBe(0);
    rmSync(state(repo, 'config.json'));
    const r = await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS);
    expect(rootsLine(r.out)).toEqual([expect.stringMatching(/^roots: none \(kept from the last scan; not saved:/)]);
    expect(exists(state(repo, 'config.json'))).toBe(false);
  });

  it('a damaged layout is said so and the guess is used; nothing is saved', async () => {
    const repo = srcRepo();
    expect((await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS)).code).toBe(0);
    writeFileSync(state(repo, 'layout.json'), '{"nope":');
    const r = await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS);
    expect(r.code).toBe(0);
    expect(rootsLine(r.out)).toEqual([expect.stringMatching(/^roots: src \(guessed: .*; the last scan's layout is unreadable, its roots not kept; not saved:/)]);
    expect(exists(state(repo, 'config.json'))).toBe(false);
  });
  it.skipIf(process.getuid?.() === 0)('an unreadable prior layout is said so and the guess is used, never an internal error', async () => {
    const repo = srcRepo();
    expect((await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS)).code).toBe(0);
    chmodSync(state(repo, 'layout.json'), 0);
    try {
      const r = await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS);
      expect(r.code).toBe(0);
      expect(rootsLine(r.out)).toEqual([expect.stringMatching(/^roots: src \(guessed: .*; the last scan's layout is unreadable, its roots not kept; not saved:/)]);
      expect(exists(state(repo, 'config.json'))).toBe(false);
    } finally {
      chmodSync(state(repo, 'layout.json'), 0o600);
    }
  });
  it('B2: when every kept root has left HEAD the guess is used and says so, so the scan does not freeze at none', async () => {
    const repo = srcRepo();
    expect((await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS)).code).toBe(0);
    execFileSync('git', ['rm', '-rq', 'src'], { cwd: repo.dir });
    for (const p of ['lib/x/a.ts', 'lib/y/b.ts']) {
      mkdirSync(join(repo.dir, p, '..'), { recursive: true });
      writeFileSync(join(repo.dir, p), lines(10).join('\n') + '\n');
    }
    execFileSync('git', ['add', 'lib'], { cwd: repo.dir });
    execFileSync('git', ['commit', '-q', '-m', 'test: src replaced by lib'], { cwd: repo.dir, env: { ...process.env, GIT_AUTHOR_DATE: at(4), GIT_COMMITTER_DATE: at(4) } });
    const first = await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS);
    expect(rootsLine(first.out)).toEqual([expect.stringMatching(/^roots: lib \(guessed: lib holds \d+% of the code; src no longer a folder at HEAD; not saved:/)]);
    expect(layoutRoots(repo)).toEqual(['lib']);
    // The new layout's roots are now the ones kept.
    expect(rootsLine((await cli(['scan', '--no-ingest'], repo.dir, NO_LOGS)).out)).toEqual([expect.stringMatching(/^roots: lib \(kept from the last scan; not saved:/)]);
    expect(exists(state(repo, 'config.json'))).toBe(false);
  });
});

describe('#115 a scan with --out never writes config.json', () => {
  const NO_LOGS = { CLAUDE_CONFIG_DIR: realTempDir('commet-roots115-claude-') };
  const at = (n: number) => `2026-01-0${n}T00:00:00Z`;
  const lines = (n: number) => Array.from({ length: n }, (_, i) => `l${i}`);
  const configOf = (repo: MiniRepo) => join(repo.dir, '.git/commet/config.json');
  const rootsLine = (out: string) => out.split('\n').filter((l) => l.startsWith('roots: '));
  const UNSAVED = 'not saved: with --out, roots are for this scan only; scan without --out to save them';
  // A hand-written saved answer in a spelling saveRoots never writes (canonical JSON is indented), so a
  // rewrite would show in its bytes as well as its inode; and a damaged one, which a write would replace.
  const SAVED = '{ "roots": [ "web" ] }\n';
  const DAMAGED = '{"roots":';
  /** src is guessed (two code subfolders, most of the code); config.json holds `config` when given. */
  const repoWith = (config?: string) => {
    const repo = miniRepo([
      { id: 'a', at: at(1), path: 'src/core/a.ts', lines: lines(10) },
      { id: 'b', at: at(2), path: 'src/scan/b.ts', lines: lines(10) },
      { id: 'c', at: at(3), path: 'web/w.ts', lines: lines(2) },
    ]);
    if (config !== undefined) {
      mkdirSync(join(repo.dir, '.git/commet'), { mode: 0o700 });
      writeFileSync(configOf(repo), config, { mode: 0o600 });
    }
    return repo;
  };
  /** config.json's bytes and inode, or null when absent: a write renames a new file over it. */
  const fingerprint = (repo: MiniRepo) => {
    try {
      return { bytes: readFileSync(configOf(repo), 'utf8'), ino: lstatSync(configOf(repo)).ino };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw e;
    }
  };
  /** `commet scan --no-ingest --out <tmp>/snap.json ...args`: the result and the roots of the layout beside the --out file. */
  const scanOut = async (repo: MiniRepo, args: string[], ask?: Ask) => {
    const out = join(realTempDir('commet-roots115-out-'), 'snap.json');
    const r = await cli(['scan', '--no-ingest', '--out', out, ...args], repo.dir, NO_LOGS, ask);
    expect(r, args.join(' ')).toMatchObject({ code: 0, err: '' });
    const layout = JSON.parse(readFileSync(out.replace(/\.json$/, '.layout.json'), 'utf8')) as LayoutV1;
    return { ...r, roots: layout.source.roots };
  };

  // One test per case, each a repo and a scan (35 git calls), so a loaded machine can't push all six past one test's timeout (#162).
  const onlyThisRun = (['saved', 'damaged', 'absent'] as const).flatMap((config) => [
    { config, args: ['--root', 'src'], roots: ['src'], line: 'src (from --root' },
    { config, args: ['--no-root'], roots: [], line: 'none (from --no-root' },
  ]);
  const CONFIGS = { saved: SAVED, damaged: DAMAGED, absent: undefined };
  it.each(onlyThisRun)('AC1, AC3: --root and --no-root apply to that run only; config.json is untouched ($config, $args) and the notice says not saved',
    async ({ config, args, roots, line }) => {
      const repo = repoWith(CONFIGS[config]);
      const before = fingerprint(repo);
      const r = await scanOut(repo, args);
      expect(fingerprint(repo)).toEqual(before);
      expect(before === null).toBe(config === 'absent');
      expect(r.roots).toEqual(roots);
      expect(rootsLine(r.out)).toEqual([`roots: ${line}, ${UNSAVED})`]);
    });

  it('AC1, AC3: an answer at the prompt is used for that run and not saved, so the next terminal scan asks again', async () => {
    const repo = repoWith();
    const ask = scripted(['n']);
    const r = await scanOut(repo, [], ask);
    expect(ask.asked).toEqual([QUESTION]);
    expect(fingerprint(repo)).toBeNull();
    expect(r.roots).toEqual([]);
    expect(rootsLine(r.out)).toEqual([`roots: none (answered, ${UNSAVED})`]);
    const again = scripted(['y']);
    expect((await scanOut(repo, [], again)).roots).toEqual(['src']);
    expect(again.asked).toEqual([QUESTION]);
    expect(fingerprint(repo)).toBeNull();
  });

  it('AC1, AC3: --ask over a saved answer asks, uses the new answer, and leaves the saved one as it was', async () => {
    const repo = repoWith(SAVED);
    const before = fingerprint(repo);
    const ask = scripted(['y']);
    const r = await scanOut(repo, ['--ask'], ask);
    expect(ask.asked).toEqual([QUESTION]);
    expect(fingerprint(repo)).toEqual(before);
    expect(r.roots).toEqual(['src']);
    expect(rootsLine(r.out)).toEqual([`roots: src (answered, ${UNSAVED})`]);
    // The saved answer is still what a later --out scan uses, and it says it saved nothing new.
    const later = await scanOut(repo, []);
    expect(later.roots).toEqual(['web']);
    expect(rootsLine(later.out)).toEqual(['roots: web (saved; change with --root <dir>, --no-root or `commet scan --ask`)']);
    expect(fingerprint(repo)).toEqual(before);
  });

  it('AC2: without --out, the same flags and answer are saved (#71)', async () => {
    const flag = repoWith(SAVED);
    expect((await cli(['scan', '--no-ingest', '--root', 'src'], flag.dir, NO_LOGS)).code).toBe(0);
    expect(JSON.parse(fingerprint(flag)!.bytes)).toEqual({ roots: ['src'] });
    const answered = repoWith();
    const ask = scripted(['n']);
    const r = await cli(['scan', '--no-ingest'], answered.dir, NO_LOGS, ask);
    expect([r.code, ask.asked]).toEqual([0, [QUESTION]]);
    expect(rootsLine(r.out)).toEqual(['roots: none (saved; change with --root <dir>, --no-root or `commet scan --ask`)']);
    expect(JSON.parse(fingerprint(answered)!.bytes)).toEqual({ roots: [] });
  });
});
