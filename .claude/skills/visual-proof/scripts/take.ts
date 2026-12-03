// visual-proof (R1, A1): one take of a scene in the live view. requestAnimationFrame is replaced by a
// queue that only runs when the take steps it, 50 ms of loop time a tick, so time is the same on every
// take; the page is screenshotted after each recorded tick, and every page text and API response is
// kept for the privacy scan (R5). runTake drives a page it is given (the render spec does that);
// takeMain is a take in its own process: it starts the build's own server in-process, with the scene's
// drones through its hooks (R12), and a fresh Chromium on SwiftShader (the render tests' settings).
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chromium, type Page } from '@playwright/test';
import { context as renderContext, launch as renderLaunch } from '../../../../playwright.config.js';
import type { LayoutV1 } from '../../../../src/core/contract/layout.js';
import { FPS } from '../../../../web/src/model/motion.js';
import { systemModel } from '../../../../web/src/model/system.js';
import { Stop } from './rules.js';
import { diffByRegion, diffPixels } from './frames.js';
import { readPng } from './png.js';
import { DRONE_MARK, FOG_ON, NOTHING_SERVED, partsOf, REGIONS, TICK_MS, type Boxes, type Scene, type ScenePart, type SceneContext, type Served, type TakeLog } from './scene.js';
import { installEventTee } from './events.js';
import { ReadBack } from './readback.js';
import { opened } from './lifetime.js';
import { partDrones, readersOf, readServed } from './served.js';

/** dt is clamped like this in web/src/loop.ts (MAX_TICK_MS). */
const MAX_TICK_MS = 100;

declare global {
  interface Window { __vpStep?: (ts: number) => number; __vpKept?: Uint8ClampedArray; __vpHideDrones?: boolean; __vpHideFog?: boolean }
}

/**
 * Installed before the view's own script, after the event-stream tee (events.ts): the stepped clock, a seam that skips
 * the draws of any WebGL program whose shaders hold `mark` while `__vpHideDrones` is set (measureDrones),
 * and one that draws with every program's `fogOn` uniform at 0 while `__vpHideFog` is set (measureFog).
 */
function instrument({ mark, fogOn }: { mark: string; fogOn: string }): void {
  const q = new Map<number, FrameRequestCallback>();
  let id = 0;
  window.requestAnimationFrame = (cb) => { const h = ++id; q.set(h, cb); return h; };
  window.cancelAnimationFrame = (h) => { q.delete(h); };
  window.__vpStep = (ts) => { const cbs = [...q.values()]; q.clear(); for (const cb of cbs) cb(ts); return cbs.length; };
  window.__vpHideDrones = false;
  const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
  const source = new WeakMap<object, string>(), marked = new WeakSet<object>();
  let program: object | null = null;
  const around = (name: string, pass: (args: unknown[]) => boolean) => {
    const real = gl[name];
    if (!real) return;
    gl[name] = function (this: unknown, ...args: unknown[]) { return pass(args) ? real.apply(this, args) : undefined; };
  };
  around('shaderSource', (a) => { source.set(a[0] as object, String(a[1])); return true; });
  around('attachShader', (a) => { if ((source.get(a[1] as object) ?? '').includes(mark)) marked.add(a[0] as object); return true; });
  around('useProgram', (a) => { program = (a[0] as object | null) ?? null; return true; });
  // The fog seam: each program's `fogOn` location, and the value the view last gave it there, so a draw can
  // run with fog off and leave the uniform as the view set it (three.js skips uploads its cache already holds)
  window.__vpHideFog = false;
  const fogAt = new WeakMap<object, object>(), fogSet = new WeakMap<object, unknown>(), fogLocs = new WeakSet<object>();
  const getLoc = gl['getUniformLocation']!, set1i = gl['uniform1i']!;
  gl['getUniformLocation'] = function (this: unknown, ...args: unknown[]) {
    const loc = getLoc.apply(this, args) as object | null;
    if (loc && args[1] === fogOn) { fogAt.set(args[0] as object, loc); fogLocs.add(loc); }
    return loc;
  };
  gl['uniform1i'] = function (this: unknown, ...args: unknown[]) {
    if (args[0] && fogLocs.has(args[0] as object)) fogSet.set(args[0] as object, args[1]);
    return set1i.apply(this, args);
  };
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
    const real = gl[name];
    if (!real) continue;
    gl[name] = function (this: unknown, ...args: unknown[]) {
      if (window.__vpHideDrones && program !== null && marked.has(program)) return undefined;
      const loc = window.__vpHideFog && program !== null ? fogAt.get(program) : undefined;
      if (!loc) return real.apply(this, args);
      set1i.call(this, loc, 0);
      try { return real.apply(this, args); } finally { set1i.call(this, loc, fogSet.get(loc) ?? 0); }
    };
  }
}

/** In the page: every open region's box, label pixels under each open panel (all, and new since keepLabels), the heading, the text. */
function sample(regions: readonly string[]): { boxes: Boxes; probes: Record<string, number>; heading: string | null; text: string } {
  const boxes: Boxes = {};
  for (const id of regions) {
    const e = document.getElementById(id);
    if (!e || e.hidden) continue;
    const r = e.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) boxes[`#${id}`] = { x: r.x, y: r.y, w: r.width, h: r.height };
  }
  const probes: Record<string, number> = {};
  const c = document.getElementById('labels') as HTMLCanvasElement | null;
  if (c && c.width && c.height) {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const kept = window.__vpKept && window.__vpKept.length === d.length ? window.__vpKept : null;
    const cr = c.getBoundingClientRect(), s = c.width / cr.width;
    for (const id of ['panel', 'drone-panel']) {
      const b = boxes[`#${id}`];
      if (!b) continue;
      const x0 = Math.max(0, Math.floor((b.x - cr.x) * s)), x1 = Math.min(c.width, Math.ceil((b.x + b.w - cr.x) * s));
      const y0 = Math.max(0, Math.floor((b.y - cr.y) * s)), y1 = Math.min(c.height, Math.ceil((b.y + b.h - cr.y) * s));
      let all = 0, fresh = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * c.width + x) * 4;
          if (d[i + 3] !== 0) all++;
          if (kept && (d[i] !== kept[i] || d[i + 1] !== kept[i + 1] || d[i + 2] !== kept[i + 2] || d[i + 3] !== kept[i + 3])) fresh++;
        }
      }
      probes[`label px under #${id}`] = all;
      if (kept) probes[`label px drawn under #${id} since the keep`] = fresh;
    }
  }
  const panel = document.getElementById('panel');
  const heading = panel && !panel.hidden ? (panel.querySelector('h2')?.textContent ?? null) : null; // any font: the sr name, or the words (readable-fonts R3)
  const attrs: string[] = [];
  for (const el of Array.from(document.querySelectorAll('*'))) for (const a of Array.from(el.attributes)) attrs.push(a.value);
  for (const el of Array.from(document.querySelectorAll('input, textarea'))) attrs.push((el as HTMLInputElement).value);
  // Text node by node, hidden ones too: textContent would glue neighbours ("UTC" + "branch") into false tokens
  const nodes: string[] = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.nodeValue?.trim()) nodes.push(n.nodeValue);
  return { boxes, probes, heading, text: [document.title, ...nodes, ...attrs].join('\n') };
}

export interface TakeDeps {
  scene: Scene;
  layout: LayoutV1;
  files: readonly string[];
  out: string;
  /** The build's CLI in the clone (mid-take state changes). */
  cli: (...args: string[]) => string;
  /** Filled by the server as requests fail: shown with a page that never came up, and kept in the log. */
  serverErrors?: string[];
  /** The k of this part's first frame (frames run on across a scene's parts), and the part. */
  firstK?: number;
  part?: { index: number; name: string };
  /** The crew and debris the server serves (default: none), for the scene's view of Home. */
  served?: Served;
}

/** Runs `part` of `scene` in `page` (already instrumented with `instrumentPage`) at `url`; writes raw/<k>.png and returns the log. */
export async function runTake(page: Page, url: string, deps: TakeDeps & { run?: ScenePart }): Promise<TakeLog> {
  const { scene, layout, out } = deps;
  const part = deps.run ?? partsOf(scene)[0]!;
  const firstK = deps.firstK ?? 0, partIndex = deps.part?.index ?? 0, partName = deps.part?.name ?? '';
  const vp = page.viewportSize() ?? { width: 1280, height: 720 };
  const reduced = part.reducedMotion ?? scene.reducedMotion ?? false;
  mkdirSync(join(out, 'raw'), { recursive: true });
  const log: TakeLog = { scene: scene.name, width: vp.width, height: vp.height, reducedMotion: reduced, frames: [], stills: [], texts: [], served: [], assets: [], events: '', notes: [], errors: [], ticks: [] };
  const seenText = new Map<string, number>();
  page.on('pageerror', (e) => log.errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(`console.error: ${m.text()}`); });
  let inflight = 0, lastNet = Date.now();
  const counted = (u: string) => !u.includes('/api/events');
  page.on('request', (r) => { if (counted(r.url())) { inflight++; lastNet = Date.now(); } });
  const done = (u: string) => { if (counted(u)) { inflight--; lastNet = Date.now(); } };
  page.on('requestfinished', (r) => done(r.url()));
  page.on('requestfailed', (r) => done(r.url()));
  // every body the view was given, read back for the scans; one that can't be read stops the take (readback.ts)
  const readBack = new ReadBack();
  page.on('response', (r) => {
    const u = new URL(r.url());
    if (u.pathname === '/api/events') return;
    // Path and query only: the token is in the URL's hash, and never in a request line.
    const path = u.pathname + u.search;
    // A static file the server answered: its request and its bytes' hash, for the privacy scan and the check against the bundle scan (Qodo 968ff513, f3aa696b)
    if (!u.pathname.startsWith('/api/')) {
      readBack.track('file', r.body(), (b) => { log.assets.push({ path, status: r.status(), sha256: createHash('sha256').update(b).digest('hex') }); });
      return;
    }
    readBack.track('response', r.text(), (body) => { log.served.push({ path, status: r.status(), body }); });
  });

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const settle = async (quietMs = 200) => {
    const t0 = Date.now();
    for (let round = 0; ; round++) {
      await page.evaluate(() => new Promise((r) => setTimeout(r, 10)));
      if (round > 0 && inflight === 0 && Date.now() - lastNet >= quietMs) return;
      if (Date.now() - t0 > 30_000) throw new Stop('scene-unreachable', `the view still had ${inflight} request(s) in flight after 30 s`);
      await sleep(10);
    }
  };

  let ts = 1000, lastTs: number | null = null, clockMs = 0;
  const tick = async () => {
    const n = await page.evaluate((t) => window.__vpStep!(t), ts);
    if (n > 0) {
      // loop.ts's own clock: dt from the last tick that ran, clamped, advancing only while animating
      const dt = lastTs === null ? 0 : Math.min(MAX_TICK_MS, ts - lastTs);
      lastTs = ts;
      if (!reduced) clockMs += dt;
    } else lastTs = null;
    if (n !== 1 && !reduced) log.ticks.push(`tick at ${ts}: ${n} callbacks`);
    ts += TICK_MS;
    await settle(60);
  };

  // The drone seam (instrument): the same frame drawn again with or without the drones' draws
  const shot = async () => readPng(await page.screenshot({ animations: 'disabled', caret: 'hide' }));
  // a resize makes the view draw, and a step at the last tick's time adds no loop time
  const redraw = async () => {
    await page.evaluate(() => dispatchEvent(new Event('resize')));
    for (let i = 0; i < 2; i++) await page.evaluate((t) => window.__vpStep!(t), ts - TICK_MS);
    await settle(60);
  };
  const overlays = (v: string) => page.evaluate((v) => { for (const id of ['labels', 'hud', 'panel', 'drone-panel', 'tree']) document.getElementById(id)?.style.setProperty('visibility', v, 'important'); }, v);
  const hide = (on: boolean) => page.evaluate((on) => { window.__vpHideDrones = on; }, on);
  const hideFog = (on: boolean) => page.evaluate((on) => { window.__vpHideFog = on; }, on);

  const model = systemModel(layout);
  let recorded = 0;
  const ctx: SceneContext = {
    page, layout, files: deps.files, model, served: deps.served ?? NOTHING_SERVED, width: vp.width, height: vp.height, reducedMotion: reduced,
    get frame() { return Math.floor((clockMs * FPS) / 1000); },
    get recorded() { return recorded; },
    async record(n) {
      for (let i = 0; i < n; i++) {
        await tick();
        const s = await page.evaluate(sample, REGIONS);
        const k = firstK + recorded++;
        if (!seenText.has(s.text)) { seenText.set(s.text, k); log.texts.push([s.text, k]); }
        writeFileSync(join(out, 'raw', `${String(k).padStart(4, '0')}.png`), await page.screenshot({ animations: 'disabled', caret: 'hide' }));
        log.frames.push({ k, part: partIndex, ts: ts - TICK_MS, frame: ctx.frame, boxes: s.boxes, probes: s.probes, heading: s.heading });
      }
    },
    async advance(n) { for (let i = 0; i < n; i++) await tick(); },
    still(name) {
      if (!recorded) ctx.fail(`still "${name}" before any recorded frame`);
      log.stills.push({ name: partName ? `${partName}: ${name}` : name, k: firstK + recorded - 1 });
    },
    settle,
    async waitFor(what, check, timeoutMs = 10_000) {
      const t0 = Date.now();
      while (!(await check())) {
        if (Date.now() - t0 > timeoutMs) ctx.fail(`${what}: not reached in ${timeoutMs / 1000} s`);
        await settle(100);
      }
    },
    async locateDrone() {
      const seen = await shot();
      await hide(true); await redraw();
      const unseen = await shot();
      await hide(false); await redraw();
      let n = 0, sx = 0, sy = 0;
      for (let p = 0; p < seen.width * seen.height; p++) {
        const i = p * 4;
        if (seen.rgba[i] === unseen.rgba[i] && seen.rgba[i + 1] === unseen.rgba[i + 1] && seen.rgba[i + 2] === unseen.rgba[i + 2]) continue;
        n++; sx += p % seen.width; sy += Math.floor(p / seen.width);
      }
      return { visible: n, centre: n ? { x: Math.round(sx / n), y: Math.round(sy / n) } : null, box: diffPixels(unseen, seen).box };
    },
    async measureDrones() {
      if (!recorded) ctx.fail('measureDrones before any recorded frame');
      const seen = await shot();
      await hide(true); await redraw();
      const unseen = await shot();
      await overlays('hidden');
      const bareWithout = await shot();
      await hide(false); await redraw();
      const bare = await shot();
      await overlays('');
      const f = log.frames[recorded - 1]!;
      const panel = f.boxes['#drone-panel'];
      const drawn = diffByRegion(bareWithout, bare, panel ? [{ name: '#drone-panel', rects: [panel] }] : []);
      const got = { drawn: drawn.px, visible: diffPixels(unseen, seen).px, underPanel: panel ? drawn.where[0]!.px : 0 };
      f.probes['drone px drawn'] = got.drawn;
      f.probes['drone px visible'] = got.visible;
      if (panel) f.probes['drone px drawn under #drone-panel'] = got.underPanel;
      return got;
    },
    async measureFog(regionOf) {
      if (!recorded) ctx.fail('measureFog before any recorded frame');
      await overlays('hidden');
      await redraw();
      const bare = await shot();
      await hideFog(true); await redraw();
      const clear = await shot();
      await hideFog(false); await redraw();
      await overlays('');
      const regions: Record<string, { fog: number; px: number }> = {};
      let total = 0;
      for (let p = 0; p < bare.width * bare.height; p++) {
        const name = regionOf(p % bare.width, Math.floor(p / bare.width));
        const r = name === null ? null : (regions[name] ??= { fog: 0, px: 0 });
        if (r) r.px++;
        const i = p * 4;
        if (bare.rgba[i] === clear.rgba[i] && bare.rgba[i + 1] === clear.rgba[i + 1] && bare.rgba[i + 2] === clear.rgba[i + 2]) continue;
        total++;
        if (r) r.fog++;
      }
      const f = log.frames[recorded - 1]!;
      f.probes['fog px'] = total;
      for (const [name, r] of Object.entries(regions)) {
        f.probes[`fog px on ${name}`] = r.fog;
        f.probes[`px of ${name}`] = r.px;
      }
      return { total, regions };
    },
    async keepLabels() {
      await page.evaluate(() => { const c = document.getElementById('labels') as HTMLCanvasElement; window.__vpKept = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; });
    },
    cli: deps.cli,
    note(text) { log.notes.push(text); },
    fail(message): never { throw new Stop('scene-unreachable', `scene ${scene.name}: ${message}`); },
    async dismissOffer() {
      // map chrome C (#440): the review card starts closed, so open it as a reader does (the corner HUD's count), and
      // the baseline offer sits behind its "more" row
      // (locators, not element handles: the card rebuilds as its list and fog land, and a locator retries on the new node)
      if (await page.$('#panel[hidden]')) {
        const opened = await page.locator('#review-open').click({ timeout: 10_000 }).then(() => true, () => false);
        if (!opened) ctx.fail('the corner HUD has no review count to open the review card with');
        await page.waitForSelector('#panel:not([hidden]) li button', { timeout: 10_000 }).catch(() => ctx.fail('the review count never opened the review card on its files'));
        await settle();
      }
      const more = page.locator('#panel details.card-more:not([open]) > summary');
      if (await more.count()) await more.first().click({ timeout: 10_000 });
      const dismissed = await page.locator('#panel button[data-key="dismiss"]').click({ timeout: 10_000 }).then(() => true, () => false);
      if (!dismissed) ctx.fail('the start panel has no baseline offer to dismiss');
      await settle();
    },
    // the heading's text: its screen-reader name beside the bitmap, or in a reading font the words themselves (readable-fonts R3)
    heading: () => page.evaluate(() => { const p = document.getElementById('panel'); return p && !p.hidden ? (p.querySelector('h2')?.textContent ?? null) : null; }),
    async focusPlanet(path) {
      if (!layout.planets.some((p) => p.path === path)) ctx.fail(`the layout has no planet ${path} (it has ${layout.planets.map((p) => p.path).join(', ')})`);
      await page.focus('#view');
      for (let i = 0; i <= layout.planets.length + 1 && (await ctx.heading()) !== path; i++) {
        await page.keyboard.press(']');
        await settle();
        await tick();
      }
      if ((await ctx.heading()) !== path) ctx.fail(`the bracket keys never focused ${path}`);
      await page.waitForSelector('#panel li button', { timeout: 10_000 }).catch(() => ctx.fail(`${path}'s review panel lists no files`));
      await settle();
    },
    async click(x, y) {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.up();
      await settle();
    },
    async press(key) { await page.keyboard.press(key); await settle(); },
  };

  // Nothing past the server this take films: any other request is refused, and stops the run (PR #199 c1aad869)
  const origin = new URL(url).origin, blocked = new Set<string>();
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.origin === origin) return route.continue();
    blocked.add(u.origin);
    return route.abort('blockedbyclient');
  });
  const reached = () => {
    if (blocked.size) throw new Stop('privacy', `the view tried to reach ${[...blocked].sort().join(', ')}, past the local server; refused, and nothing was composed or kept from this run`);
  };
  await page.goto(url);
  // ready: the map has loaded (live.ts writes the screen-reader summary once a layout is drawn), not the review card,
  // which starts closed under map chrome C (#440)
  const up = await page.waitForFunction(() => {
    const s = document.getElementById('summary');
    return Boolean(s && (s.textContent ?? '').trim() !== '') && document.fonts.status === 'loaded';
  }, null, { timeout: 30_000, polling: 100 }).then(() => true, () => false);
  reached();
  if (!up) ctx.fail(`the view never loaded its map (errors: ${[...(deps.serverErrors ?? []), ...log.errors].join('; ') || 'none'})`);
  await settle(500);
  await tick(); // the first tick: dt 0, the frame clock at 0
  try {
    await part.run(ctx);
  } catch (e) {
    reached(); // a refused request explains whatever the scene hit after it (the page left on an error page)
    throw e;
  } finally {
    log.errors.push(...(deps.serverErrors ?? []));
  }
  reached();
  if (!log.stills.length) ctx.fail('it marked no still');
  await settle();
  const missed = await readBack.settled();
  if (missed) throw missed;
  // The privacy scan reads this log: it holds every byte the view was handed, which stops growing first, read in
  // the same call (Qodo ae7bfb49, #341; 49072407; f27692e2)
  const events = await page.evaluate(() => window.__vpCloseEvents ? window.__vpCloseEvents() : { ok: false, handed: -1, logged: -1, text: '' });
  if (!events.ok) throw new Stop('privacy', `the event stream's log can't be shown to hold every byte the view was handed (${events.logged} of ${events.handed} logged, or a reloaded page's log couldn't be carried over), so the privacy scan can't read them all; nothing was composed or kept from this run`);
  log.events = events.text;
  log.served.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : a.body < b.body ? -1 : a.body > b.body ? 1 : 0));
  log.assets.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : a.status - b.status || (a.sha256 < b.sha256 ? -1 : a.sha256 > b.sha256 ? 1 : 0)));
  return log;
}

/** Adds the event tee, then the stepped clock and the seams, to every page of a context, before the view's script runs. */
export const instrumentPage = async (page: Page): Promise<void> => {
  await page.addInitScript(installEventTee);
  await page.addInitScript(instrument, { mark: DRONE_MARK, fogOn: FOG_ON });
};

export interface TakeConfig {
  /** The built tree (its dist/ serves this take). */
  build: string;
  clone: string;
  /** The clone's .git/commet as the scan and setup left it; copied over the clone's state before the take. */
  stateStart: string;
  /** The clone's `git ls-files`, as JSON: the scene's drones may name these. */
  filesJson: string;
  scene: string;
  out: string;
  /** An empty folder for CLAUDE_CONFIG_DIR: no agent logs, ever. */
  claudeDir: string;
}

type ServerModule = typeof import('../../../../src/server/server.js');
type GuardModule = typeof import('../../../../src/server/guard.js');
type ChartModule = typeof import('../../../../src/state/chart.js');
type BeaconsModule = typeof import('../../../../src/state/beacons.js');
type DiffModule = typeof import('../../../../src/state/diff.js');
type CoChangeModule = typeof import('../../../../src/state/cochange.js');

/** The build's own module (its dist/), so each side is served by its own code. */
async function fromBuild<T>(build: string, rel: string): Promise<T> {
  return (await import(pathToFileURL(join(build, 'dist', rel)).href)) as T;
}

/** One take in this process: state restored, the build's server up on 127.0.0.1, a fresh browser, the scene, the log written. */
export async function takeMain(cfg: TakeConfig, scenes: Readonly<Record<string, Scene>>): Promise<void> {
  const scene = scenes[cfg.scene];
  if (!scene) throw new Stop('bad-input', `no scene ${cfg.scene}`);
  const state = join(cfg.clone, '.git', 'commet');
  const restore = () => {
    rmSync(state, { recursive: true, force: true });
    cpSync(cfg.stateStart, state, { recursive: true });
  };
  restore();
  const layout = JSON.parse(readFileSync(join(state, 'layout.json'), 'utf8')) as LayoutV1;
  const [srv, guard, chart, beacons, diff] = await Promise.all([
    fromBuild<ServerModule>(cfg.build, 'server/server.js'), fromBuild<GuardModule>(cfg.build, 'server/guard.js'),
    fromBuild<ChartModule>(cfg.build, 'state/chart.js'), fromBuild<BeaconsModule>(cfg.build, 'state/beacons.js'), fromBuild<DiffModule>(cfg.build, 'state/diff.js'),
  ]);
  // #211: the co-change route, as `commet open` serves it, for a build that has it (an older one answers 501, as its own server would)
  const cochange = existsSync(join(cfg.build, 'dist', 'state', 'cochange.js')) ? await fromBuild<CoChangeModule>(cfg.build, 'state/cochange.js') : null;
  // #207 and R13: the crew and debris routes, as `commet open` serves them, for a build that has them (an older one answers 501)
  const readers = await readersOf(cfg.build), { crew, debris } = readers;
  const files = JSON.parse(readFileSync(cfg.filesJson, 'utf8')) as string[];
  const repo = cfg.clone;
  const env = { ...process.env, CLAUDE_CONFIG_DIR: cfg.claudeDir };
  const cli = (...args: string[]) => execFileSync(process.execPath, [join(cfg.build, 'dist', 'cli.js'), ...args], { cwd: repo, env, encoding: 'utf8' });
  const browser = await chromium.launch({ ...renderLaunch, args: [...(renderLaunch.args ?? []), '--disable-smooth-scrolling'] });
  const tokens: string[] = [];
  let log: TakeLog | null = null;
  try {
    const parts = partsOf(scene);
    for (const [index, part] of parts.entries()) {
      if (index > 0) restore(); // every part starts from the scene's start state
      // what the server below serves that moves Home, read as it reads it (and as the run's preflight read it,
      // `main.js served`): the scene places its drones and clicks from there
      const served = await readServed(readers, repo);
      const scripted = partDrones(scene, part, { layout, files, served });
      const token = guard.newToken();
      tokens.push(token);
      const serverErrors: string[] = [];
      const viewport = part.viewport ?? scene.viewport;
      // The server is closed whatever happens, also when its page's context can't be made (Qodo 593417e0, #340)
      log = await opened(() => srv.startServer({
        stateDir: state, webRoot: join(cfg.build, 'dist', 'web'), port: 0, token, pollMs: 100,
        fog: () => chart.readFog(repo), chart: (a) => chart.applyChart(repo, a),
        // R12: drones only from the scene's script; without one, the real reader over a --no-ingest snapshot (none)
        drones: scripted ? async () => scripted.view : () => chart.readDrones(repo),
        droneDetail: scripted?.detail ? async (q) => scripted.detail!(q) : (q) => chart.readDroneDetail(repo, q),
        beacons: () => beacons.readBeacons(repo), beacon: (a) => beacons.applyBeacon(repo, a),
        unseen: (q) => diff.readUnseen(repo, q), diff: (q, s) => diff.readDiff(repo, q, s),
        ...(cochange ? { cochange: () => cochange.readCoChange(repo) } : {}),
        ...(crew ? { crew: () => crew.readCrew(repo), crewDetail: (q) => crew.readCrewDetail(repo, q) } : {}),
        ...(debris ? { debris: () => debris.readDebrisView(repo), debrisDetail: (q) => debris.readDebrisDetail(repo, q) } : {}),
        // A 500's route and message, never the request (open.ts's COMMET_DEBUG); into the take's errors
        onError: (e, route) => { serverErrors.push(`server: ${route} failed: ${e instanceof Error ? e.message : String(e)}`); },
      }), () => browser.newContext({ ...renderContext, ...(viewport ? { viewport } : {}), reducedMotion: (part.reducedMotion ?? scene.reducedMotion) ? 'reduce' : 'no-preference' }),
      async (server, context) => {
        const page = await context.newPage();
        await instrumentPage(page);
        const got = await runTake(page, server.url, { scene, run: part, layout, files, out: cfg.out, cli, serverErrors, firstK: log?.frames.length ?? 0, part: { index, name: part.name }, served });
        return log ? merge(log, got) : got;
      });
    }
    // R5: a token is in its URL's hash only; if one showed up in anything a page saw, count it and never write it
    let text = JSON.stringify(log, null, 1), hits = 0;
    for (const t of tokens) { const split = text.split(t); hits += split.length - 1; text = split.join('<launch token>'); }
    writeFileSync(join(cfg.out, 'log.json'), JSON.stringify({ ...(JSON.parse(text) as TakeLog), tokenHits: hits }, null, 1));
  } finally {
    await browser.close();
  }
}

/** One take's log from its parts' logs, in order. */
function merge(a: TakeLog, b: TakeLog): TakeLog {
  const texts = [...a.texts];
  for (const t of b.texts) if (!texts.some(([x]) => x === t[0])) texts.push(t);
  return { ...a, frames: [...a.frames, ...b.frames], stills: [...a.stills, ...b.stills], texts, served: [...a.served, ...b.served], assets: [...a.assets, ...b.assets],
    events: a.events + b.events, notes: [...a.notes, ...b.notes], errors: [...a.errors, ...b.errors], ticks: [...a.ticks, ...b.ticks] };
}
