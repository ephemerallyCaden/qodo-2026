// visual-proof's scene helpers start where the live view's Home does (#260 part 2): a scene works out where to click
// from homePose / bracketPose, so they frame what the take serves as View.homePose does (the crew's ship and every
// debris shell, SystemScene.startExtras), worked out here as test/render/demo.spec.ts does, on the showcase's data.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CrewView } from '../../src/core/contract/crew.js';
import type { DebrisView } from '../../src/core/contract/debris.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { bracketPose, homePose } from '../../.claude/skills/visual-proof/scenes/helpers.js';
import { focusPose, startPose } from '../../web/src/camera/pose.js';
import { shipCorners } from '../../web/src/crew/place.js';
import { seatCrew } from '../../web/src/crew/select.js';
import { planDebris, shellPoints, withDebrisHomes } from '../../web/src/debris/place.js';
import { drawables } from '../../web/src/debris/select.js';
import { planetCentre, systemModel } from '../../web/src/model/system.js';
import { buildShip } from '../../web/src/render/ship-spec.js';
import { SHOWCASE_DATA_DIR, SHOWCASE_MANIFEST, type ShowcaseManifest } from '../fixtures/showcase/manifest.js';

const DATA = join(import.meta.dirname, '../fixtures/showcase', SHOWCASE_DATA_DIR);
const manifest = JSON.parse(readFileSync(join(DATA, SHOWCASE_MANIFEST), 'utf8')) as ShowcaseManifest;
const route = <T>(r: keyof ShowcaseManifest['routes']): T => JSON.parse(readFileSync(join(DATA, manifest.routes[r]), 'utf8')) as T;
const model = systemModel(route<LayoutV1>('/api/layout'));
const crew = route<CrewView>('/api/crew'), debris = route<DebrisView>('/api/debris');

/** demo.spec.ts's debrisTarget: Home over the showcase's debris and crew. */
function demoHome() {
  const m = withDebrisHomes(model, planDebris(model, drawables(debris)).pieces.map((p) => p.home));
  const seats = seatCrew(crew).seats.length;
  return { m, pose: startPose(m, [...shipCorners(m, seats > 0 ? buildShip(seats) : null), ...shellPoints(m)]) };
}

describe('the scene helpers\' start pose (#260 part 2)', () => {
  it('is the layout\'s own start pose when the take serves no crew and no debris', () => {
    expect(homePose(model)).toEqual(startPose(model));
    expect(homePose(model, { crew: null, debris: null })).toEqual(startPose(model));
  });

  it('frames the served crew\'s ship and every debris shell, as the live view\'s Home and demo.spec.ts do', () => {
    const { pose } = demoHome();
    expect(seatCrew(crew).seats.length, 'the showcase has a crew aboard').toBeGreaterThan(0);
    expect(drawables(debris).length, 'and debris').toBeGreaterThan(0);
    expect(homePose(model, { crew, debris })).toEqual(pose);
    expect(pose, 'which is not the bare start pose the scenes used').not.toEqual(startPose(model));
  });

  it('presses `]` from there: each focus a cut from the pose before, starting at Home', () => {
    const { m, pose } = demoHome();
    let want = pose;
    for (const [j, p] of m.planets.entries()) {
      want = focusPose(want, planetCentre(p, 0), p.radius);
      expect(bracketPose(model, j, 0, { crew, debris })).toEqual(want);
    }
    expect(bracketPose(model, 0)).toEqual(focusPose(startPose(model), planetCentre(model.planets[0]!, 0), model.planets[0]!.radius));
  });
});
