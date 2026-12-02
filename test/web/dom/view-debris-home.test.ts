// #372 (Qodo aec6cb28 on PR #273): turning reduced motion on mid-sweep cuts every debris sweep to its end
// (View.reducedMotion → DebrisState.settle). When a sweeping piece was its body's last, its debris shell goes with
// it, so Home's framing moves (SystemScene.startExtras), but the view never called onHomeMoved, and an idle camera
// at Home stayed framed round a shell that is gone. A sweep that ends by itself (View.draw → DebrisState.prepare)
// and a shell that comes or goes on setDebris already say so. The real view over a fake renderer.
// Fails on session/week1 476fd4c7.
import { describe, expect, it, vi } from 'vitest';
import { drawables } from '../../../web/src/debris/select.js';
import { miniDebris, miniLayout } from '../../fixtures/contract/mini.js';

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

const HEAD = miniLayout.source.head;
const items = drawables(miniDebris);
const docs = miniLayout.planets.find((p) => p.path === 'docs')!.dirId;

describe('View.reducedMotion: a sweep cut short that takes a body\'s last piece reframes Home (#372)', () => {
  async function sweepingDocs() {
    const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout);
    const moved = vi.fn();
    view.onHomeMoved = moved;
    expect(view.setDebris(items, HEAD)).toBe(true);
    expect(view.model?.debrisHomes).toContain(docs);
    moved.mockClear();
    // docs' pieces go on the next load of the same scan: they break apart, and its shell stays while they do
    expect(view.setDebris(items.filter((it) => it.home !== docs), HEAD)).toBe(true);
    expect(view.model?.debrisHomes, 'still sweeping: the shell stays').toContain(docs);
    expect(moved).not.toHaveBeenCalled();
    return { view, moved };
  }

  it('turning reduced motion on drops the shell and says Home moved, once', async () => {
    const { view, moved } = await sweepingDocs();
    const before = view.homePose(0);
    view.reducedMotion = true;
    expect(view.model?.debrisHomes, 'the sweep cut to its end: the shell went').not.toContain(docs);
    expect(view.homePose(0), 'Home frames what is drawn now').not.toEqual(before);
    expect(moved, 'Home moved: a camera still at Home goes there again').toHaveBeenCalledTimes(1);
  });

  it('says nothing when no sweep was running, or reduced motion was already on (control)', async () => {
    const { view, moved } = await sweepingDocs();
    view.reducedMotion = true;
    moved.mockClear();
    view.reducedMotion = true;
    view.reducedMotion = false;
    expect(moved).not.toHaveBeenCalled();
  });
});
