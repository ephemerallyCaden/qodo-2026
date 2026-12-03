// The overlay's read-back (perf): fitting a call chain's or constellation's rails around the scene reads the internal
// target back, a synchronous readPixels that stalls the main thread. A redraw of the same frame from the same pose with
// the same scene (a hover, a label, a panel that moved) fits to the same pixels, so it reuses the last read-back; a
// new frame, pose or scene reads again, and a plan with nothing to fit never reads. The real view over a fake pass
// that counts its reads.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startPose } from '../../../web/src/camera/pose.js';
import { systemModel } from '../../../web/src/model/system.js';
import { miniLayout } from '../../fixtures/contract/mini.js';

const gl = vi.hoisted(() => ({ reads: 0, overlays: 0 }));

vi.mock('../../../web/src/render/pixel.js', () => ({
  PixelPass: class {
    width = 320;
    height = 180;
    scale = 4;
    canvas = { width: 1280, height: 720, style: { width: '1280px', height: '720px' }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
    renderer = { info: { programs: [] }, compileAsync: () => Promise.resolve() };
    shaderErrorsOf() { return []; }
    compileOverlay() {}
    resize(h: number) { this.height = h; }
    render(_scene: unknown, _camera: unknown, overlay?: (pixels: () => Uint8Array) => Uint8Array | null) {
      const over = overlay?.(() => { gl.reads++; return new Uint8Array(this.width * this.height * 4); }) ?? null;
      if (over) gl.overlays++;
      return { drawCalls: 0, triangles: 0, width: this.width, height: this.height };
    }
  },
}));
vi.mock('../../../web/src/labels/overlay.js', async (original) => ({
  ...(await original<typeof import('../../../web/src/labels/overlay.js')>()),
  LabelLayer: class { px = 2; canvas = {}; resize() {} draw() {} },
}));

const { View } = await import('../../../web/src/view.js');
const [p0, p1] = miniLayout.planets.map((p) => p.dirId);

describe('the overlay\'s read-back of the scene', () => {
  beforeEach(() => { gl.reads = 0; gl.overlays = 0; });

  it('is read once per frame drawn, and reused by a redraw of the same frame, pose and scene', async () => {
    const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout, null, { animate: false });
    const pose = startPose(systemModel(miniLayout));
    view.setChain([p0!, p1!]); // #204: a chain's rails, fitted around what the scene drew
    view.draw(0, pose, null);
    expect(gl.overlays, 'the chain draws').toBe(1);
    expect(gl.reads).toBe(1);
    view.draw(0, pose, null); // a hover or a panel redraws the still frame
    view.draw(0, pose, null);
    expect(gl.reads, 'the same frame, pose and scene: no second readPixels').toBe(1);
    view.draw(1, pose, null);
    expect(gl.reads, 'a new frame reads again').toBe(2);
    view.draw(1, { ...pose, yaw: pose.yaw + 0.1 }, null);
    expect(gl.reads, 'a new pose reads again').toBe(3);
    view.depthFade = false;
    view.draw(1, { ...pose, yaw: pose.yaw + 0.1 }, null);
    expect(gl.reads, 'a scene drawn differently reads again').toBe(4);
    view.artefacts = true; // the glitch switch toggled while the frame and pose hold (reduced motion, pause)
    view.draw(1, { ...pose, yaw: pose.yaw + 0.1 }, null);
    expect(gl.reads, 'the planet artefacts on: the surface drew differently, so it reads again').toBe(5);
  });

  it('is never read when the overlay has nothing to fit', async () => {
    const view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout, null, { animate: false });
    const pose = startPose(systemModel(miniLayout));
    for (let f = 0; f < 5; f++) view.draw(f, pose, 0); // a planet in focus, no co-change and no chain
    expect(gl.reads).toBe(0);
  });
});
