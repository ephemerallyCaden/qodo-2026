// Hand-written Phase 2 contract fixtures (#29). The renderer (#30) and render tests (#31) load the
// JSON twins next to this file; test/contract.test.ts keeps them byte-equal to these values.
// Three planets: src (healthy, no partner), web (toxic, partner src, moon overflow), docs
// (ash, debt partly unknown, surface overflow). Root files and an unmatched test are moonlets.
import type { CrewView } from '../../../src/core/contract/crew.js';
import type { DebrisView } from '../../../src/core/contract/debris.js';
import type { DroneView } from '../../../src/core/contract/drones.js';
import type { FogView } from '../../../src/core/contract/fog.js';
import type { Health, LayoutV1 } from '../../../src/core/contract/layout.js';

const HEAD = '1111111111111111111111111111111111111111';
const healthy: Health = { band: 'healthy', markersPerKlocMilli: 0, debtUnknownFiles: 0, qodoOpen: null, qodoUnknown: true };
const toxic: Health = { band: 'toxic', markersPerKlocMilli: 9000, debtUnknownFiles: 0, qodoOpen: null, qodoUnknown: true };
const ash: Health = { band: 'ash', markersPerKlocMilli: 3000, debtUnknownFiles: 1, qodoOpen: null, qodoUnknown: true };

export const miniLayout: LayoutV1 = {
  schemaVersion: 'layout.1',
  source: { repoId: 'r_000000000001', head: HEAD, roots: [] },
  constants: { slotSpacingMilli: 24000, maxPlanetRadiusMilli: 12000, moonCap: 24 },
  star: {
    repoId: 'r_000000000001',
    moonlets: [
      { fileId: 'f_000000000001', kind: 'root-file', slot: 0 },
      { fileId: 'f_000000000002', kind: 'root-file', slot: 1 },
      { fileId: 'f_000000000003', kind: 'unmatched-test', slot: 2 },
    ],
    moonletOverflow: 0,
    testData: 2,
  },
  planets: [
    {
      dirId: 'd_00000000000a', path: 'src', zone: 'outer', bornSeq: 1, partner: null,
      slot: { index: 0, radiusMilli: 30000, phaseMilliturn: 0 },
      radiusMilli: 10000, loc: 1200, biomeSeed: 1234567, health: healthy,
      surface: {
        grid: { kind: 'fibonacci', cells: 64 },
        continents: [
          { dirId: 'd_00000000000a', parent: null, seedCell: 0 },
          { dirId: 'd_00000000000b', parent: 'd_00000000000a', seedCell: 21 },
        ],
        settlements: [
          { fileId: 'f_00000000000a', dirId: 'd_00000000000a', cell: 0, loc: 600, size: 4, health: healthy },
          { fileId: 'f_00000000000b', dirId: 'd_00000000000a', cell: 13, loc: 300, size: 3, health: healthy },
          { fileId: 'f_00000000000c', dirId: 'd_00000000000b', cell: 21, loc: 300, size: 3, health: healthy },
        ],
        overflow: 0,
      },
      moons: [{ fileId: 'f_0000000000a1', testOf: 'f_00000000000a', slot: 0 }],
      moonOverflow: 0,
    },
    {
      dirId: 'd_00000000000c', path: 'web', zone: 'outer', bornSeq: 4, partner: 'd_00000000000a',
      slot: { index: 1, radiusMilli: 54000, phaseMilliturn: 250 },
      radiusMilli: 7000, loc: 400, biomeSeed: 7654321, health: toxic,
      surface: {
        grid: { kind: 'fibonacci', cells: 64 },
        continents: [{ dirId: 'd_00000000000c', parent: null, seedCell: 0 }],
        settlements: [{ fileId: 'f_00000000000d', dirId: 'd_00000000000c', cell: 0, loc: 400, size: 3, health: toxic }],
        overflow: 0,
      },
      moons: Array.from({ length: 24 }, (_, i) => ({ fileId: `f_0000000000${(0xb0 + i).toString(16)}` as const, testOf: 'f_00000000000d' as const, slot: i })),
      moonOverflow: 2,
    },
    {
      dirId: 'd_00000000000d', path: 'docs', zone: 'outer', bornSeq: 2, partner: null,
      slot: { index: 2, radiusMilli: 78000, phaseMilliturn: 600 },
      radiusMilli: 5000, loc: 200, biomeSeed: 42, health: ash,
      surface: {
        grid: { kind: 'fibonacci', cells: 2 },
        continents: [{ dirId: 'd_00000000000d', parent: null, seedCell: 0 }],
        settlements: [
          { fileId: 'f_00000000000e', dirId: 'd_00000000000d', cell: 0, loc: 120, size: 2, health: ash },
          { fileId: 'f_00000000000f', dirId: 'd_00000000000d', cell: 1, loc: 80, size: 2, health: ash },
        ],
        overflow: 1,
      },
      moons: [], moonOverflow: 0,
    },
  ],
};

const fileIds = [
  ...miniLayout.star.moonlets.map((m) => m.fileId),
  ...miniLayout.planets.flatMap((p) => [...p.surface.settlements.map((s) => s.fileId), ...p.moons.map((m) => m.fileId)]),
  'f_000000000010', // docs' surface overflow: in the snapshot and the fog, but has no cell
  'f_000000000011', // test data (#23): counted on the star, in the fog, never drawn
  'f_000000000012',
].sort();
// fog.2 (#201): two fogged files; two hazed (seen) files that aren't drawn (docs' surface overflow
// and a test data file), so every drawn file keeps fog.1's pixels and the render goldens hold; every
// other file clear (understood).
const FOGGED: Record<string, FogView['files'][number]> = {
  f_00000000000d: { fileId: 'f_00000000000d', state: 'fogged', reasons: ['agent', 'self-committed-agent-written'], since: '2222222222222222222222222222222222222222' },
  f_000000000003: { fileId: 'f_000000000003', state: 'fogged', reasons: ['unknown'], since: '3333333333333333333333333333333333333333' },
  f_000000000010: { fileId: 'f_000000000010', state: 'haze', reasons: [], since: null },
  f_000000000011: { fileId: 'f_000000000011', state: 'haze', reasons: [], since: null },
};

// #210 (U12): each file's weight, picked as fileWeight would give it (size, changes, co-change partners;
// f_000000000002 is a root `package.json`, so trivial: 1), every web test moon 4. Each body's weight is its
// files' sum, and its "start here" list its drawn files not yet clear, heaviest first, with invented paths.
const WEIGHT: Record<string, number> = {
  f_000000000001: 8, f_000000000002: 1, f_000000000003: 9, f_000000000011: 3, f_000000000012: 3, // the star
  f_00000000000a: 35, f_00000000000b: 18, f_00000000000c: 18, f_0000000000a1: 9, // src: 80
  f_00000000000d: 30, // web: 30 + 24 moons × 4 = 126
  f_00000000000e: 11, f_00000000000f: 9, f_000000000010: 6, // docs: 26
};

export const miniFog: FogView = {
  schemaVersion: 'fog.2',
  head: HEAD,
  baseline: null,
  charted: true,
  files: fileIds.map((id) => FOGGED[id] ?? { fileId: id as `f_${string}`, state: 'clear', reasons: [], since: null }),
  planets: [
    { dirId: 'd_00000000000a', total: 4, fogged: 0, haze: 0, clear: 4 },
    { dirId: 'd_00000000000c', total: 25, fogged: 1, haze: 0, clear: 24 },
    { dirId: 'd_00000000000d', total: 3, fogged: 0, haze: 1, clear: 2 },
  ],
  star: { total: 5, fogged: 1, haze: 1, clear: 3 },
  mastery: {
    files: fileIds.map((id) => ({ fileId: id as `f_${string}`, weight: WEIGHT[id] ?? 4 })),
    planets: [
      { dirId: 'd_00000000000a', weight: 80, clearWeight: 80, start: [] },
      { dirId: 'd_00000000000c', weight: 126, clearWeight: 96, start: [{ fileId: 'f_00000000000d', path: 'web/app.ts', state: 'fogged', weight: 30 }] },
      { dirId: 'd_00000000000d', weight: 26, clearWeight: 20, start: [{ fileId: 'f_000000000010', path: 'docs/more.md', state: 'haze', weight: 6 }] },
    ],
    // the misted test data file (f_000000000011) is never drawn, so it is never suggested (Qodo c29f7d9a)
    star: { weight: 24, clearWeight: 12, start: [{ fileId: 'f_000000000003', path: 'smoke.test.ts', state: 'fogged', weight: 9 }] },
  },
};

// Drone view of the same repo: a placed main session (on the src planet) with an inheriting subagent,
// a star drone, and an unplaced session. Sorted by key; counts match.
export const miniDrones: DroneView = {
  schemaVersion: 'drones.1',
  head: HEAD,
  sessions: [
    {
      key: 's_aaaaaaaaaaaa', seed: 2864434397, tool: 'claude-code', kind: 'main', parentKey: null, agentType: null,
      startedAt: '2026-10-01T09:00:00Z', endedAt: '2026-10-01T10:30:00Z', branch: 'main', model: 'claude-opus-4', inferred: false, home: 'd_00000000000a',
    },
    {
      key: 's_aaaaaaaaaaaa.sub1', seed: 305419896, tool: 'claude-code', kind: 'subagent', parentKey: 's_aaaaaaaaaaaa', agentType: 'Explore',
      startedAt: '2026-10-01T09:10:00Z', endedAt: '2026-10-01T09:20:00Z', branch: 'main', model: null, inferred: false, home: 'd_00000000000a',
    },
    {
      key: 's_bbbbbbbbbbbb', seed: 1, tool: 'claude-code', kind: 'main', parentKey: null, agentType: null,
      startedAt: '2026-10-02T09:00:00Z', endedAt: '2026-10-02T09:05:00Z', branch: null, model: null, inferred: false, home: 'star',
    },
    {
      key: 's_cccccccccccc', seed: 4294967295, tool: 'claude-code', kind: 'main', parentKey: null, agentType: null,
      startedAt: '2026-10-03T09:00:00Z', endedAt: '2026-10-03T09:05:00Z', branch: 'feature/x', model: null, inferred: false, home: null,
    },
  ],
  total: 4,
  placed: 3,
  needsRescan: false,
};

/**
 * The crew view (#207) of the invented crew fixture (test/fixtures/crew, its twin test/golden/crew.json), on
 * this layout's head, so the dev fixture and the render tests draw the ship and its six riders over mini.
 * test/web/crew.test.ts keeps the members equal to the crew fixture's.
 */
export const miniCrew: CrewView = {
  schemaVersion: 'crew.1',
  head: HEAD,
  members: [
    { person: 'p_206cbb7a81b9', displayName: 'Bram Tiller', seed: 3710258663, captain: false },
    { person: 'p_33da7d178551', displayName: 'Esme Holt', seed: 2393886847, captain: false },
    { person: 'p_41500534dee9', displayName: 'Nova Reyes', seed: 4239677801, captain: true },
    { person: 'p_4314cfdff962', displayName: 'Dax Imura', seed: 3137127053, captain: false },
    { person: 'p_44feab12c792', displayName: 'Cleo Varga', seed: 3990394516, captain: false },
    { person: 'p_87cea0f2291a', displayName: 'Ada Quill', seed: 2222483224, captain: false },
  ],
  total: 6,
  bots: 2,
  needsRescan: false,
};

/**
 * A debris view (R13) on this layout's head, so the dev fixture and the render tests draw stale work over mini:
 * every class git can find (abandoned, merged and not deleted, orphaned agent), all three age steps, sizes across
 * the range, pieces round three planets and the star, and one with no file at HEAD (counted, not drawn). Invented,
 * like the crew: no real branch is named anywhere.
 */
export const miniDebris: DebrisView = {
  schemaVersion: 'debris.1',
  head: HEAD,
  pieces: [
    { id: 'x_05d1a7c3e902', cls: 'branch', home: 'd_00000000000a', ageStep: 0, lines: 2400, seed: 1828307911 },
    { id: 'x_1b7e2f40c6a1', cls: 'agent', home: 'd_00000000000a', ageStep: 1, lines: 860, seed: 3061195318 },
    { id: 'x_24c9e0b18d37', cls: 'merged', home: 'd_00000000000a', ageStep: 0, lines: 0, seed: 694522017 },
    { id: 'x_3f60a2d9b415', cls: 'branch', home: 'd_00000000000a', ageStep: 2, lines: 5200, seed: 2747130981 },
    { id: 'x_4a2c81e7f053', cls: 'agent', home: 'd_00000000000a', ageStep: 0, lines: 140, seed: 412887360 },
    { id: 'x_58e3b6014ca9', cls: 'merged', home: 'd_00000000000a', ageStep: 2, lines: 0, seed: 3989130475 },
    { id: 'x_6c04d97a2e18', cls: 'branch', home: 'd_00000000000c', ageStep: 1, lines: 980, seed: 1540286223 },
    { id: 'x_7d15e3c08b62', cls: 'merged', home: 'd_00000000000c', ageStep: 1, lines: 0, seed: 2216935562 },
    { id: 'x_8e27f1a49c30', cls: 'agent', home: 'd_00000000000c', ageStep: 2, lines: 3100, seed: 872315496 },
    { id: 'x_9f38a2b5d071', cls: 'branch', home: 'd_00000000000d', ageStep: 0, lines: 45, seed: 3356418209 },
    { id: 'x_a049b3c6e182', cls: 'merged', home: 'd_00000000000d', ageStep: 0, lines: 0, seed: 1167254803 },
    { id: 'x_b15ac4d7f293', cls: 'agent', home: 'star', ageStep: 1, lines: 320, seed: 2590331754 },
    { id: 'x_c26bd5e803a4', cls: 'branch', home: null, ageStep: 2, lines: 75, seed: 4012678195 },
  ],
  total: 13,
  placed: 12,
  mass: 13120,
  unreadable: 0,
  prs: 'not-read',
  needsRescan: false,
};
