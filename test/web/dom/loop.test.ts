// debug/perf (the demo "very laggy" after #440): a wake() asked for during a tick must not start a second
// requestAnimationFrame chain. The loop reschedules itself after the tick while it is active, so a tick that
// wakes it (live.ts: hover.tick() → mark → redraw() → loop.wake()) leaves two pending frames, and every
// further one adds another chain that never ends while motion is on: N ticks a display frame, N draws a
// frame while the camera moves.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startLoop } from '../../../web/src/loop.js';

let queue: Map<number, (ts: number) => void>;
let next: number;
const g = globalThis as unknown as { requestAnimationFrame?: unknown; cancelAnimationFrame?: unknown };
let saved: { r: unknown; c: unknown };

beforeEach(() => {
  queue = new Map();
  next = 1;
  saved = { r: g.requestAnimationFrame, c: g.cancelAnimationFrame };
  g.requestAnimationFrame = (cb: (ts: number) => void) => { const id = next++; queue.set(id, cb); return id; };
  g.cancelAnimationFrame = (id: number) => { queue.delete(id); };
});
afterEach(() => { g.requestAnimationFrame = saved.r; g.cancelAnimationFrame = saved.c; });

/** One display frame: runs every callback pending now, as the browser does; returns how many ran. */
function frame(ts: number): number {
  const now = [...queue.values()];
  queue.clear();
  for (const cb of now) cb(ts);
  return now.length;
}

describe('startLoop', () => {
  it('ticks once a display frame however often the tick wakes it', () => {
    let ticks = 0;
    const loop = startLoop(() => { ticks++; loop.wake(); }, () => true, () => true);
    const perFrame: number[] = [];
    for (let k = 0; k < 6; k++) { const before = ticks; frame(16.7 * k); perFrame.push(ticks - before); }
    expect(perFrame, 'ticks in each display frame').toEqual([1, 1, 1, 1, 1, 1]);
    loop.stop();
  });

  it('a single wake during one tick does not leave two frames pending', () => {
    let woke = false;
    const loop = startLoop(() => { if (!woke) { woke = true; loop.wake(); } }, () => true, () => true);
    frame(0); // the tick wakes the loop once (a hover target changed)
    expect(queue.size, 'frames pending after the tick').toBe(1);
    for (let k = 1; k < 5; k++) expect(frame(16.7 * k), `callbacks in frame ${k}`).toBe(1);
    loop.stop();
  });

  it('asleep (not active), a wake during the tick still schedules exactly one frame, and then it sleeps', () => {
    let wakeOnce = false, ticks = 0;
    const loop = startLoop(() => { ticks++; if (wakeOnce) { wakeOnce = false; loop.wake(); } }, () => false, () => false);
    expect(frame(0)).toBe(1); // the first tick; nothing woke it, so it sleeps
    expect(queue.size).toBe(0);
    loop.wake();
    wakeOnce = true;
    expect(frame(16.7)).toBe(1); // this tick wakes the loop once
    expect(queue.size, 'frames pending after the tick').toBe(1);
    expect(frame(33.4)).toBe(1);
    expect(queue.size, 'asleep again').toBe(0);
    expect(ticks).toBe(3);
    loop.stop();
  });
});
