// visual-proof: the run's preflight places a scene's scripted drones from the same Home its takes see (Qodo
// efca26c0, #374). Home frames the crew's ship and the debris round its planets (View.homePose), so a drone
// selector that looks for a drone at a spot on screen (panel-labels) gives another answer without them. The
// preflight read neither, and could stop a scene the takes reach as scene-unreachable. Now each build's own
// readers say what it serves, and the preflight asks every part with each build's served crew and debris.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CrewView } from '../../src/core/contract/crew.js';
import type { DebrisView } from '../../src/core/contract/debris.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { preflightDrones, readersOf, readServed } from '../../.claude/skills/visual-proof/scripts/served.js';
import { NOTHING_SERVED, type Scene, type SceneData, type Served } from '../../.claude/skills/visual-proof/scripts/scene.js';
import { Stop } from '../../.claude/skills/visual-proof/scripts/rules.js';
import { tempDir } from '../fixtures/tmp.js';

const layout = { source: { head: 'a'.repeat(40) } } as unknown as LayoutV1;
const files = ['src/a.ts'];
const DEBRIS: DebrisView = { schemaVersion: 'debris.1', head: 'a'.repeat(40), pieces: [], total: 0, placed: 0, mass: 0, unreadable: 0, prs: 'not-read', needsRescan: false };
const CREW = { schemaVersion: 'crew.1', head: 'a'.repeat(40), members: [], total: 0, bots: 0, needsRescan: false } as unknown as CrewView;
const SERVED: Served = { crew: CREW, debris: DEBRIS };
const view = { schemaVersion: 'drones.1' as const, head: 'h', sessions: [{} as never], total: 1, placed: 1, needsRescan: false };

/** A scene whose drone sits where it needs it only from the Home that frames the served debris, as panel-labels' lowLeft. */
function homeBound(seen: (Served | undefined)[]): Scene {
  return {
    name: 'home-bound', summary: 's', run: async () => {},
    drones: (data: SceneData) => {
      seen.push(data.served);
      if (data.served?.debris !== DEBRIS) throw new Error('no seed puts a drone low on the left from this Home');
      return { view };
    },
  };
}

describe('preflightDrones', () => {
  it("asks the scene's drones with each build's own served crew and debris, as its takes do, so a drone they reach isn't refused", () => {
    const seen: (Served | undefined)[] = [];
    const scene = homeBound(seen);
    expect(preflightDrones(scene, [{ name: '', run: scene.run! }], { layout, files }, { before: SERVED, after: SERVED })).toBe(1);
    expect(seen).toEqual([SERVED, SERVED]);
  });

  it("stops as scene-unreachable when one build's own Home leaves no drone, naming the build and the part", () => {
    const scene = homeBound([]);
    let got: unknown;
    try { preflightDrones(scene, [{ name: 'A', run: scene.run! }], { layout, files }, { before: NOTHING_SERVED, after: SERVED }); } catch (e) { got = e; }
    expect(got).toBeInstanceOf(Stop);
    expect((got as Stop).code).toBe('scene-unreachable');
    expect((got as Stop).message).toBe('scene home-bound A drones (the before build): no seed puts a drone low on the left from this Home');
  });

  it('asks a part with its own drones, and counts none for a scene without any', () => {
    const scene: Scene = { name: 's', summary: 's', parts: [{ name: 'A', run: async () => {} }, { name: 'B', run: async () => {}, drones: () => ({ view }) }] };
    expect(preflightDrones(scene, scene.parts!, { layout, files }, { after: NOTHING_SERVED })).toBe(1);
    expect(preflightDrones({ name: 't', summary: 't', run: async () => {} }, [{ name: '', run: async () => {} }], { layout, files }, { after: NOTHING_SERVED })).toBe(0);
  });

  it('never gives a selector data without what is served (the type refuses it)', () => {
    const scene = homeBound([]);
    // @ts-expect-error: served is required, so no caller can pick drones from a Home without the served crew and debris
    expect(() => scene.drones!({ layout, files })).toThrow(/no seed/);
  });
});

describe('readServed and readersOf', () => {
  it("reads each route the build has, as its server would serve it; null for one it lacks or a read that fails", async () => {
    const r = await readServed({ crew: { readCrew: async () => { throw new Error('damaged'); } }, debris: { readDebrisView: async () => DEBRIS } } as never, '/repo');
    expect(r).toEqual({ crew: null, debris: DEBRIS });
    expect(await readServed({ crew: null, debris: null }, '/repo')).toEqual(NOTHING_SERVED);
  });

  it("loads the build's own readers from its dist/state, and none it doesn't have", async () => {
    const build = tempDir('commet-vp-served-');
    mkdirSync(join(build, 'dist', 'state'), { recursive: true });
    writeFileSync(join(build, 'package.json'), '{ "type": "module" }\n');
    writeFileSync(join(build, 'dist', 'state', 'crew.js'), `export async function readCrew(repo) { return { schemaVersion: 'crew.1', repo }; }\n`);
    const readers = await readersOf(build);
    expect(readers.debris).toBeNull();
    expect(await readServed(readers, '/the/clone')).toEqual({ crew: { schemaVersion: 'crew.1', repo: '/the/clone' }, debris: null });
  });
});
