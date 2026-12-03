// visual-proof: a scene that clicks something in the 3D view and films the panel it opens stops, with a named
// reason, when no panel opened (Qodo 0b4a7637, #375). The debris scene recorded its "its panel" still whether or
// not the click opened one, taking every miss for a build without debris, and the crew scene did the same with a
// porthole. Both scenes run here on their own repos, scanned as a run scans them, through a page that stands in
// for the view and opens a panel only when told to. The crew scene's portholes also come from the Home the take
// serves (its crew and its debris shells), as every other scene's clicks do (#374's sibling).
// It lives with the DOM-typed tests: the two scenes read DOM elements in the page, so they type-check only with the DOM lib.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DebrisView } from '../../../src/core/contract/debris.js';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import { debrisId } from '../../../src/core/debris.js';
import { u32 } from '../../../src/core/hash.js';
import { readCrew } from '../../../src/state/crew.js';
import { readDebrisView } from '../../../src/state/debris.js';
import { placeShip, portholes } from '../../../web/src/crew/place.js';
import { seatCrew } from '../../../web/src/crew/select.js';
import { systemModel } from '../../../web/src/model/system.js';
import { buildShip } from '../../../web/src/render/ship-spec.js';
import { crew } from '../../../.claude/skills/visual-proof/scenes/crew.js';
import { debris } from '../../../.claude/skills/visual-proof/scenes/debris.js';
import { homePose, onScreen, servedModel } from '../../../.claude/skills/visual-proof/scenes/helpers.js';
import { Stop } from '../../../.claude/skills/visual-proof/scripts/rules.js';
import { NOTHING_SERVED, type Scene, type SceneContext, type Served } from '../../../.claude/skills/visual-proof/scripts/scene.js';
import { cli } from '../../fixtures/cli.js';
import { realTempDir } from '../../fixtures/tmp.js';

interface SceneRepo { dir: string; layout: LayoutV1; served: Served }

/** The scene's own repo, scanned as the run scans it (--no-ingest, its roots: none), and what this checkout's readers serve from it. */
async function sceneRepo(scene: Scene): Promise<SceneRepo> {
  const dir = realTempDir(`commet-vp-${scene.name}-`);
  await scene.repo!(dir);
  const env = { ...process.env, CLAUDE_CONFIG_DIR: join(dir, '.no-claude') };
  const scan = await cli(['scan', '--no-ingest', '--no-root'], dir, env);
  expect(scan.code, scan.err).toBe(0);
  const layout = JSON.parse(readFileSync(join(dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1;
  return { dir, layout, served: { crew: await readCrew(dir), debris: await readDebrisView(dir) } };
}

/**
 * A take's context over a page that stands in for the view: `#<panel>` opens with `text` after a click when
 * `opens`, and stays closed otherwise. Records the stills, notes and clicks; `fail` stops as a take does.
 */
function standIn(layout: LayoutV1, served: Served, panel: string, opens: boolean, text: string) {
  const stills: string[] = [], notes: string[] = [], clicks: { x: number; y: number }[] = [];
  let open = false, recorded = 0;
  const page = {
    $eval: async (sel: string, f: (e: { hidden: boolean; textContent: string }) => string) => {
      if (sel !== `#${panel}`) throw new Error(`no ${sel}`);
      return f({ hidden: !open, textContent: open ? text : '' });
    },
  };
  const ctx = {
    page, layout, files: [], model: systemModel(layout), served, width: 1280, height: 720, reducedMotion: true, frame: 0,
    get recorded() { return recorded; },
    record: async (n: number) => { recorded += n; },
    advance: async () => {},
    still: (name: string) => { stills.push(name); },
    settle: async () => {},
    note: (t: string) => { notes.push(t); },
    fail: (m: string): never => { throw new Stop('scene-unreachable', m); },
    dismissOffer: async () => {},
    focusPlanet: async () => {},
    click: async (x: number, y: number) => { clicks.push({ x, y }); open = opens; },
    press: async (key: string) => { if (key === 'Escape') open = false; },
  } as unknown as SceneContext;
  return { ctx, stills, notes, clicks };
}

const stopOf = async (p: Promise<unknown>): Promise<Stop> => {
  try { await p; } catch (e) { if (e instanceof Stop) return e; throw e; }
  throw new Error('the scene ran to its end');
};

describe('the debris scene (#375, Qodo 0b4a7637)', { timeout: 60_000 }, () => {
  const panelPart = debris.parts!.find((p) => p.name === 'panel')!;
  let repo: SceneRepo;
  // built and scanned once: a dozen commits, every stale branch, and a scan (minutes on a loaded machine)
  beforeAll(async () => { repo = await sceneRepo(debris); }, 300_000);
  const ALL = 'spike-wasm parser-rewrite old-cache ui-dark-mode try-shaders agent/refactor-utils agent/parser-cleanup agent/fix-flaky-test release-0.9 hotfix-render copy';

  it("stops, naming the piece, when its click opens no panel on a build that serves debris, and films no panel still", async () => {
    const { layout, served } = repo;
    const t = standIn(layout, served, 'debris-panel', false, '');
    const stop = await stopOf(panelPart.run(t.ctx));
    expect(stop.code).toBe('scene-unreachable');
    expect(stop.message).toMatch(/^debris: [\w./-]+ clicked at \d+,\d+, but no debris panel opened, though this build serves \d+ pieces on engine$/);
    expect(t.clicks).toHaveLength(1);
    expect(t.stills).toEqual(['the start view', 'engine in focus']);
  });

  it('stops before any click on a build that serves no debris, saying so', async () => {
    const { layout } = repo;
    const t = standIn(layout, NOTHING_SERVED, 'debris-panel', false, '');
    const stop = await stopOf(panelPart.run(t.ctx));
    expect(stop.message).toBe('debris: this build serves no debris piece of engine (no debris routes, or none at its HEAD), so no piece can be clicked');
    expect(t.clicks).toEqual([]);
    expect(t.stills).toEqual(['the start view', 'engine in focus']);
  });

  it('films the panel still once the clicked piece\'s panel opened', async () => {
    const { layout, served } = repo;
    const t = standIn(layout, served, 'debris-panel', true, ALL);
    await panelPart.run(t.ctx);
    expect(t.stills).toHaveLength(4);
    expect(t.stills[2]).toMatch(/^a stale branch clicked \([\w./-]+\): its panel$/);
    expect(t.notes.at(-1)).toMatch(/: its debris panel opened$/);
  });
});

describe('the crew scene (#375\'s sibling)', { timeout: 60_000 }, () => {
  const OPEN = 'you, the captain crew member touched';
  let repo: SceneRepo;
  beforeAll(async () => { repo = await sceneRepo(crew); }, 300_000);

  it("stops, naming the seat, when a porthole's click opens no crew panel, and films no porthole still", async () => {
    const { layout, served } = repo;
    const t = standIn(layout, served, 'crew-panel', false, '');
    const stop = await stopOf(crew.run!(t.ctx));
    expect(stop.message).toMatch(/^crew: seat 0 clicked at \d+,\d+, but no crew panel opened \(you, the captain\), though this build serves a crew of 6$/);
    expect(t.stills).toEqual(['the start view']);
  });

  it('stops before any click on a build that serves no crew, saying so', async () => {
    const { layout } = repo;
    const t = standIn(layout, NOTHING_SERVED, 'crew-panel', false, '');
    const stop = await stopOf(crew.run!(t.ctx));
    expect(stop.message).toBe('crew: this build serves no crew (no crew routes, or no one in the window), so there is no ship to click');
    expect(t.clicks).toEqual([]);
  });

  it('films both porthole stills once each panel opened', async () => {
    const { layout, served } = repo;
    const t = standIn(layout, served, 'crew-panel', true, OPEN);
    await crew.run!(t.ctx);
    expect(t.stills).toEqual(['the start view', "the captain's porthole clicked", 'Escape', "a teammate's porthole clicked"]);
  });

  it('clicks each porthole where the Home it is served puts it: the ship that seats the served crew, clear of the served debris shells', async () => {
    const { layout, served } = repo;
    const planet = layout.planets[0]!;
    const id = debrisId('refs/heads/old-spike');
    const shells: DebrisView = {
      schemaVersion: 'debris.1', head: layout.source.head, pieces: [{ id, cls: 'branch', home: planet.dirId as never, ageStep: 2, lines: 900, seed: u32(id) }],
      total: 1, placed: 1, mass: 900, unreadable: 0, prs: 'not-read', needsRescan: false,
    };
    const withShells: Served = { crew: served.crew, debris: shells };
    const t = standIn(layout, withShells, 'crew-panel', true, OPEN);
    await crew.run!(t.ctx);
    const model = systemModel(layout), m = servedModel(model, withShells), pose = homePose(model, withShells);
    const ship = buildShip(seatCrew(served.crew!).seats.length);
    const want = [0, 1].map((seat) => onScreen(pose, portholes(ship, placeShip(m, 0), 0)[seat]!.centre, 1280, 720)!);
    expect(t.clicks.map((c) => [Math.round(c.x), Math.round(c.y)])).toEqual(want.map((w) => [Math.round(w.x), Math.round(w.y)]));
  });
});
