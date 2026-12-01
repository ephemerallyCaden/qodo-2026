// Debugger probe for #231 (crew-panel porthole click) and #255 (drone-panel.spec.ts:227 waitForSelector): the same
// steps as those specs, with a timeline recorded inside the page, so a failing run says what the view was doing when
// the click landed. Opt-in, never in CI: `npx playwright test -c test/render/probe.config.ts test/render/panel-click.probe.ts`.
// Each run writes its timeline to test-results/probes/panel-click/<name>-<repeat>.json and prints a one-line verdict.
//
// The timeline (all times ms from page start):
//   req/res <path>      every fetch the view makes (the token header is never read or logged);
//   hud <id> <text>     #crew-hud / #drones-hud text changes (the specs' "ready" signals);
//   panel <id> <0|1>    #crew-panel / #drone-panel hidden (1) or shown (0);
//   frame s d n         one requestAnimationFrame tick that drew: s ship draws, d drone draws, n draws in all;
//   click x y           the pointerup the test's click made;
//   link <kind>         a linkProgram call (kind: ship, drone or other); block <call> <kind> <ms> a GL call that held the
//                       main thread 50 ms or more; ext KHR_parallel_shader_compile <0|1> whether three got the extension.
// PROBE_CPU=<rate> throttles the page's main thread; PROBE_HOLD_MS=<ms> delays the same-scan reload's own refresh (below).
// The swap of the reload's scene shows as the second request of /api/crew or /api/drones (live.ts loadOnce refreshes after it).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { WEB_DIST } from '../../src/core/contract/api.js';
import { DETAIL_BUCKETS, type DroneSession } from '../../src/core/contract/drones.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { fileIdOf } from '../../src/core/fog/index.js';
import type { DirId } from '../../src/core/snapshot/types.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { readBeacons } from '../../src/state/beacons.js';
import { applyChart, readFog } from '../../src/state/chart.js';
import { readCoChange } from '../../src/state/cochange.js';
import { readCrew, readCrewDetail } from '../../src/state/crew.js';
import { readDiff, readUnseen } from '../../src/state/diff.js';
import { project, startPose } from '../../web/src/camera/pose.js';
import { portholes, placeShip, shipCorners } from '../../web/src/crew/place.js';
import { placeDrone } from '../../web/src/drones/place.js';
import { systemModel } from '../../web/src/model/system.js';
import { buildShip } from '../../web/src/render/ship-spec.js';
import { cli } from '../fixtures/cli.js';
import { buildCrewRepo } from '../fixtures/crew/repo.js';
import { droneView, session } from '../fixtures/drones.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const OUT = join(import.meta.dirname, '../../test-results/probes/panel-click');
/** A name only the drone's fragment shader has (drone-panel.spec.ts's DRONE_MARK), and one only the ship hull's has. */
const MARKS = { drone: 'uHeadB', ship: 'uFlameL' };

/** PROBE_CPU=<rate>: Chromium's CPU throttling on the page (CDP Emulation.setCPUThrottlingRate), a slow CI runner's main thread. */
const CPU_RATE = Number(process.env['PROBE_CPU'] ?? '1');
async function throttle(page: Page): Promise<void> {
  if (CPU_RATE > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE });
}

/**
 * PROBE_HOLD_MS=<ms>: the same-scan reload's own refresh of `api` (its second request) answers that much later, as
 * a slow server would (a big repo's sessions or crew): the gap between the reload's swap and that refresh, where the
 * overlay isn't on the drawn scene, then lasts at least this long.
 */
const HOLD_MS = Number(process.env['PROBE_HOLD_MS'] ?? '0');
async function holdSecond(page: Page, api: string): Promise<void> {
  if (HOLD_MS <= 0) return;
  let n = 0;
  await page.route(`**${api}`, async (route) => {
    if (++n === 2) await new Promise((r) => setTimeout(r, HOLD_MS));
    await route.continue();
  });
}

const servers: CommetServer[] = [];
test.afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
test.afterAll(() => removeTempDirs());

/** The page-side recorder (an init script: no closures over test code). */
function recorder(marks: { drone: string; ship: string }): void {
  const t0 = performance.now();
  const now = () => Math.round(performance.now() - t0);
  const log: unknown[][] = [];
  (window as unknown as { __probe: unknown[][] }).__probe = log;
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const u = new URL(raw, location.href);
    const path = u.pathname + (u.search ? '?…' : '');
    log.push([now(), 'req', path]);
    try {
      const res = await realFetch(input, init);
      log.push([now(), 'res', path, res.status]);
      return res;
    } catch (e) { log.push([now(), 'err', path]); throw e; }
  };
  const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
  const sources = new WeakMap<object, string>(), kinds = new WeakMap<object, 'ship' | 'drone'>();
  let current: object | null = null;
  let tally = { ship: 0, drone: 0, all: 0 };
  const wrap = (name: string, before: (args: unknown[]) => void) => {
    const real = gl[name]!;
    gl[name] = function (this: unknown, ...args: unknown[]) { before(args); return real.apply(this, args); };
  };
  wrap('shaderSource', (a) => { sources.set(a[0] as object, a[1] as string); });
  wrap('attachShader', (a) => {
    const src = sources.get(a[1] as object) ?? '';
    if (src.includes(marks.ship)) kinds.set(a[0] as object, 'ship');
    else if (src.includes(marks.drone)) kinds.set(a[0] as object, 'drone');
  });
  wrap('useProgram', (a) => { current = (a[0] as object | null) ?? null; });
  wrap('linkProgram', (a) => { const k = kinds.get(a[0] as object); log.push([now(), 'link', k ?? 'other']); });
  // Any GL call that holds the main thread for 50 ms or more (a link waited on, a draw that compiles): 'block <call> <kind> <ms>'.
  for (const name of ['getProgramParameter', 'getActiveUniform', 'getUniformLocation', 'getShaderParameter', 'getProgramInfoLog', 'readPixels', 'useProgram', 'drawElements', 'drawArrays', 'clientWaitSync', 'finish']) {
    const real = gl[name];
    if (!real) continue;
    gl[name] = function (this: unknown, ...args: unknown[]) {
      const t = performance.now();
      const out = real.apply(this, args);
      const d = performance.now() - t;
      if (d >= 50) log.push([now(), 'block', name, (args[0] && kinds.get(args[0] as object)) ?? (current && kinds.get(current)) ?? 'other', Math.round(d)]);
      return out;
    };
  }
  const getExtension = gl['getExtension']!;
  gl['getExtension'] = function (this: unknown, ...args: unknown[]) {
    const out = getExtension.apply(this, args);
    if (args[0] === 'KHR_parallel_shader_compile') log.push([now(), 'ext', 'KHR_parallel_shader_compile', out ? 1 : 0]);
    return out;
  };
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
    wrap(name, () => { tally.all++; const k = current ? kinds.get(current) : undefined; if (k) tally[k]++; });
  }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((ts) => {
    tally = { ship: 0, drone: 0, all: 0 };
    cb(ts);
    if (tally.all > 0) log.push([now(), 'frame', tally.ship, tally.drone, tally.all]);
  });
  addEventListener('pointerup', (e) => log.push([now(), 'click', Math.round(e.clientX), Math.round(e.clientY)]), true);
  document.addEventListener('DOMContentLoaded', () => {
    for (const id of ['crew-hud', 'drones-hud']) {
      const el = document.getElementById(id);
      if (el) new MutationObserver(() => log.push([now(), 'hud', id, el.textContent ?? ''])).observe(el, { childList: true, characterData: true, subtree: true });
    }
    for (const id of ['crew-panel', 'drone-panel']) {
      const el = document.getElementById(id);
      if (el) new MutationObserver(() => log.push([now(), 'panel', id, el.hidden ? 1 : 0])).observe(el, { attributes: true, attributeFilter: ['hidden'] });
    }
  });
}

/** Writes the run's timeline and returns a short verdict for the console. */
async function dump(page: Page, info: TestInfo, name: string, opened: boolean): Promise<void> {
  const log = await page.evaluate(() => (window as unknown as { __probe: unknown[][] }).__probe);
  mkdirSync(OUT, { recursive: true });
  const file = join(OUT, `${name}-${info.repeatEachIndex}.json`);
  writeFileSync(file, JSON.stringify(log, null, 0).replace(/\],\[/g, '],\n['));
  const layouts = log.filter((e) => e[1] === 'res' && e[2] === '/api/layout').map((e) => e[0]);
  const click = log.find((e) => e[1] === 'click')?.[0] as number | undefined;
  const kind = name.startsWith('crew') ? 'ship' : 'drone';
  const col = kind === 'ship' ? 2 : 3;
  const before = click === undefined ? [] : log.filter((e) => e[1] === 'frame' && (e[0] as number) <= click);
  const last = before.at(-1);
  // The race's own signal, click or no click: a frame drawn after the HUD said the overlay is ready, without it.
  const ready = log.find((e) => e[1] === 'hud' && String(e[3]).includes(kind === 'ship' ? 'aboard' : '1 drone shown'))?.[0] as number | undefined;
  const lost = ready === undefined ? [] : log.filter((e) => e[1] === 'frame' && (e[0] as number) > ready && e[col] === 0).map((e) => e[0]);
  console.log(`[probe] ${name}#${info.repeatEachIndex} cpu x${CPU_RATE} hold ${HOLD_MS} ms: panel ${opened ? 'opened' : 'NEVER opened'}; ready at ${ready}, layout answers at ${JSON.stringify(layouts)}, click at ${click}; last frame before the click at ${last?.[0]} had ${last?.[col]} ${kind} draws; frames after ready without the ${kind}: ${JSON.stringify(lost)}`);
}

// ---- #231: crew-panel.spec.ts:78, its fixture and steps

const W = 1280, H = 720;
async function serveCrew(): Promise<{ server: CommetServer; layout: LayoutV1 }> {
  const { dir } = await buildCrewRepo(realTempDir('commet-crew-probe-'));
  expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
  const server = await startServer({
    stateDir: join(dir, '.git', 'commet'), webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => readFog(dir), chart: (a) => applyChart(dir, a),
    crew: () => readCrew(dir), crewDetail: (q) => readCrewDetail(dir, q),
  });
  servers.push(server);
  return { server, layout: JSON.parse(readFileSync(join(dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1 };
}
function seatAt(layout: LayoutV1, aboard: number, seat: number): { x: number; y: number } {
  const model = systemModel(layout), spec = buildShip(aboard);
  const hole = portholes(spec, placeShip(model, 0), 0)[seat]!;
  const p = project(startPose(model, shipCorners(model, spec)), hole.centre)!;
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
}
const crewPanel = (page: Page) => page.$eval('#crew-panel', (e) => ((e as HTMLElement).hidden ? null : e.textContent));

test('#231 timeline: the porthole click of crew-panel.spec.ts:78', async ({ page }, info) => {
  const { server, layout } = await serveCrew();
  await page.setViewportSize({ width: W, height: H });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(recorder, MARKS);
  await throttle(page);
  await holdSecond(page, '/api/crew');
  await page.goto(server.url);
  await expect.poll(() => page.$eval('#crew-hud', (e) => e.textContent ?? ''), { timeout: 15_000 }).toBe('crew: 6 aboard, 2 bot or agent authors left out');
  const top = seatAt(layout, 6, 0);
  await page.mouse.click(top.x, top.y);
  let opened = true;
  try { await expect.poll(() => crewPanel(page), { timeout: 10_000 }).toContain('planets touched'); } catch { opened = false; }
  await dump(page, info, 'crew', opened);
  expect(opened, 'the captain\'s panel opened after the porthole click').toBe(true);
});

// ---- #255: drone-panel.spec.ts:227 (1280x720), its fixture and steps

function seams(mark: string): void {
  const queue = new Map<number, FrameRequestCallback>();
  let id = 0;
  window.requestAnimationFrame = (cb) => { const h = ++id; queue.set(h, cb); return h; };
  window.cancelAnimationFrame = (h) => { queue.delete(h); };
  const w = window as unknown as { __step: (ts: number) => number; __hideDrones: boolean };
  w.__step = (ts) => { const cbs = [...queue.values()]; queue.clear(); for (const cb of cbs) cb(ts); return cbs.length; };
  w.__hideDrones = false;
  void mark;
}

async function serveDrone(seed: number) {
  const dir = realTempDir('commet-189-probe-');
  const g = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  g('init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']]) g('config', k!, v!);
  for (const [path, text] of [['aa/one.ts', 'one\n'], ['aa/two.ts', 'two\n'], ['bb/three.ts', 'three\n'], ['README.md', '# r\n']]) {
    mkdirSync(dirname(join(dir, path!)), { recursive: true });
    writeFileSync(join(dir, path!), text!);
  }
  g('add', '-A');
  const at = '2026-10-10T09:00:00Z';
  execFileSync('git', ['commit', '-q', '-m', at], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at } });
  expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
  const layout = JSON.parse(readFileSync(join(dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1;
  const bb = systemModel(layout).planets.find((p) => p.path === 'bb')!;
  const s: DroneSession = session(1, bb.dirId as DirId, { seed });
  const server = await startServer({
    stateDir: join(dir, '.git', 'commet'), webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => readFog(dir), unseen: (q) => readUnseen(dir, q), diff: (q, st) => readDiff(dir, q, st), chart: (a) => applyChart(dir, a),
    beacons: () => readBeacons(dir), cochange: () => readCoChange(dir),
    drones: async () => droneView(layout.source.head, [s]),
    droneDetail: async (q) => ({ ok: true, schemaVersion: 'drone-detail.1', head: q.at, key: q.key, startedAt: s.startedAt, endedAt: s.endedAt,
      files: [{ fileId: fileIdOf('bb/three.ts'), path: 'bb/three.ts', edits: 3 }], otherFiles: 0, otherEdits: 0,
      buckets: Array.from({ length: DETAIL_BUCKETS }, (_, i) => (i === DETAIL_BUCKETS - 1 ? 3 : 0)), spanMs: 3_600_000, needsRescan: false }),
  });
  servers.push(server);
  return { server, layout, s };
}

test('#255 timeline: the drone click of drone-panel.spec.ts:227 at 1280x720', async ({ page }, info) => {
  const { server, layout, s } = await serveDrone(28);
  await page.setViewportSize({ width: W, height: H });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(seams, MARKS.drone);
  await page.addInitScript(recorder, MARKS);
  await throttle(page);
  await holdSecond(page, '/api/drones');
  let ts = 1000;
  const tick = (dt: number) => { ts += dt; return page.evaluate((t) => (window as unknown as { __step: (ts: number) => number }).__step(t), ts); };
  await page.goto(server.url);
  await expect.poll(async () => { await tick(0); return page.$eval('#drones-hud', (e) => e.textContent ?? ''); }, { timeout: 15_000 }).toContain('1 drone shown');
  await page.evaluate(() => dispatchEvent(new Event('resize'))); await tick(0); await tick(0); // live.redraw()
  const model = systemModel(layout);
  const p = project(startPose(model), placeDrone(model, s.home!, s.seed, 0)!.centre)!;
  await page.mouse.click(((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H);
  let opened = true;
  try { await page.waitForSelector('#drone-panel:not([hidden]) li', { timeout: 10_000 }); } catch { opened = false; }
  await tick(0); // let a frame draw, so the timeline shows what the scene holds now
  await dump(page, info, 'drone', opened);
  expect(opened, 'the drone panel listed its files after the click').toBe(true);
});
