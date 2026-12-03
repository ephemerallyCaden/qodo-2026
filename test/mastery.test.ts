// Mastery (#201 U3, #210 U12): src/core/mastery.ts on its own and through the fog view. A file weighs
// what git says about it (size, changes in the window, co-change partners), trivial files next to
// nothing, a body's mastery is its clear files' weight over its files' weight, and its "start here"
// order is its heaviest files not yet clear. The golden pins the weights of a model repo; update it
// deliberately with UPDATE_GOLDEN=1 and a Golden-Update: reason.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { canonicalJson } from '../src/core/canonical-json.js';
import { COCHANGE } from '../src/core/contract/cochange.js';
import type { FogView } from '../src/core/contract/fog.js';
import { emptyChart, fileIdOf, fogBase, fogFrom, fogView, type ChartState } from '../src/core/fog/index.js';
import { fileWeight, isqrt, learningOrder, MASTERY, masteryPercent, startHere, trivialKind, type Learnable, type TrivialKind } from '../src/core/mastery.js';
import type { CoChangePair, SnapshotV02 } from '../src/core/snapshot/types.js';
import { readScanPair } from '../src/state/chart.js';
import { AGENT, MATE, Model, YOURS } from './fixtures/fog-model.js';
import { realTempDir } from './fixtures/tmp.js';

const GOLDEN = join(import.meta.dirname, 'golden/mastery.json');

describe('masteryPercent (#201, by weight since #210)', () => {
  it('is the whole percent clear, rounded down, so it never says 100% while anything is not clear (Rule 1)', () => {
    expect(masteryPercent(0, 7)).toBe(0);
    expect(masteryPercent(1, 3)).toBe(33);
    expect(masteryPercent(2, 3)).toBe(66);
    expect(masteryPercent(199, 200)).toBe(99);
    expect(masteryPercent(999, 1000)).toBe(99);
    expect(masteryPercent(4, 4)).toBe(100);
  });

  it('is 0 for a body with no files, never a division by zero', () => {
    expect(masteryPercent(0, 0)).toBe(0);
  });
});

describe('trivialKind (#210 AC4: config, lockfiles and generated files weigh next to nothing)', () => {
  const table: [path: string, kind: TrivialKind | null][] = [
    // lockfiles, beyond the scan's own exclusions
    ['flake.lock', 'lockfile'], ['Pipfile.lock', 'lockfile'], ['web/pnpm-lock.yaml', 'lockfile'], ['package-lock.json', 'lockfile'],
    ['go.sum', 'lockfile'], ['bun.lockb', 'lockfile'], ['gradle.lockfile', 'lockfile'], ['packages.lock.json', 'lockfile'],
    // config: dotfiles, *.config.*, *.conf, tsconfig/jsconfig, manifests, editor folders
    ['.gitignore', 'config'], ['.mailmap', 'config'], ['web/.eslintrc.cjs', 'config'], ['.env.example', 'config'],
    ['vite.config.ts', 'config'], ['web/vite.demo.config.ts', 'config'], ['eslint.config.js', 'config'], ['nginx.conf', 'config'],
    ['tsconfig.json', 'config'], ['tsconfig.build.json', 'config'], ['jsconfig.json', 'config'], ['package.json', 'config'],
    ['api/package.json', 'config'], ['Cargo.toml', 'config'], ['pyproject.toml', 'config'], ['go.mod', 'config'], ['Gemfile', 'config'],
    ['requirements-dev.txt', 'config'], ['.vscode/launch.json', 'config'], ['.idea/workspace.xml', 'config'],
    // generated: source maps, snapshots, minified, codegen, generated folders
    ['dist2/app.js.map', 'generated'], ['src/__snapshots__/view.test.ts.snap', 'generated'], ['ui/__snapshots__/x.txt', 'generated'],
    ['static/lib.min.mjs', 'generated'], ['api/types.generated.ts', 'generated'], ['proto/user.pb.go', 'generated'],
    ['proto/user_pb2.py', 'generated'], ['proto/user_pb2_grpc.py', 'generated'], ['lib/model.g.dart', 'generated'],
    ['src/generated/client.ts', 'generated'], ['src/__generated__/schema.ts', 'generated'], ['x/y.gen.go', 'generated'],
    // ordinary files: code, tests, docs, scripts, build files that hold logic
    ['src/core/mastery.ts', null], ['test/mastery.test.ts', null], ['README.md', null], ['docs/config.md', null],
    ['src/config.ts', null], ['src/configuration/index.ts', null], ['Makefile', null], ['Dockerfile', null], ['src/lock.ts', null],
    ['src/locks/mutex.ts', null], ['src/map.ts', null], ['src/sitemap.xml', null], ['src/types.d.ts', null], ['.github/workflows/ci.yml', null],
    ['.claude/hooks/agent-guard.mjs', null], ['src/gen/index.ts', null], ['package.ts', null],
  ];
  it.each(table)('%s → %s', (path, kind) => {
    expect(trivialKind(path)).toBe(kind);
  });
});

describe('fileWeight (#210 AC1)', () => {
  const w = (loc: number, changes = 0, links = 0, path = 'src/a.ts') => fileWeight({ path, loc, changes, links });

  it('is base + ⌊√loc⌋ + changePoints per change + linkPoints per partner, each term capped', () => {
    expect(MASTERY).toEqual({ trivial: 1, base: 1, changePoints: 3, changeCap: 10, linkPoints: 4, linkCap: 5, start: 5 });
    expect(w(0)).toBe(1);
    expect(w(100)).toBe(11);
    expect(w(99)).toBe(10); // ⌊√99⌋ = 9
    expect(w(100, 2, 1)).toBe(1 + 10 + 6 + 4);
    expect(w(100, 50, 50)).toBe(1 + 10 + 30 + 20); // churn and connections are capped
    expect(w(10_000)).toBe(101); // square root: one huge file never outweighs a planet of ordinary ones
  });

  it('weighs a trivial file 1, whatever its size, churn or partners', () => {
    expect(w(5000, 10, 5, 'package-lock.json')).toBe(MASTERY.trivial);
    expect(w(400, 9, 3, 'vite.config.ts')).toBe(1);
  });

  it('weighs a bigger, busier or better-connected file more', () => {
    expect(w(400)).toBeGreaterThan(w(100));
    expect(w(100, 3)).toBeGreaterThan(w(100, 1));
    expect(w(100, 0, 2)).toBeGreaterThan(w(100, 0, 1));
  });

  it('reads a negative, fractional or non-finite input as its floor or 0, never NaN', () => {
    expect(w(-5, -1, Number.NaN)).toBe(1);
    expect(w(100.9, 1.5, Number.POSITIVE_INFINITY)).toBe(1 + 10 + 3);
  });

  it('can be configured: every constant comes from the settings passed', () => {
    expect(fileWeight({ path: 'a.ts', loc: 100, changes: 2, links: 1 }, { ...MASTERY, base: 0, changePoints: 10, linkPoints: 0 })).toBe(10 + 20);
  });

  it('takes an exact integer square root', () => {
    for (const n of [0, 1, 2, 3, 4, 15, 16, 17, 2 ** 26 - 1, 2 ** 26, 2 ** 52 - 1, Number.MAX_SAFE_INTEGER]) {
      const r = isqrt(n);
      expect(BigInt(r) * BigInt(r) <= BigInt(n) && BigInt(r + 1) * BigInt(r + 1) > BigInt(n), String(n)).toBe(true);
    }
  });
});

describe('learningOrder and startHere (#210 AC2: the one ranking)', () => {
  const f = (path: string, weight: number, state: Learnable['state'] = 'fogged'): Learnable => ({ fileId: fileIdOf(path), path, state, weight });

  it('ranks the files not yet clear, heaviest first, leaving out clear and trivial files', () => {
    const files = [f('src/a.ts', 10), f('src/b.ts', 40, 'haze'), f('src/c.ts', 90, 'clear'), f('package.json', 99), f('src/d.ts', 25)];
    expect(learningOrder(files).map((x) => x.path)).toEqual(['src/b.ts', 'src/d.ts', 'src/a.ts']);
  });

  it('breaks ties by path in codepoint order (never locale order), then by id, and is stable under any input order', () => {
    const files = [f('src/é.ts', 7), f('src/a.ts', 7), f('src/B.ts', 7), f('src/z.ts', 7)];
    const want = ['src/B.ts', 'src/a.ts', 'src/z.ts', 'src/é.ts']; // codepoint: B < a < z < é; a locale order would differ
    expect(learningOrder(files).map((x) => x.path)).toEqual(want);
    expect(learningOrder([...files].reverse()).map((x) => x.path)).toEqual(want);
    expect(learningOrder([f('x.ts', 3), { ...f('x.ts', 3), fileId: 'f_000000000000' }]).map((x) => x.fileId)).toEqual(['f_000000000000', fileIdOf('x.ts')]);
  });

  it('startHere is the first MASTERY.start of that order, and leaves its input alone', () => {
    const files = Array.from({ length: 8 }, (_, i) => f(`src/f${i}.ts`, i + 1));
    const copy = [...files];
    expect(startHere(files).map((x) => x.weight)).toEqual([8, 7, 6, 5, 4]);
    expect(startHere(files, 2).map((x) => x.weight)).toEqual([8, 7]);
    expect(files).toEqual(copy);
  });
});

// ---- through the fog view ----

/** A model repo of two planets and the star: big, busy, connected and trivial files, with an agent's and a teammate's changes. */
function fixture() {
  const m = new Model();
  const LOC: Record<string, number> = { 'core/engine.ts': 900, 'core/util.ts': 40, 'core/tsconfig.json': 30, 'ui/view.ts': 300, 'ui/view.js.map': 800, 'README.md': 60, '.gitignore': 5 };
  m.commit(YOURS, Object.keys(LOC).map((path) => ({ op: 'add' as const, path })));
  m.commit(AGENT, [{ op: 'edit', path: 'core/engine.ts' }, { op: 'edit', path: 'ui/view.ts' }]);
  m.commit({ who: MATE, cls: 'human' }, [{ op: 'edit', path: 'core/engine.ts' }, { op: 'edit', path: 'core/util.ts' }]);
  m.commit(AGENT, [{ op: 'edit', path: 'core/engine.ts' }, { op: 'edit', path: 'ui/view.ts' }, { op: 'edit', path: 'ui/view.js.map' }]);
  const pair = (x: string, y: string, both: number, strengthMilli: number): CoChangePair => {
    const [a, b] = [fileIdOf(x), fileIdOf(y)].sort();
    return { a: a!, b: b!, both, strengthMilli };
  };
  const snapshot = (): SnapshotV02 => {
    const s = m.snapshot();
    return { ...s, files: s.files.map((x) => ({ ...x, loc: LOC[x.path]! })),
      cochange: { settings: { ...COCHANGE }, commits: 4, bulkCommits: 0, pairs: [pair('core/engine.ts', 'ui/view.ts', 2, 666), pair('core/engine.ts', 'core/util.ts', 2, 500)].sort((p, q) => (p.a < q.a ? -1 : p.a > q.a ? 1 : p.b < q.b ? -1 : 1)), missing: [] } };
  };
  return { m, snapshot };
}

const weightOf = (fog: FogView, path: string) => fog.mastery.files.find((f) => f.fileId === fileIdOf(path))!.weight;

describe('fog mastery (#210): weights from git, mastery by weight, the start list', () => {
  it('matches the golden, and two builds give the same bytes (Rule 3)', () => {
    const { m, snapshot } = fixture();
    const fog = fogView(snapshot(), emptyChart(), m.history());
    const json = canonicalJson({ mastery: fog.mastery });
    expect(canonicalJson({ mastery: fogView(snapshot(), emptyChart(), m.history()).mastery })).toBe(json);
    if (process.env['UPDATE_GOLDEN'] === '1') writeFileSync(GOLDEN, json);
    expect(json).toBe(readFileSync(GOLDEN, 'utf8'));
  });

  it('weighs each file by its size, its content changes in the window and its co-change partners', () => {
    const { m, snapshot } = fixture();
    const fog = fogView(snapshot(), emptyChart(), m.history());
    // engine: 1 + ⌊√900⌋ + 3 × 4 changes (its add and three edits) + 4 × 2 partners
    expect(weightOf(fog, 'core/engine.ts')).toBe(1 + 30 + 12 + 8);
    expect(weightOf(fog, 'core/util.ts')).toBe(1 + 6 + 6 + 4);
    expect(weightOf(fog, 'ui/view.ts')).toBe(1 + 17 + 9 + 4);
    expect(weightOf(fog, 'README.md')).toBe(1 + 7 + 3);
    for (const p of ['core/tsconfig.json', 'ui/view.js.map', '.gitignore']) expect(weightOf(fog, p), p).toBe(1);
    // without co-change data (a snapshot from before #211) the connection term is 0
    const old = fogView({ ...snapshot(), cochange: undefined } as unknown as SnapshotV02, emptyChart(), m.history());
    expect(weightOf(old, 'core/engine.ts')).toBe(1 + 30 + 12);
  });

  it('sums each body\'s weights, the clear files\' apart, and lists its heaviest files not yet clear', () => {
    const { m, snapshot } = fixture();
    const fog = fogView(snapshot(), emptyChart(), m.history());
    const [core] = fog.mastery.planets.filter((_, i) => fog.planets[i]!.total === 3);
    expect(core).toMatchObject({ weight: 51 + 17 + 1, clearWeight: 0 });
    expect(core!.start.map((s) => s.path)).toEqual(['core/engine.ts', 'core/util.ts']); // tsconfig is trivial: never suggested
    expect(core!.start[0]).toEqual({ fileId: fileIdOf('core/engine.ts'), path: 'core/engine.ts', state: 'fogged', weight: 51 });
    expect(fog.mastery.star).toMatchObject({ weight: 11 + 1, clearWeight: 0, start: [{ path: 'README.md', state: 'haze', weight: 11 }] });
    expect(fog.mastery.files.map((f) => f.fileId)).toEqual(fog.files.map((f) => f.fileId));
    expect(fog.mastery.planets.map((p) => p.dirId)).toEqual(fog.planets.map((p) => p.dirId));
  });

  it('a heavy file moves mastery more than a light one, and a cleared file leaves the start list', () => {
    const { m, snapshot } = fixture();
    const base = fogBase(snapshot(), m.history());
    const quiz = (path: string): ChartState => ({ ...emptyChart(), clears: [{ fileId: fileIdOf(path), at: m.sha(m.head) }] });
    const core = (fog: FogView) => fog.mastery.planets[fog.planets.findIndex((p) => p.total === 3)]!;
    const heavy = core(fogFrom(base, quiz('core/engine.ts')));
    const light = core(fogFrom(base, quiz('core/util.ts')));
    expect(masteryPercent(heavy.clearWeight, heavy.weight)).toBe(73); // 51 of 69
    expect(masteryPercent(light.clearWeight, light.weight)).toBe(24); // 17 of 69: one file cleared either way
    expect(heavy.start.map((s) => s.path)).toEqual(['core/util.ts']);
    // clearing the trivial tsconfig barely moves it
    const trivial = core(fogFrom(base, quiz('core/tsconfig.json')));
    expect(masteryPercent(trivial.clearWeight, trivial.weight)).toBe(1);
  });
});

describe('fog mastery, PR #275 round 1', () => {
  it('weights are a function of the snapshot alone: a rename history that can\'t be read never changes them (Qodo 17d3f38b)', () => {
    const { m, snapshot } = fixture();
    m.commit({ who: MATE, cls: 'human' }, [{ op: 'rename', from: 'core/util.ts', to: 'core/helpers.ts', edit: true }]);
    m.commit(YOURS, [{ op: 'edit', path: 'core/helpers.ts' }]);
    const s = snapshot();
    const snap = { ...s, files: s.files.map((f) => ({ ...f, loc: f.path === 'core/helpers.ts' ? 40 : f.loc })), cochange: undefined } as unknown as SnapshotV02;
    // a transient failure to read the history fogs more (lineage-unknown), but weighs every file and body the same
    const weights = (h: ReturnType<typeof m.history> | null) => {
      const x = fogView(snap, emptyChart(), h).mastery;
      return { files: x.files, bodies: [...x.planets, x.star].map((b) => b.weight) };
    };
    expect(weights(null)).toEqual(weights(m.history()));
    // the renamed file counts the changes under its name at HEAD: the rename with its edit, and the edit after it
    expect(weightOf(fogView(snap, emptyChart(), m.history()), 'core/helpers.ts')).toBe(1 + 6 + 3 * 2);
  });

  it('never suggests test data or a file the map doesn\'t draw: only files a user can be sent to (Qodo c29f7d9a)', () => {
    const m = new Model();
    m.commit(YOURS, ['core/a.ts', 'core/b.ts', 'core/c.ts', 'test/fixtures/big.json', 'README.md'].map((path) => ({ op: 'add' as const, path })));
    for (let k = 0; k < 6; k++) m.commit(AGENT, [{ op: 'edit', path: 'test/fixtures/big.json' }, { op: 'edit', path: 'core/c.ts' }]);
    const s = m.snapshot();
    const snap = { ...s, files: s.files.map((f) => ({ ...f, loc: f.path === 'test/fixtures/big.json' ? 4000 : 10 })) };
    const fog = fogView(snap, emptyChart(), m.history());
    expect(weightOf(fog, 'test/fixtures/big.json')).toBeGreaterThan(weightOf(fog, 'README.md')); // heavy, but test data: counted on the star, never drawn
    expect(fog.mastery.star.start.map((f) => f.path)).toEqual(['README.md']);
    expect(fog.mastery.star.weight).toBe(weightOf(fog, 'test/fixtures/big.json') + weightOf(fog, 'README.md')); // still weighed
    // given what the layout draws, a file it doesn't (a full surface's overflow) is left out too
    const drawn = new Set([fileIdOf('core/a.ts'), fileIdOf('core/b.ts'), fileIdOf('README.md')]);
    const onMap = fogFrom(fogBase(snap, m.history(), [], drawn), emptyChart());
    expect(onMap.mastery.planets[0]!.start.map((f) => f.path)).toEqual(['core/a.ts', 'core/b.ts']); // core/c.ts, the heaviest, isn't drawn
    expect(onMap.mastery.planets[0]!.weight).toBe(fog.mastery.planets[0]!.weight);
  });
});

describe('the files the layout draws, for the start lists (#210, Qodo c29f7d9a)', () => {
  it('fog reads them from the layout beside the snapshot: its settlements, test moons and moonlets; null when it can\'t tell', async () => {
    const dir = realTempDir('commet-mastery-state-');
    const head = 'a'.repeat(40);
    writeFileSync(join(dir, 'snapshot.json'), JSON.stringify({ schemaVersion: '0.2', repo: { head, repoId: 'r', selfPersonIds: [] }, files: [], dirs: [], commits: [] }), { mode: 0o600 });
    const write = (body: object) => writeFileSync(join(dir, 'layout.json'), JSON.stringify({ schemaVersion: 'layout.1', source: { repoId: 'r', head, roots: [] }, ...body }), { mode: 0o600 });
    const drawn = async () => { const d = (await readScanPair(dir)).drawn; return d === null ? null : [...d].sort(); };
    expect((await readScanPair(dir)).drawn).toBeNull(); // no layout yet
    const planet = (settlements: string[], moons: string[]) => ({ surface: { settlements: settlements.map((fileId) => ({ fileId })) }, moons: moons.map((fileId) => ({ fileId })) });
    write({ star: { moonlets: [{ fileId: 'f_000000000001' }] }, planets: [planet(['f_00000000000a', 'f_00000000000b'], ['f_0000000000a1'])] });
    expect(await drawn()).toEqual(['f_000000000001', 'f_00000000000a', 'f_00000000000b', 'f_0000000000a1']);
    for (const bad of [{}, { star: {}, planets: [] }, { star: { moonlets: [] }, planets: [{ moons: [] }] }, { star: { moonlets: [{ fileId: 7 }] }, planets: [] }]) {
      write(bad);
      expect(await drawn(), JSON.stringify(bad)).toBeNull(); // unknown: test data is still left out, by its path
    }
  });
});
