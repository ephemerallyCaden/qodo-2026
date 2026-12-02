// Camera and mouse speed (accessibility-settings.md T1): its prefs key, checked on its own and kept in the one record,
// and the rig it scales: at 1× exactly as before, each factor scaling a drag's turn, the wheel's zoom and the fly
// keys' flight, with the slowest flight still MIN_FLY_SPEED. The render hook never reads it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PARKED_POSE, type OrbitPose } from '../../../web/src/camera/pose.js';
import { FreeFlightRig, MIN_FLY_SPEED, type RigInput } from '../../../web/src/camera/rig.js';
import { cameraSpeed, followCameraSpeed } from '../../../web/src/settings/camera.js';
import { CAMERA_SPEEDS, DEFAULT_PREFS, readPrefs, startPrefs } from '../../../web/src/ui/prefs.js';

const record = (o: Record<string, unknown>) => ({ getItem: () => JSON.stringify({ v: 1, ...o }), setItem: () => {} });
afterEach(() => {
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
  vi.stubGlobal('localStorage', null);
  startPrefs('?test=1');
  vi.unstubAllGlobals();
});

describe('the camera speed key (T1)', () => {
  it('defaults to 1×, takes each step, and falls back to 1× alone for anything else', () => {
    expect(DEFAULT_PREFS.cameraSpeed).toBe('1');
    for (const s of CAMERA_SPEEDS) expect(readPrefs(record({ cameraSpeed: s })).cameraSpeed).toBe(s);
    for (const bad of [2, '3', '1x', '', null]) {
      const got = readPrefs(record({ cameraSpeed: bad, font: 'plain' }));
      expect(got.cameraSpeed, JSON.stringify(bad)).toBe('1');
      expect(got.font, 'the key beside it still applies').toBe('plain');
    }
  });

  it('is what the rig follows, at once', () => {
    vi.stubGlobal('document', { documentElement: { dataset: {} } });
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
    startPrefs('');
    const rig = { speed: 7 };
    followCameraSpeed(rig);
    expect(rig.speed).toBe(1);
    cameraSpeed.set('1.5');
    expect(rig.speed).toBe(1.5);
  });
});

describe('the rig at a camera speed (T1)', () => {
  const after = (speed: number, input: RigInput, dtMs = 100, from: OrbitPose = PARKED_POSE) => {
    const rig = new FreeFlightRig(from);
    rig.speed = speed;
    rig.step(input, dtMs);
    return rig.pose();
  };
  const moved = (a: OrbitPose, b: OrbitPose) => Math.hypot(...a.target.map((v, i) => v - b.target[i]!));

  it('at 1× is the rig as it was', () => {
    const input: RigInput = { drag: [10, 4], wheel: 30, keys: new Set(['up'] as const) };
    const plain = new FreeFlightRig(PARKED_POSE);
    expect(plain.speed).toBe(1);
    plain.step(input, 100);
    expect(after(1, input)).toEqual(plain.pose());
  });

  it('scales a drag\'s turn, the wheel and flight by its factor', () => {
    const turn = (k: number) => PARKED_POSE.yaw - after(k, { drag: [10, 0] }).yaw;
    expect(turn(2)).toBeCloseTo(2 * turn(1), 12);
    expect(turn(0.5)).toBeCloseTo(0.5 * turn(1), 12);
    const wheel = (k: number) => moved(after(k, { wheel: 100 }), PARKED_POSE);
    expect(wheel(2)).toBeCloseTo(2 * wheel(1), 9);
    const fly = (k: number) => moved(after(k, { keys: new Set(['forward'] as const) }), PARKED_POSE);
    expect(fly(2)).toBeCloseTo(2 * fly(1), 9); // PARKED_POSE's distance flies above the floor at every factor here
    expect(fly(0.5)).toBeCloseTo(0.5 * fly(1), 9);
  });

  it('never flies slower than the floor, so the camera still outruns an orbit', () => {
    const near: OrbitPose = { ...PARKED_POSE, dist: 0.1 };
    expect(moved(after(0.5, { keys: new Set(['forward'] as const) }, 1000, near), near)).toBeCloseTo(MIN_FLY_SPEED, 9);
  });
});
