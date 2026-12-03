// Drone labels moved clear of an open panel (#169) also stay clear of each other (#186, Qodo 82d96bd2). Each drone
// label under a panel used to move on its own (labels/place.ts clearOf), so two labels low under the drone panel,
// one just above the other, were both moved to the same spot just below it and drawn on top of each other. The
// view's own labelsFor over the mini layout; only the drone labels it is given are stubbed (no fleet is loaded).
// The first test fails with the fix reverted (view.ts clearing each drone label alone).
import { describe, expect, it, vi } from 'vitest';
import type { Plan } from '../../../web/src/cochange/overlay.js';
import { labelBox, type Label } from '../../../web/src/labels/overlay.js';
import type { Rect } from '../../../web/src/labels/place.js';
import type { OrbitPose } from '../../../web/src/camera/pose.js';
import type { SystemScene } from '../../../web/src/render/scene.js';
import { miniLayout } from '../../fixtures/contract/mini.js';

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = { info: { programs: [] }, compileAsync: () => Promise.resolve() };
    shaderErrorsOf() { return []; }
    compileOverlay() {}
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; },
}));

const { View } = await import('../../../web/src/view.js');
const PX = 2, W = 1280, H = 720;
/** The drone panel docked bottom left (style.css `#drone-panel`), in label-canvas device px. */
const PANEL: Rect = { x: 16, y: 400, w: 576, h: 280 };
const EMPTY_PLAN = { focus: null, lines: [], arrows: [], flags: [], ticks: [], tests: false, byFile: false, named: [] } as unknown as Plan;
const drone = (text: string, x: number, y: number): Label => ({ text, x, y, align: 'centre', colour: '#fff' });

type Internal = {
  system: SystemScene;
  droneLabels: () => Label[];
  labelsFor: (s: SystemScene, frame: number, pose: OrbitPose, focus: number | null, plan: Plan) => Label[];
};
/** The drone labels labelsFor draws, given these drone labels as placed under the drones and these open panels. */
async function drawn(drones: Label[], covers: readonly Rect[]): Promise<Label[]> {
  const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
  await view.load(miniLayout);
  view.covered = () => covers;
  const internal = view as unknown as Internal;
  internal.droneLabels = () => drones.map((l) => ({ ...l }));
  const texts = new Set(drones.map((l) => l.text));
  return internal.labelsFor(internal.system, 0, view.homePose(0)!, null, EMPTY_PLAN).filter((l) => texts.has(l.text));
}
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inFrame = (b: Rect) => b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H;

describe('drone labels moved clear of an open panel stay clear of each other (#186, Qodo 82d96bd2)', () => {
  it('two drone labels under the panel, one just above the other, are drawn apart, both clear of it', async () => {
    // alone, each moves down to just below the panel (its shortest way out): the same spot
    const got = await drawn([drone('claude', 200, 600), drone('inferred', 200, 612)], [PANEL]);
    expect(got.map((l) => l.text)).toEqual(['claude', 'inferred']);
    const [a, b] = got.map((l) => labelBox(l, PX));
    expect(overlaps(a!, b!), 'the two drone labels overlap').toBe(false);
    for (const box of [a!, b!]) {
      expect(overlaps(box, PANEL), 'a drone label under the panel').toBe(false);
      expect(inFrame(box)).toBe(true);
    }
  });

  it('a drone label moved clear of the panel never lands on one that needed no move', async () => {
    // just below the panel, where the label under it would go alone (down is its shortest way out)
    const below = drone('inferred', 200, PANEL.y + PANEL.h + 2 * PX + PX);
    const got = await drawn([drone('claude', 200, 600), below], [PANEL]);
    expect(got[1]).toEqual(below); // the one clear of the panel stays exactly where it was
    expect(overlaps(labelBox(got[0]!, PX), labelBox(got[1]!, PX))).toBe(false);
    expect(overlaps(labelBox(got[0]!, PX), PANEL)).toBe(false);
  });

  it('leaves drone labels clear of every panel exactly where they were', async () => {
    const labels = [drone('claude', 900, 100), drone('inferred', 900, 300)];
    for (const covers of [[], [PANEL]]) expect(await drawn(labels, covers)).toEqual(labels);
  });
});
