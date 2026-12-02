// "No flashes" (accessibility settings S8): with it on, a fog change and a swept piece of debris snap to their end,
// as under reduced motion (no clear or refog front, so no planet-clear pulse, and no sweep with its teal flash),
// while the loop runs on. Off, both play as before. Driven through the real View with a fake renderer, as
// view-load-race.test.ts does.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FogView } from '../../../src/core/contract/fog.js';
import { drawables } from '../../../web/src/debris/select.js';
import { miniDebris, miniFog, miniLayout } from '../../fixtures/contract/mini.js';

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
type ViewT = InstanceType<typeof View>;

const head = miniLayout.source.head;
/** miniFog with every fogged file charted clear: a change that plays a clear front where one is allowed. */
const charted: FogView = { ...miniFog, files: miniFog.files.map((f) => ({ ...f, state: 'clear', reasons: [], since: null })) };
const fronts = (view: ViewT) => (view as unknown as { fogs: { events: unknown[] } }).fogs.events.length;
const sweeps = (view: ViewT) => (view as unknown as { debris: { sweeps: unknown[] } }).debris.sweeps.length;

describe('no flashes (S8)', () => {
  let view: ViewT;
  beforeEach(async () => {
    view = new View({} as HTMLCanvasElement, {} as HTMLCanvasElement);
    await view.load(miniLayout, miniFog);
  });

  it('off: a charted file plays its clear front (the default, unchanged)', () => {
    expect(view.applyFog(charted, view.fogTicket())).toBe(true);
    expect(fronts(view)).toBeGreaterThan(0);
  });

  it('on: the same change snaps, with no front and so no planet-clear pulse', () => {
    view.noFlashes = true;
    expect(view.applyFog(charted, view.fogTicket())).toBe(true);
    expect(fronts(view)).toBe(0);
    expect(view.fogChange.cleared, 'the change still counts, so it is still announced').toBeGreaterThan(0);
  });

  it('turning it on ends a front already running', () => {
    view.applyFog(charted, view.fogTicket());
    expect(fronts(view)).toBeGreaterThan(0);
    view.noFlashes = true;
    expect(fronts(view)).toBe(0);
  });

  it('a piece of debris gone on the next load sweeps when off, and simply goes when on', () => {
    const items = drawables(miniDebris);
    expect(items.length).toBeGreaterThan(1);
    const gone = items.slice(1);
    expect(view.setDebris(items, head)).toBe(true);
    expect(view.setDebris(gone, head)).toBe(true);
    expect(sweeps(view)).toBeGreaterThan(0);

    view.setDebris(items, head);
    view.noFlashes = true;
    expect(sweeps(view), 'turning it on ends a sweep already running').toBe(0);
    view.setDebris(gone, head);
    expect(sweeps(view)).toBe(0);
  });
});
