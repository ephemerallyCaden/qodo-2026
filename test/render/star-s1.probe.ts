// Probe for #232 (star.spec.ts S1 near its 2-minute limit on CI): where S1's time goes, per frame, and what the same
// check costs when the frames are checked inside the page instead of shipped to Node one by one; then S1 as it was
// (every frame read back) and as star.spec.ts runs it now (checkPixels), each within the suite's 120 s. Opt-in, never
// in CI: `npx playwright test -c test/render/probe.config.ts test/render/star-s1.probe.ts` (PROBE_CPU=<rate>
// throttles the page's main thread, PROBE_FRAMES=<n> the frames timed per variant, default 240).
import { expect, test, type Page } from '@playwright/test';
import { palette } from '../../src/core/palette.js';
import type { RenderInput } from '../../src/core/contract/api.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { framingDistance, projectedRadius, toCameraPose, type OrbitPose } from '../../web/src/camera/pose.js';
import { LOOP_FRAMES } from '../../web/src/model/motion.js';
import { systemModel } from '../../web/src/model/system.js';
import { hex, LOW_RES, rgbaAt } from './frame.js';
import { checkPixels, MINI, openView, render, systemView } from './harness.js';
import { context } from '../../playwright.config.js';

const ALONE: LayoutV1 = { ...MINI, planets: [], star: { ...MINI.star, moonlets: [] } };
const CORE = palette.world.starDisc[4]!;
const N = Number(process.env['PROBE_FRAMES'] ?? '240');
const CPU_RATE = Number(process.env['PROBE_CPU'] ?? '1');
const starRadius = (l: LayoutV1) => systemModel(l).star.radius;
const pose: OrbitPose = { target: [0, 0, 0], yaw: 0.28, pitch: 0.16, dist: framingDistance(starRadius(ALONE), 0.45) };
const input: RenderInput = { layout: ALONE, camera: toCameraPose(pose), depthFade: false };
const disc = projectedRadius(starRadius(ALONE), pose.dist) * (LOW_RES.height / 2);
const W = LOW_RES.width, H = LOW_RES.height;
const middle = Array.from({ length: W * H }, (_, i) => i).filter((i) => Math.hypot((i % W) + 0.5 - W / 2, Math.floor(i / W) + 0.5 - H / 2) <= disc * 0.1);

async function throttle(page: Page): Promise<void> {
  if (CPU_RATE > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE });
}
const ms = (t: number) => `${t.toFixed(1)} ms`;

test('#232 profile: S1 per-frame phases, and the same check in the page', async ({ page, browser }) => {
  test.setTimeout(600_000);
  await throttle(page);
  const view = await openView(page, systemView());
  const frames = Array.from({ length: N }, (_, i) => i);

  // A: S1 as it is (harness render(): one evaluate per frame, the whole frame packed, base64'd and decoded in Node).
  let t = performance.now();
  const offA: number[] = [];
  for (let from = 0; from < N; from += 120) {
    for (const r of await render(view, input, frames.slice(from, from + 120))) offA.push(middle.filter((i) => hex(rgbaAt(r.pixels.rgba, i * 4)) !== CORE).length);
  }
  const totalA = performance.now() - t;

  // The page-side phases of one frame, as render() runs them.
  await page.evaluate((i) => window.__commet!.load(i), input);
  const phases = await page.evaluate(async (n) => {
    const hook = window.__commet!, sum = { draw: 0, read: 0, pack: 0 };
    for (let f = 0; f < n; f++) {
      let t0 = performance.now();
      await hook.renderFrame(f);
      sum.draw += performance.now() - t0; t0 = performance.now();
      const { rgba } = hook.lowResPixels(); // readPixels: waits for the GPU (scene + upscale), then the row flip into number[]
      sum.read += performance.now() - t0; t0 = performance.now();
      const bytes = new Uint8Array(rgba.length);
      for (let i = 0; i < rgba.length; i++) bytes[i] = rgba[i]!;
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      void btoa(bin);
      sum.pack += performance.now() - t0;
    }
    return sum;
  }, N);
  const inPage = phases.draw + phases.read + phases.pack;

  // B: the same check (every middle pixel the core, every frame) done in the page: one evaluate per 120 frames, counts back.
  const core = [1, 3, 5].map((k) => parseInt(CORE.slice(k, k + 2), 16));
  t = performance.now();
  const offB: number[] = [];
  for (let from = 0; from < N; from += 120) {
    offB.push(...await page.evaluate(async ({ from, n, middle, core }) => {
      const hook = window.__commet!, out: number[] = [];
      for (let f = from; f < from + n; f++) {
        await hook.renderFrame(f);
        const { rgba } = hook.lowResPixels();
        let off = 0;
        for (const i of middle) if (rgba[i * 4] !== core[0] || rgba[i * 4 + 1] !== core[1] || rgba[i * 4 + 2] !== core[2]) off++;
        out.push(off);
      }
      return out;
    }, { from, n: Math.min(120, N - from), middle, core }));
  }
  const totalB = performance.now() - t;

  // C: B in a 320x180 window, where the upscale to the canvas is 1:1 (the internal target is 320x180 either way).
  const small = await browser.newPage({ ...context, viewport: { width: 320, height: 180 } });
  await throttle(small);
  const sview = await openView(small, systemView());
  const [s0] = await render(sview, input, [0]);
  const [b0] = await render(view, input, [0]);
  const same = s0!.pixels.width === b0!.pixels.width && Buffer.compare(Buffer.from(s0!.pixels.rgba), Buffer.from(b0!.pixels.rgba)) === 0;
  await small.evaluate((i) => window.__commet!.load(i), input);
  t = performance.now();
  const offC: number[] = [];
  for (let from = 0; from < N; from += 120) {
    offC.push(...await small.evaluate(async ({ from, n, middle, core }) => {
      const hook = window.__commet!, out: number[] = [];
      for (let f = from; f < from + n; f++) {
        await hook.renderFrame(f);
        const { rgba } = hook.lowResPixels();
        let off = 0;
        for (const i of middle) if (rgba[i * 4] !== core[0] || rgba[i * 4 + 1] !== core[1] || rgba[i * 4 + 2] !== core[2]) off++;
        out.push(off);
      }
      return out;
    }, { from, n: Math.min(120, N - from), middle, core }));
  }
  const totalC = performance.now() - t;
  console.log(`[probe] S1 C (checked in page, 320x180 window): ${ms(totalC)} = ${ms(totalC / N)}/frame; frame 0 identical to the 1280x720 window's: ${same}; full loop estimate ${((totalC / N) * (2 * LOOP_FRAMES + 12) / 1000).toFixed(1)} s`);
  expect(same, 'the internal frame does not depend on the window').toBe(true);
  expect(offC).toEqual(offA);
  await small.close();
  console.log(`[probe] S1 cpu x${CPU_RATE}, ${N} frames, ${middle.length} middle px: A (as S1) ${ms(totalA)} = ${ms(totalA / N)}/frame; in page draw ${ms(phases.draw / N)}, readback ${ms(phases.read / N)}, pack ${ms(phases.pack / N)} (${ms(inPage / N)}), so CDP + Node ${ms((totalA - inPage) / N)}; B (checked in page) ${ms(totalB)} = ${ms(totalB / N)}/frame`);
  console.log(`[probe] S1 full loop estimate (2 poses x ${LOOP_FRAMES} frames + 12 reduced): A ${((totalA / N) * (2 * LOOP_FRAMES + 12) / 1000).toFixed(1)} s, B ${((totalB / N) * (2 * LOOP_FRAMES + 12) / 1000).toFixed(1)} s`);
  expect(offB, 'B checks exactly what A checks').toEqual(offA);
  expect(view.errors).toEqual([]);
});

// S1 as star.spec.ts ran it before #232's fix (same poses, frames, chunks and checks, every frame read back to Node),
// under PROBE_CPU, with the suite's own 2-minute limit: the reproduction of #232's timeout on a slow runner.
test('#232 before: star.spec.ts S1 as it was, every frame read back, within the suite\'s 120 s', async ({ page }) => {
  test.setTimeout(120_000);
  await throttle(page);
  const t0 = performance.now();
  const view = await openView(page, systemView());
  const grid = { ...LOW_RES, rgba: new Uint8Array(0) };
  const centre = (grid.height / 2) * grid.width + grid.width / 2;
  const radiusOf = (i: number) => Math.hypot((i % grid.width) + 0.5 - grid.width / 2, Math.floor(i / grid.width) + 0.5 - grid.height / 2);
  const poses: [string, OrbitPose][] = [['close', pose], ['below', { ...pose, yaw: -1.25, pitch: -0.8 }]];
  for (const [name, p] of poses) {
    const inp: RenderInput = { layout: ALONE, camera: toCameraPose(p), depthFade: false };
    const d = projectedRadius(starRadius(ALONE), p.dist) * (LOW_RES.height / 2);
    const mid = Array.from({ length: grid.width * grid.height }, (_, i) => i).filter((i) => radiusOf(i) <= d * 0.1);
    const cooled: [string, number][] = [];
    let centreCore = 0, frames = 0;
    const check = (r: { frame: number; pixels: { rgba: Uint8Array } }, tag: string) => {
      const px = mid.map((i) => hex(rgbaAt(r.pixels.rgba, i * 4)));
      const off = px.filter((h) => h !== CORE).length;
      if (off > 0) cooled.push([`${tag}${r.frame}`, off]);
      if (px[mid.indexOf(centre)] === CORE) centreCore++;
      frames++;
    };
    for (let from = 0; from < LOOP_FRAMES; from += 120) {
      for (const r of await render(view, inp, Array.from({ length: 120 }, (_, i) => from + i))) check(r, '');
    }
    const ofOldLoop = (f: number) => (f * LOOP_FRAMES) / 720;
    for (const r of await render(view, { ...inp, reducedMotion: true }, [0, 75, 180, 289, 360, 510].map(ofOldLoop))) check(r, 'reduced ');
    console.log(`[probe] S1 before, cpu x${CPU_RATE}: ${name} done at ${((performance.now() - t0) / 1000).toFixed(1)} s (${frames} frames, ${cooled.length} cooled, centre core ${centreCore})`);
    expect.soft(cooled).toEqual([]);
  }
});

// S1 as star.spec.ts runs it now (checkPixels: each frame checked in the page, only counts back), under PROBE_CPU, with
// the suite's 2-minute limit; first, checkPixels against every frame read back, on the same frames: the same counts
// for the core, and every middle pixel off for a colour the middle never has, so the check can fail.
test('#232 after: star.spec.ts S1 as it is now, checked in the page, within the suite\'s 120 s', async ({ page }) => {
  test.setTimeout(120_000);
  await throttle(page);
  const view = await openView(page, systemView());
  const centre = (H / 2) * W + W / 2;
  const frames = Array.from({ length: Math.min(N, 240) }, (_, i) => i * 6);
  const read = await render(view, input, frames);
  for (const colour of [CORE, palette.world.starDisc[3]!]) {
    const byRead = read.flatMap((r): [number, number][] => { const n = middle.filter((i) => hex(rgbaAt(r.pixels.rgba, i * 4)) !== colour).length; return n > 0 ? [[r.frame, n]] : []; });
    const inPage = await checkPixels(view, input, frames, { ...LOW_RES, indices: middle, centre, colour });
    expect(inPage.off, `checkPixels finds what reading every frame back finds, for ${colour}`).toEqual(byRead);
    if (colour !== CORE) expect(inPage.off, 'a colour the middle never has: every frame, every middle pixel').toEqual(frames.map((f) => [f, middle.length]));
  }
  const t0 = performance.now();
  const poses: [string, OrbitPose][] = [['close', pose], ['below', { ...pose, yaw: -1.25, pitch: -0.8 }]];
  for (const [name, p] of poses) {
    const inp: RenderInput = { layout: ALONE, camera: toCameraPose(p), depthFade: false };
    const d = projectedRadius(starRadius(ALONE), p.dist) * (LOW_RES.height / 2);
    const mid = Array.from({ length: W * H }, (_, i) => i).filter((i) => Math.hypot((i % W) + 0.5 - W / 2, Math.floor(i / W) + 0.5 - H / 2) <= d * 0.1);
    const at = { ...LOW_RES, indices: mid, centre, colour: CORE };
    const loop = await checkPixels(view, inp, Array.from({ length: LOOP_FRAMES }, (_, i) => i), at);
    const ofOldLoop = (f: number) => (f * LOOP_FRAMES) / 720;
    const still = await checkPixels(view, { ...inp, reducedMotion: true }, [0, 75, 180, 289, 360, 510].map(ofOldLoop), at);
    console.log(`[probe] S1 after, cpu x${CPU_RATE}: ${name} done at ${((performance.now() - t0) / 1000).toFixed(1)} s (${loop.frames + still.frames} frames, ${loop.off.length + still.off.length} cooled, centre core ${loop.centre + still.centre})`);
    expect.soft([...loop.off, ...still.off]).toEqual([]);
  }
  expect(view.errors).toEqual([]);
});
