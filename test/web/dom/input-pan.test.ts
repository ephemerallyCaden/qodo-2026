// Two-finger pan at the input boundary (ui/input.ts): a secondary press (a trackpad's two-finger click) or a
// middle one drags a pan and never clicks; a primary press still looks and clicks; the map canvas never opens
// the browser's context menu; a pinch and a mouse wheel zoom while a two-finger scroll pans. Vitest has no DOM,
// so the canvas is a stub with just what Input reads.
import { describe, expect, it } from 'vitest';
import { Input } from '../../../web/src/ui/input.js';

type Listener = (e: Record<string, unknown>) => void;
function canvas(w = 1280, h = 720, platform = 'Win32') {
  const listeners = new Map<string, Listener>();
  const el = {
    addEventListener: (type: string, fn: Listener) => listeners.set(type, fn),
    focus: () => {},
    setPointerCapture: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }),
  };
  const clicks: [number, number][] = [];
  const input = new Input(el as unknown as HTMLElement, { wake: () => {}, click: (x, y) => clicks.push([x, y]), cycle: () => {}, release: () => {}, home: () => {} }, platform);
  const fire = (type: string, o: Record<string, unknown> = {}) => {
    let prevented = false;
    listeners.get(type)!({ pointerId: 1, clientX: 0, clientY: 0, movementX: 0, movementY: 0, preventDefault: () => { prevented = true; }, ...o });
    return prevented;
  };
  return { input, fire, clicks, listeners };
}

describe('pointer presses', () => {
  it('a secondary drag pans by its CSS px over the view, and never turns or clicks', () => {
    const c = canvas();
    c.fire('pointerdown', { button: 2 });
    c.fire('pointermove', { movementX: 64, movementY: -36 });
    c.fire('pointerup', {});
    expect(c.input.take()).toMatchObject({ drag: [0, 0], wheel: 0, pan: [0.1, -0.1] });
    c.fire('pointerdown', { button: 2 }); // a two-finger click that barely moves is not a click either
    c.fire('pointerup', { clientX: 10, clientY: 10 });
    expect(c.clicks).toEqual([]);
  });

  it('a middle drag pans too, and its press stops the browser\'s autoscroll', () => {
    const c = canvas();
    expect(c.fire('pointerdown', { button: 1 })).toBe(true);
    c.fire('pointermove', { movementX: -128, movementY: 72 });
    expect(c.input.busy()).toBe(true);
    c.fire('pointerup', {});
    expect(c.input.take().pan).toEqual([-0.2, 0.2]);
  });

  it('a primary drag still looks, and a primary press still clicks', () => {
    const c = canvas();
    expect(c.fire('pointerdown', { button: 0 })).toBe(false);
    c.fire('pointermove', { movementX: 30, movementY: 5 });
    c.fire('pointerup', {});
    expect(c.input.take()).toMatchObject({ drag: [30, 5], pan: [0, 0] });
    c.fire('pointerdown', { button: 0 });
    c.fire('pointerup', { clientX: 7, clientY: 9 });
    expect(c.clicks).toEqual([[7, 9]]);
  });

  it('a cancelled pan never moves the camera', () => {
    const c = canvas();
    c.fire('pointerdown', { button: 2 });
    c.fire('pointermove', { movementX: 50, movementY: 50 });
    c.fire('pointercancel', {});
    expect(c.input.take().pan).toEqual([0, 0]);
  });

  it('the map canvas never opens the browser\'s context menu', () => {
    expect(canvas().fire('contextmenu')).toBe(true);
  });
});

describe('the wheel', () => {
  const wheel = (o: Record<string, unknown>) => ({ deltaMode: 0, deltaX: 0, deltaY: 0, ctrlKey: false, timeStamp: 100, ...o });

  it('a pinch zooms', () => {
    const c = canvas();
    c.fire('wheel', wheel({ ctrlKey: true, deltaY: 3 }));
    expect(c.input.take()).toMatchObject({ wheel: 3, pan: [0, 0] });
  });

  it('a mouse wheel zooms, lines as 16 px', () => {
    const c = canvas();
    c.fire('wheel', wheel({ deltaMode: 1, deltaY: 3 }));
    c.fire('wheel', wheel({ deltaY: 100, timeStamp: 900 }));
    expect(c.input.take()).toMatchObject({ wheel: 148, pan: [0, 0] });
  });

  it('a two-finger scroll pans, the content following the fingers, momentum included', () => {
    const c = canvas();
    expect(c.fire('wheel', wheel({ deltaX: 64, deltaY: 0 })), 'the page never scrolls or zooms').toBe(true);
    c.fire('wheel', wheel({ deltaY: 36, timeStamp: 116 })); // momentum: vertical only, a trackpad by its burst
    const got = c.input.take();
    expect(got.wheel).toBe(0);
    expect(got.pan![0]).toBeCloseTo(-0.1, 12);
    expect(got.pan![1]).toBeCloseTo(-0.1, 12);
  });

  it('on a Mac, a vertical-only two-finger scroll pans from its first event; a Mac mouse notch still zooms', () => {
    const mac = canvas(1280, 720, 'MacIntel');
    mac.fire('wheel', wheel({ deltaY: 36 }));
    expect(mac.input.take()).toMatchObject({ wheel: 0, pan: [0, -0.1] });
    mac.fire('wheel', wheel({ deltaY: 4.000244140625, timeStamp: 900 }));
    expect(mac.input.take()).toMatchObject({ wheel: 4.000244140625, pan: [0, 0] });
    const win = canvas(1280, 720, 'Win32');
    win.fire('wheel', wheel({ deltaY: 36 }));
    expect(win.input.take(), 'elsewhere it may be a mouse notch: it zooms').toMatchObject({ wheel: 36, pan: [0, 0] });
  });
});
