// Two-finger pan (the human, 2026-12-03: "click with two fingers and drag to pan"): which wheel events pan and
// which zoom (ui/gesture.ts), the pan maths (camera/pan.ts: a screen drag → a camera shift parallel to the
// screen, scaled by the camera speed), and how the rig composes a pan with focus.
import { describe, expect, it } from 'vitest';
import { panMove, panOf, panShift } from '../../web/src/camera/pan.js';
import { basis, eyeOf, PARKED_POSE, project, type OrbitPose } from '../../web/src/camera/pose.js';
import { FreeFlightRig, MIN_FOCUS_DIST } from '../../web/src/camera/rig.js';
import { BURST_GAP_MS, classifyWheel, isMac, MAC_NOTCH, pressMode, wheelDevice, type WheelBurst, type WheelSample } from '../../web/src/ui/gesture.js';
import { add, length, sub, type Sphere, type Vec3 } from '../../web/src/model/vec.js';

const wheel = (o: Partial<WheelSample>): WheelSample => ({ deltaMode: 0, deltaX: 0, deltaY: 0, ctrlKey: false, timeStamp: 1000, ...o });

describe('pointer presses (two-finger click = secondary)', () => {
  it('a primary press looks; middle and secondary pan; others do nothing', () => {
    expect([0, 1, 2, 3, 4, -1].map(pressMode)).toEqual(['look', 'pan', 'pan', null, null, null]);
  });
});

describe('the wheel classifier: pinch vs two-finger scroll vs mouse wheel', () => {
  it('reads each event for its device', () => {
    const rows: [Partial<WheelSample>, ReturnType<typeof wheelDevice>, string][] = [
      [{ deltaMode: 1, deltaY: 3 }, 'mouse', 'Firefox wheel: lines'],
      [{ deltaMode: 2, deltaY: 1 }, 'mouse', 'pages'],
      [{ deltaMode: 1, deltaX: 2, deltaY: 0 }, 'mouse', 'lines win over sideways motion'],
      [{ deltaY: MAC_NOTCH }, 'mouse', 'one macOS notch (Chrome, Safari)'],
      [{ deltaY: -3 * MAC_NOTCH }, 'mouse', 'three macOS notches, either way'],
      [{ deltaX: 1, deltaY: 7 }, 'trackpad', 'sideways motion'],
      [{ deltaX: -0.5, deltaY: 0 }, 'trackpad', 'sideways only'],
      [{ deltaY: 2 }, 'trackpad', 'a slow start: smaller than any notch'],
      [{ deltaY: -0.25 }, 'trackpad', 'a momentum tail'],
      [{ deltaY: 100 }, null, "Chrome's Windows notch, or a fast vertical scroll"],
      [{ deltaY: 4 }, null, 'exactly 4 px is not below a notch'],
      [{ deltaY: 0 }, null, 'nothing moved'],
    ];
    for (const [e, want, why] of rows) expect(wheelDevice(wheel(e)), why).toBe(want);
  });

  it('on macOS, where a wheel\'s pixel steps are whole notches, any other pixel step is a trackpad (Qodo local r1 381af539)', () => {
    // Chrome on macOS snaps a mostly vertical two-finger scroll to deltaX 0, with steps over 4 px
    for (const y of [12, -40, 100, 4, 7.5]) expect(wheelDevice(wheel({ deltaY: y }), true), String(y)).toBe('trackpad');
    expect(wheelDevice(wheel({ deltaY: 2 * MAC_NOTCH }), true), 'a notch is still a mouse').toBe('mouse');
    expect(wheelDevice(wheel({ deltaMode: 1, deltaY: 3 }), true), 'Firefox lines are still a mouse').toBe('mouse');
    expect(wheelDevice(wheel({ deltaY: 0 }), true)).toBe(null);
    expect(wheelDevice(wheel({ deltaY: 100 }), false), 'elsewhere 100 px is a Windows notch: unknown').toBe(null);
    // so a vertical-only scroll pans from its first event to the end of its momentum
    let b: WheelBurst | null = null;
    for (const [t, y] of [[0, 9], [16, 24], [32, 60], [48, 31], [64, 12]] as const) {
      const r = classifyWheel(wheel({ timeStamp: t, deltaY: y }), b, true);
      expect(r.action, `${t} ms`).toBe('pan');
      b = r.burst;
    }
    expect(classifyWheel(wheel({ deltaY: 3 * MAC_NOTCH }), null, true).action, 'a Mac mouse wheel zooms').toBe('zoom');
    expect(classifyWheel(wheel({ ctrlKey: true, deltaY: 12 }), null, true).action, 'a pinch zooms').toBe('zoom');
    expect(classifyWheel(wheel({ deltaY: 24 }), null).action, 'off macOS, no evidence: zoom').toBe('zoom');
  });

  it('knows macOS by navigator.platform (iPadOS with a trackpad says MacIntel too)', () => {
    expect(['MacIntel', 'Macintosh', 'Win32', 'Linux x86_64', ''].map(isMac)).toEqual([true, true, false, false, false]);
  });

  it('a pinch (ctrlKey) zooms, whatever its deltas, and leaves the burst\'s device alone', () => {
    const prev: WheelBurst = { device: 'trackpad', last: 990 };
    expect(classifyWheel(wheel({ ctrlKey: true, deltaY: 1.5 }), prev)).toEqual({ action: 'zoom', burst: { device: 'trackpad', last: 1000 } });
    expect(classifyWheel(wheel({ ctrlKey: true, deltaX: 3, deltaY: 2 }), null).action).toBe('zoom');
    expect(classifyWheel(wheel({ ctrlKey: true, deltaMode: 1, deltaY: 1 }), null).action, 'ctrl and a mouse wheel').toBe('zoom');
  });

  it('a mouse wheel keeps zooming, as the wheel always did', () => {
    expect(classifyWheel(wheel({ deltaMode: 1, deltaY: 3 }), null).action).toBe('zoom');
    expect(classifyWheel(wheel({ deltaY: 2 * MAC_NOTCH }), null).action).toBe('zoom');
    expect(classifyWheel(wheel({ deltaY: 100 }), null).action, 'no evidence: zoom').toBe('zoom');
    // a mouse burst stays a mouse burst: its ambiguous notches zoom
    expect(classifyWheel(wheel({ deltaY: 100 }), { device: 'mouse', last: 950 }).action).toBe('zoom');
  });

  it('a two-finger scroll pans once it shows a trackpad, momentum included, until the burst ends', () => {
    let b: WheelBurst | null = null;
    const seq: [Partial<WheelSample>, 'zoom' | 'pan'][] = [
      [{ timeStamp: 0, deltaY: 2 }, 'pan'], // a slow start
      [{ timeStamp: 16, deltaY: 12 }, 'pan'], // ambiguous alone, a trackpad by its burst
      [{ timeStamp: 32, deltaX: 3, deltaY: 30 }, 'pan'],
      [{ timeStamp: 48, deltaY: 40 }, 'pan'], // momentum: no sideways motion
      [{ timeStamp: 64, ctrlKey: true, deltaY: 2 }, 'zoom'], // a pinch mid-burst still zooms
      [{ timeStamp: 80, deltaY: 20 }, 'pan'], // and the scroll goes on panning
      [{ timeStamp: 80 + BURST_GAP_MS, deltaY: 20 }, 'zoom'], // a pause ends the burst: no evidence, zoom
    ];
    for (const [e, want] of seq) {
      const r = classifyWheel(wheel(e), b);
      expect(r.action, JSON.stringify(e)).toBe(want);
      b = r.burst;
    }
  });

  it('a burst is ordered by the events\' own times: an out-of-order time starts afresh', () => {
    expect(classifyWheel(wheel({ timeStamp: 10, deltaY: 20 }), { device: 'trackpad', last: 50 }).action).toBe('zoom');
    expect(classifyWheel(wheel({ timeStamp: 50 + BURST_GAP_MS - 1, deltaY: 20 }), { device: 'trackpad', last: 50 }).action).toBe('pan');
  });

  it('a mouse notch inside a trackpad burst zooms: its own evidence wins', () => {
    const r = classifyWheel(wheel({ deltaY: MAC_NOTCH }), { device: 'trackpad', last: 990 });
    expect(r).toEqual({ action: 'zoom', burst: { device: 'mouse', last: 1000 } });
  });
});

/** Where a world point is on a W×H CSS view from a pose, in CSS px (x right, y down), as picking maps it. */
const W = 1280, H = 720;
const onScreen = (p: OrbitPose, pt: Vec3) => { const q = project(p, pt)!; return { x: ((q.x + 1) / 2) * W, y: ((1 - q.y) / 2) * H }; };
const moved = (p: OrbitPose, m: Vec3): OrbitPose => ({ ...p, target: add(p.target, m) });

describe('the pan maths: a screen drag → a camera shift parallel to the screen', () => {
  const pose: OrbitPose = { target: [1, -2, 3], yaw: 0.7, pitch: 0.3, dist: 12 };

  it('turns CSS px into normalised device units over the view, and refuses an empty view', () => {
    expect(panOf(64, -36, W, H)).toEqual([0.1, -0.1]);
    expect(panOf(5, 5, 0, H)).toEqual([0, 0]);
  });

  it('at 1× the target point follows the pointer exactly, both axes', () => {
    for (const [dx, dy] of [[100, 0], [0, 60], [-40, 25]] as const) {
      const before = onScreen(pose, pose.target);
      const after = onScreen(moved(pose, panMove(pose, panOf(dx, dy, W, H), 1)), pose.target);
      expect(after.x - before.x, `x for ${dx},${dy}`).toBeCloseTo(dx, 6);
      expect(after.y - before.y, `y for ${dx},${dy}`).toBeCloseTo(dy, 6);
    }
  });

  it('translates only: the eye moves with the target, parallel to the screen', () => {
    const m = panMove(pose, panOf(30, -20, W, H), 1);
    const b = basis(pose.yaw, pose.pitch);
    expect(m[0] * b.fwd[0] + m[1] * b.fwd[1] + m[2] * b.fwd[2]).toBeCloseTo(0, 12);
    expect(length(m)).toBeGreaterThan(0);
  });

  it('scales with the camera speed (T1)', () => {
    const pan = panOf(50, 30, W, H);
    const one = panMove(pose, pan, 1);
    for (const k of [0.5, 1.5, 2]) {
      const got = panMove(pose, pan, k);
      for (let i = 0; i < 3; i++) expect(got[i]).toBeCloseTo(one[i]! * k, 12);
      expect(panShift(pose, pan, k)[0]).toBeCloseTo(panShift(pose, pan, 1)[0] * k, 12);
    }
  });
});

describe('the rig pans', () => {
  const pan = panOf(120, -45, W, H);

  it('in free flight: moves the camera parallel to the screen, never turns or zooms it, in one step', () => {
    const rig = new FreeFlightRig(PARKED_POSE);
    expect(rig.step({ pan }, 16)).toBe(true);
    const p = rig.pose();
    expect([p.yaw, p.pitch, p.dist]).toEqual([PARKED_POSE.yaw, PARKED_POSE.pitch, PARKED_POSE.dist]);
    expect(p.target).toEqual(add(PARKED_POSE.target, panMove(PARKED_POSE, pan, 1)));
    expect(rig.moving(), 'direct: no glide, so reduced motion sees it at once').toBe(false);
    expect(rig.step({ pan: [0, 0] }, 16), 'a zero pan is no input').toBe(false);
  });

  it('at the camera speed', () => {
    const rig = new FreeFlightRig(PARKED_POSE);
    rig.speed = 2;
    rig.step({ pan }, 16);
    expect(length(sub(rig.pose().target, PARKED_POSE.target))).toBeCloseTo(2 * length(panMove(PARKED_POSE, pan, 1)), 12);
  });

  describe('with a planet focused', () => {
    const body: Sphere = { centre: [6, 0, -4], radius: 1.5 };
    const focusedRig = () => { const r = new FreeFlightRig(PARKED_POSE); r.focus(body, true); return r; };

    it('keeps the focus and slides the planet across the screen with the pointer', () => {
      const rig = focusedRig();
      const before = onScreen(rig.pose(), body.centre);
      rig.step({ pan }, 16);
      expect(rig.focused()).toBe(true);
      const after = onScreen(rig.pose(), body.centre);
      expect(after.x - before.x).toBeCloseTo(120, 6);
      expect(after.y - before.y).toBeCloseTo(-45, 6);
    });

    it('then orbiting and zooming turn round the planet, held where the pan put it, and never enter it', () => {
      const rig = focusedRig();
      rig.step({ pan }, 16);
      const at = onScreen(rig.pose(), body.centre);
      expect(at.x, 'the pan moved it off the middle').toBeCloseTo(W / 2 + 120, 6);
      rig.step({ drag: [80, -30] }, 16);
      expect(onScreen(rig.pose(), body.centre).x).toBeCloseTo(at.x, 6);
      expect(onScreen(rig.pose(), body.centre).y).toBeCloseTo(at.y, 6);
      for (let i = 0; i < 20; i++) rig.step({ wheel: -2000 }, 16); // zoom all the way in
      expect(rig.pose().dist).toBeCloseTo(body.radius * MIN_FOCUS_DIST, 9);
      expect(length(sub(eyeOf(rig.pose()), body.centre))).toBeGreaterThanOrEqual(body.radius * MIN_FOCUS_DIST);
      expect(onScreen(rig.pose(), body.centre).x).toBeCloseTo(at.x, 6);
    });

    it('follows the planet as it moves, keeping the pan', () => {
      const rig = focusedRig();
      rig.step({ pan }, 16);
      const at = onScreen(rig.pose(), body.centre);
      expect(at.y, 'the pan moved it off the middle').toBeCloseTo(H / 2 - 45, 6);
      const next: Sphere = { centre: [6.5, 0.2, -3.5], radius: 1.5 };
      expect(rig.track(next)).toBe(true);
      expect(onScreen(rig.pose(), next.centre).x).toBeCloseTo(at.x, 6);
      expect(onScreen(rig.pose(), next.centre).y).toBeCloseTo(at.y, 6);
    });

    it('the next focus (]) frames its planet centred again; Esc stays where the pan left the camera', () => {
      const rig = focusedRig();
      rig.step({ pan }, 16);
      const other: Sphere = { centre: [-5, 0, 2], radius: 1 };
      rig.focus(other, true);
      expect(rig.pose().target).toEqual(other.centre);
      rig.step({ pan }, 16);
      const panned = rig.pose();
      expect(onScreen(panned, other.centre).x, 'panned off the middle').toBeCloseTo(W / 2 + 120, 6);
      rig.focus(null, true);
      expect(rig.focused()).toBe(false);
      expect(rig.pose()).toBe(panned);
    });

    it('a pan during a glide cuts to its end, then pans (reduced motion has no glide to cut)', () => {
      const rig = new FreeFlightRig(PARKED_POSE);
      rig.focus(body, false);
      expect(rig.moving()).toBe(true);
      rig.step({ pan }, 16);
      expect(rig.moving()).toBe(false);
      expect(onScreen(rig.pose(), body.centre).x).toBeCloseTo(W / 2 + 120, 6);
    });
  });
});
