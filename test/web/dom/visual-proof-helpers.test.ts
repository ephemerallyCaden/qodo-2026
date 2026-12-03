// visual-proof's scene helpers (#200). droneAt gives where the view's own picking looks for a drone (its pick
// sphere's centre, DroneFleet.spheres), placed as the take serves the scene: a body drawing debris has a wider
// drone lane (homeBody clears the debris shell), so it must use the served debris, as Home does (#374's
// sibling). It isn't the centre of the drone's drawn pixels (its body and animation sit around the sphere's
// centre, 6-23 px off in #200's run), so drone-panel, which clicks where the drone is drawn (locateDrone), no
// longer notes droneAt's guess beside it.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DebrisView } from '../../../src/core/contract/debris.js';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import { placeDrone } from '../../../web/src/drones/place.js';
import { systemModel } from '../../../web/src/model/system.js';
import { droneAt, homePose, onScreen, servedModel } from '../../../.claude/skills/visual-proof/scenes/helpers.js';
import { dronePanel } from '../../../.claude/skills/visual-proof/scenes/drone-panel.js';
import { NOTHING_SERVED, type SceneContext, type Served } from '../../../.claude/skills/visual-proof/scripts/scene.js';

const MINI = resolve(import.meta.dirname, '../../fixtures/contract');
const layout = JSON.parse(readFileSync(join(MINI, 'mini.layout.json'), 'utf8')) as LayoutV1;
const debris = JSON.parse(readFileSync(join(MINI, 'mini.debris.json'), 'utf8')) as DebrisView;

describe('droneAt (#200)', () => {
  it("is the drone's pick sphere centre as the view places it with the served debris, whose shell widens the lane", () => {
    const model = systemModel(layout), served: Served = { crew: null, debris };
    const pose = homePose(model, served), home = layout.planets[0]!.dirId;
    let onScreenSeeds = 0;
    for (let seed = 0; seed < 40; seed++) {
      const at = placeDrone(servedModel(model, served), home, seed, 0)!;
      const want = onScreen(pose, at.centre, 1280, 720);
      const got = droneAt(model, pose, home as never, seed, 0, 1280, 720, served);
      if (!want || want.x < 0 || want.y < 0 || want.x >= 1280 || want.y >= 720) continue;
      onScreenSeeds++;
      expect(got?.click, `seed ${seed}`).toEqual({ x: want.x, y: want.y });
    }
    expect(onScreenSeeds).toBeGreaterThan(5);
    // nothing served: the layout's own lane
    const at = placeDrone(model, home, 3, 0)!, plain = homePose(model, NOTHING_SERVED);
    const want = onScreen(plain, at.centre, 1280, 720)!;
    expect(droneAt(model, plain, home as never, 3, 0, 1280, 720)?.click).toEqual({ x: want.x, y: want.y });
  });
});

describe("drone-panel's click (#200)", () => {
  it("is where the build draws the drone, and its note no longer sets droneAt's guess beside it", async () => {
    // the scene's own layout has planets aa and bb; mini's, with web as bb, stands in for it here
    const own = { ...layout, planets: layout.planets.map((p) => (p.path === 'web' ? { ...p, path: 'bb' } : p)) } as LayoutV1;
    const notes: string[] = [], clicks: { x: number; y: number }[] = [];
    let recorded = 0;
    const ctx = {
      page: { $eval: async () => '1 drone shown' }, layout: own, files: [], model: systemModel(own), served: NOTHING_SERVED, width: 1280, height: 720, reducedMotion: true, frame: 0,
      get recorded() { return recorded; }, record: async (n: number) => { recorded += n; }, advance: async () => {}, still: () => {}, settle: async () => {},
      waitFor: async () => {}, note: (t: string) => { notes.push(t); }, fail: (m: string): never => { throw new Error(m); }, dismissOffer: async () => {},
      locateDrone: async () => ({ visible: 420, centre: { x: 300, y: 500 }, box: null }), measureDrones: async () => ({ drawn: 420, visible: 400, underPanel: 0 }),
      click: async (x: number, y: number) => { clicks.push({ x, y }); },
    } as unknown as SceneContext;
    await dronePanel.parts![0]!.run(ctx);
    expect(clicks).toEqual([{ x: 300, y: 500 }]);
    expect(notes[0]).toBe('seed 28, frame 0: 420 drone px visible, clicked at their centre 300,500');
  });
});

describe('servedModel (Qodo 5cd0e40f)', () => {
  it('plans the debris once for a model and what is served: findDrone asks it for every seed and planet', () => {
    const model = systemModel(layout), served: Served = { crew: null, debris };
    expect(servedModel(model, served)).toBe(servedModel(model, served));
    expect(servedModel(model, NOTHING_SERVED)).toBe(model);
  });
});
