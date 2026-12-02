// The constellation's names stacked under a planet label (#211) and the open panels (#198, Qodo c7c25156): a planet
// label moves clear of an open panel, but a name stacked under it can be wider than the label and reach back under
// the panel. The stack moves clear too, as one; one clear of every panel stays exactly where it was. The view's own
// coLabels, over the mini layout, with a hand-made plan (the focused file and one partner named under it).
import { describe, expect, it, vi } from 'vitest';
import type { CoFile, CoIndex } from '../../../web/src/cochange/model.js';
import type { Plan } from '../../../web/src/cochange/overlay.js';
import { labelBox, lineHeight, type Label } from '../../../web/src/labels/overlay.js';
import type { Placed, Rect } from '../../../web/src/labels/place.js';
import type { SystemScene } from '../../../web/src/render/scene.js';
import { miniLayout } from '../../fixtures/contract/mini.js';

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = { info: { programs: [] }, compileAsync: () => Promise.resolve() };
    takeShaderErrors() { return []; }
    compileOverlay() {}
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; },
}));

const { View } = await import('../../../web/src/view.js');
const PX = 2, W = 1280, H = 720;
const FILE = 'f_000000000001', PARTNER = 'f_000000000002';

type CoLabels = (s: SystemScene, pose: unknown, plan: Plan, placed: readonly Placed[], W: number, H: number, px: number, lh: number, covers: readonly Rect[]) => Label[];
async function names(at: Placed, covers: readonly Rect[]): Promise<Label[]> {
  const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
  await view.load(miniLayout);
  const internal = view as unknown as { coIndex: CoIndex; system: SystemScene; coLabels: CoLabels };
  const file: CoFile = { fileId: FILE, path: 'src/a.ts', spot: { body: 0 } as CoFile['spot'], testOf: null }; // on planet 0, the focus
  internal.coIndex = { files: new Map([[FILE, file]]), partners: new Map(), flags: [], unplacedFlags: 0 };
  const plan = { focus: { planet: 0, file: FILE }, lines: [], arrows: [], flags: [], ticks: [], tests: false, byFile: false,
    named: [{ fileId: PARTNER, path: 'src/a-much-longer-partner-name-than-its-planet.ts', spot: null, testOf: null }] } as Plan;
  return internal.coLabels.call(view, internal.system, null, plan, [at], W, H, PX, lineHeight(PX), covers);
}
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('the constellation names under a planet label and the open panels (#198, Qodo c7c25156)', () => {
  // a panel whose left edge is just right of a short planet label centred at x 600: the label is clear of it, the names aren't
  const panel: Rect = { x: 640, y: 0, w: 640, h: 720 };
  const at: Placed = { i: 0, x: 600, y: 300 };

  it('moves a stack that reaches under an open panel clear of it, as one, its lines still stacked', async () => {
    const got = await names(at, [panel]);
    expect(got.map((l) => l.text)).toEqual(['src/a.ts', 'with src/a-much-longer-partner-name-than-its-planet.ts']);
    for (const l of got) expect(overlaps(labelBox(l, PX), panel), `"${l.text}" under the panel`).toBe(false);
    expect(got[1]!.y - got[0]!.y).toBe(lineHeight(PX));
    expect(got[1]!.x).toBe(got[0]!.x);
  });

  it('leaves a stack clear of every panel exactly where it was: under its planet label', async () => {
    const lh = lineHeight(PX);
    for (const covers of [[], [{ x: 0, y: 600, w: 200, h: 120 }]]) {
      const got = await names(at, covers);
      expect(got.map((l) => [l.x, l.y])).toEqual([[at.x, at.y + lh], [at.x, at.y + 2 * lh]]);
    }
  });
});
