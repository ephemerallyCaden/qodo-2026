// Panels on common screens (#250, #222, #260, #198, #190, #191): an open panel never covers a HUD control, and what a
// panel shows can be seen without scrolling, or at least reached by scrolling inside it. The panels are DOM laid over
// the view, so these tests drive the built view (dist/web, the bundle `commet open` serves, with the product's own
// style.css) against a real `startServer`, at 1280x720 and 1920x1080, and measure the page's own layout: element
// boxes, `elementFromPoint` at a control's centre, scrollTop / clientHeight / scrollHeight, and the label canvas's own
// pixels under a panel. Two data sets: the showcase (test/fixtures/showcase, the demo's invented app, every read
// route answered from its committed JSON) for the review panel, the HUD, the debris and the drone panels; and
// drone-panel.spec.ts's two-planet repo for #198, where the issue was measured. Reduced motion holds the clock at
// frame 0 and requestAnimationFrame runs only when a test steps it, so every click lands where the view's own code
// says the thing is drawn.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { WEB_DIST } from '../../src/core/contract/api.js';
import type { DebrisDetailResult, DebrisView } from '../../src/core/contract/debris.js';
import { DETAIL_BUCKETS, type DroneDetailResult, type DroneSession, type DroneView } from '../../src/core/contract/drones.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { droneDetailProblems } from '../../src/core/drone-detail-check.js';
import { fileIdOf } from '../../src/core/fog/index.js';
import type { DirId } from '../../src/core/snapshot/types.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer, type ServerOptions } from '../../src/server/server.js';
import { readBeacons } from '../../src/state/beacons.js';
import { readFog } from '../../src/state/chart.js';
import { readCoChange } from '../../src/state/cochange.js';
import { readUnseen } from '../../src/state/diff.js';
import { focusPose, project, projectedRadius, startPose } from '../../web/src/camera/pose.js';
import { orbitPoint, planDebris, shellPoints, withDebrisHomes } from '../../web/src/debris/place.js';
import { drawables } from '../../web/src/debris/select.js';
import { DRONE_PICK_RADIUS, placeDrone } from '../../web/src/drones/place.js';
import { planetCentre, systemModel, type SystemModel } from '../../web/src/model/system.js';
import { cli } from '../fixtures/cli.js';
import { droneView, session } from '../fixtures/drones.js';
import { SHOWCASE_DATA_DIR, SHOWCASE_MANIFEST, type ShowcaseManifest } from '../fixtures/showcase/manifest.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';
import { openReview } from './harness.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const DATA = join(import.meta.dirname, '../fixtures/showcase', SHOWCASE_DATA_DIR);
/** The two sizes the issues name; PANELS_VIEWPORTS=1366x768,1440x900 measures others (evidence runs only, not CI). */
const VIEWPORTS: readonly (readonly [number, number])[] = process.env['PANELS_VIEWPORTS']
  ? process.env['PANELS_VIEWPORTS'].split(',').map((v) => v.split('x').map(Number) as [number, number])
  : [[1280, 720], [1920, 1080]];

const servers: CommetServer[] = [];
test.afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
test.afterAll(() => removeTempDirs());

// ---- the showcase, served by the real server from its committed route answers

const manifest = JSON.parse(readFileSync(join(DATA, SHOWCASE_MANIFEST), 'utf8')) as ShowcaseManifest;
const file = <T>(name: string): T => JSON.parse(readFileSync(join(DATA, name), 'utf8')) as T;
const route = <T>(r: keyof ShowcaseManifest['routes']): T => file<T>(manifest.routes[r]);
const keyed = <T>(table: Record<string, string>, key: string, missing: string): Promise<T> =>
  Promise.resolve(table[key] === undefined ? ({ ok: false, error: missing } as T) : file<T>(table[key]!));
const showcaseLayout = (): LayoutV1 => route<LayoutV1>('/api/layout');

type Parts = 'drones' | 'debris' | 'crew';
/**
 * The product view on the showcase: its snapshot and layout as the state dir's pair, and every read route from its
 * file. `parts` picks which of the drones, debris and crew are served (a part left out answers 501, so it isn't
 * drawn and the start pose doesn't frame it). No write route: nothing here charts or leaves a note.
 */
async function showcase(parts: readonly Parts[], over: Partial<ServerOptions> = {}): Promise<CommetServer> {
  const state = realTempDir('commet-panels-');
  writeFileSync(join(state, 'snapshot.json'), readFileSync(join(DATA, manifest.routes['/api/snapshot'])));
  writeFileSync(join(state, 'layout.json'), readFileSync(join(DATA, manifest.routes['/api/layout'])));
  const opts: ServerOptions = {
    stateDir: state, webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: async () => route('/api/fog'), beacons: async () => route('/api/beacons'), cochange: async () => route('/api/cochange'),
    unseen: (q) => keyed(manifest.unseen, q.home ?? 'star', 'no-such-home'),
    diff: (q) => keyed(manifest.diff, q.fileId, 'no-such-file'),
    ...(parts.includes('drones') ? { drones: async () => route<DroneView>('/api/drones'), droneDetail: (q) => keyed<DroneDetailResult>(manifest.droneDetail, q.key, 'no-such-session') } : {}),
    ...(parts.includes('debris') ? { debris: async () => route<DebrisView>('/api/debris'), debrisDetail: (q) => keyed<DebrisDetailResult>(manifest.debrisDetail, q.id, 'no-such-item') } : {}),
    ...(parts.includes('crew') ? { crew: async () => route('/api/crew'), crewDetail: (q) => keyed(manifest.crewDetail, q.person, 'no-such-person') } : {}),
    ...over,
  };
  const server = await startServer(opts);
  servers.push(server);
  return server;
}

// ---- the page: requestAnimationFrame stepped by hand (drone-panel.spec.ts's clock), reduced motion

function clock(): void {
  const queue = new Map<number, FrameRequestCallback>();
  let id = 0;
  window.requestAnimationFrame = (cb) => { const h = ++id; queue.set(h, cb); return h; };
  window.cancelAnimationFrame = (h) => { queue.delete(h); };
  (window as unknown as { __step: (ts: number) => number }).__step = (ts) => { const cbs = [...queue.values()]; queue.clear(); for (const cb of cbs) cb(ts); return cbs.length; };
}
/** Runs the view's pending frames a few times (the clock stays at frame 0 under reduced motion), so docks and labels settle. */
async function settle(page: Page): Promise<void> {
  for (let k = 0; k < 4; k++) {
    await page.evaluate(() => (window as unknown as { __step: (ts: number) => number }).__step(1000));
    await page.waitForTimeout(20);
  }
}
/** Opens the view at W×H under reduced motion and waits until it has drawn its system and the review panel's list. */
async function open(page: Page, url: string, W: number, H: number, ready: (page: Page) => Promise<void>): Promise<void> {
  await page.setViewportSize({ width: W, height: H });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(clock);
  await page.goto(url);
  await expect.poll(async () => { await settle(page); return page.$eval('#summary', (e) => e.textContent ?? ''); }, { timeout: 60_000 }).toContain('planets:');
  await openReview(page); // map chrome C: the review panel starts closed; the corner HUD's count opens it
  await expect.poll(async () => { await settle(page); return page.locator('#panel:not([hidden]) button[data-key^="file:"]').count(); }, { timeout: 15_000 }).toBeGreaterThan(0);
  await ready(page);
  await settle(page);
}

interface Box { x: number; y: number; w: number; h: number; right: number; bottom: number }
const boxOf = (page: Page, sel: string): Promise<Box | null> => page.evaluate((s) => {
  const e = document.querySelector(s) as HTMLElement | null;
  if (!e || e.closest('[hidden]')) return null;
  const r = e.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
}, sel);
const overlapArea = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y));
/** What a pointer at the centre of `sel` lands on: the element's id or tag, and whether that is `sel` itself or inside it. */
const hitAtCentre = (page: Page, sel: string) => page.evaluate((s) => {
  const e = document.querySelector(s)!;
  const r = e.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const hit = document.elementFromPoint(x, y);
  const name = (h: Element | null) => (h ? `${h.tagName}${h.id ? `#${h.id}` : ''}${h.closest('[id]') && !h.id ? ` in #${h.closest('[id]')!.id}` : ''}` : 'nothing');
  return { at: [Math.round(x), Math.round(y)], hit: name(hit), ok: hit !== null && (hit === e || e.contains(hit)) };
}, sel);

/**
 * How `sel` (inside the scrolling box `scroller`) shows now: its box, the scroller's visible box, and whether it lies
 * fully inside both that and the window (CSS px). `scrollTop`, `clientHeight` and `scrollHeight` are the scroller's.
 */
const shows = (page: Page, scroller: string, sel: string) => page.evaluate(([sc, s]) => {
  const box = document.querySelector(sc)! as HTMLElement, e = document.querySelector(s)!;
  const b = box.getBoundingClientRect(), r = e.getBoundingClientRect();
  const top = b.top + box.clientTop, bottom = top + box.clientHeight;
  const inside = r.top >= top - 0.5 && r.bottom <= bottom + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
  return { el: [r.left, r.top, r.right, r.bottom].map(Math.round), visible: [Math.round(top), Math.round(bottom)], inside,
    scrollTop: box.scrollTop, clientHeight: box.clientHeight, scrollHeight: box.scrollHeight };
}, [scroller, sel] as const);
type Shows = Awaited<ReturnType<typeof shows>>;

// ---- #250, #222: the review panel and the HUD

test.describe('#250 #222 the review panel and the HUD controls', () => {
  for (const [W, H] of VIEWPORTS) {
    test(`with the review panel open, a pointer at each HUD control's centre lands on it, and the files button opens the directory view at ${W}x${H}`, async ({ page }) => {
      const server = await showcase(['drones', 'debris', 'crew']);
      await open(page, server.url, W, H, async () => {});
      // map chrome C: the top right is files, help and the gear; the top left the count and "review next file"; the
      // panel opens from the count (it starts closed)
      const measured = {
        hud: await boxOf(page, '#hud'), panel: await boxOf(page, '#panel'),
        help: await boxOf(page, '#help-toggle'), settings: await boxOf(page, '#settings-open'), files: await boxOf(page, '#tree-toggle'),
        next: await boxOf(page, '#review-next'), count: await boxOf(page, '#review-open'),
      };
      console.log(`[#250 ${W}x${H}] ${JSON.stringify(measured)}`);
      expect(measured.panel, 'the review panel is open (from the corner HUD\'s count)').not.toBeNull();
      const hits = { help: await hitAtCentre(page, '#help-toggle'), settings: await hitAtCentre(page, '#settings-open'), files: await hitAtCentre(page, '#tree-toggle'),
        next: await hitAtCentre(page, '#review-next'), count: await hitAtCentre(page, '#review-open') };
      console.log(`[#250 ${W}x${H}] hits ${JSON.stringify(hits)}`);
      for (const [name, h] of Object.entries(hits)) expect.soft(h, `a pointer at the ${name} control's centre lands on it, not on ${h.hit}`).toMatchObject({ ok: true });
      // the user's click, where the button is drawn
      const f = measured.files!;
      await page.mouse.click(f.x + f.w / 2, f.y + f.h / 2);
      await settle(page);
      await expect(page.locator('#tree'), 'a click on the files button opens the directory view (#222 AC)').toBeVisible({ timeout: 2_000 });
    });

    test(`the HUD's count chips and its corner block are not under the open review panel at ${W}x${H} (#250 comment; map chrome C)`, async ({ page }) => {
      const server = await showcase(['drones', 'debris', 'crew']);
      await open(page, server.url, W, H, async (p) => {
        await expect.poll(async () => { await settle(p); return p.locator('#counts .chip:not([hidden])').count(); }, { timeout: 15_000 }).toBe(3);
      });
      const panel = (await boxOf(page, '#panel'))!;
      // the count lines are screen-reader text now (word for word as before); the chips and the corner block are drawn
      const drawn = await page.$$eval('#counts .chip:not([hidden]), #uncharted', (es) => es.map((e) => {
        const r = e.getBoundingClientRect();
        return { id: e.id, x: r.left, y: r.top, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
      }));
      console.log(`[#250 chips ${W}x${H}] panel ${JSON.stringify(panel)} drawn ${JSON.stringify(drawn)}`);
      expect(drawn.length, 'three chips and the corner block').toBe(4);
      const under = drawn.filter((l) => overlapArea(l, panel) > 0).map((l) => `${l.id} x ${Math.round(l.x)}-${Math.round(l.right)} (panel from ${Math.round(panel.x)})`);
      expect(under, 'chips or the corner block drawn under the review panel').toEqual([]);
      expect(await page.$$eval('#counts p', (ps) => ps.map((p) => p.textContent ?? '').filter(Boolean).length), 'the count lines are still there, for screen readers').toBe(3);
    });
  }
});

// ---- #260: the debris panel's commands

/**
 * Where to click the showcase's piece `id` (CSS px of a W×H view), under reduced motion: from Home (the start pose
 * framing every debris shell, no crew served), or after pressing `]` `presses` times, the camera the presses leave
 * (demo.spec.ts's debrisTarget, for one piece). The piece is in front of its planet or beside its disc, clear of the
 * other pieces and of the review panel's column on the right. Null when no such view exists.
 */
function debrisSpot(id: string, view: Box, panelLeft: number): { presses: number; x: number; y: number } | null {
  const { w: W, h: H } = view;
  const base = systemModel(showcaseLayout()), items = drawables(route<DebrisView>('/api/debris'));
  const model = withDebrisHomes(base, planDebris(base, items).pieces.map((p) => p.home));
  const pieces = planDebris(model, items).pieces;
  let pose = startPose(model, shellPoints(model));
  for (let presses = 0; presses <= model.planets.length; presses++) {
    if (presses > 0) { const p = model.planets[presses - 1]!; pose = focusPose(pose, planetCentre(p, 0), p.radius); }
    const at = pieces.map((q) => {
      const home = model.planets.find((p) => p.dirId === q.home);
      const c = home ? planetCentre(home, 0) : [0, 0, 0] as const;
      const o = orbitPoint(q.orbit, 0), s = project(pose, [c[0] + o[0], c[1] + o[1], c[2] + o[2]]);
      const body = project(pose, [c[0], c[1], c[2]]);
      if (!s || !body) return null;
      const disc = projectedRadius(home ? home.radius : model.star.radius, body.depth) * (H / 2);
      const x = view.x + ((s.x + 1) / 2) * W, y = view.y + ((1 - s.y) / 2) * H, r = projectedRadius(q.bound, s.depth) * (H / 2);
      const bx = view.x + ((body.x + 1) / 2) * W, by = view.y + ((1 - body.y) / 2) * H;
      return { id: q.id, x, y, r, clear: s.depth < body.depth || Math.hypot(x - bx, y - by) > disc + r };
    }).filter((a) => a !== null);
    const me = at.find((a) => a.id === id);
    if (me && me.clear && me.r >= 3 && me.x > view.x + 40 && me.x < panelLeft - 40 && me.y > view.y + H * 0.12 && me.y < view.y + H * 0.88 && at.every((b) => b === me || Math.hypot(b.x - me.x, b.y - me.y) > me.r + b.r)) {
      return { presses, x: me.x, y: me.y };
    }
  }
  return null;
}
/** The showcase's longest cleanup (#260): the prunable worktree's `git worktree remove … && git branch -d …`. */
const LONGEST = Object.keys(manifest.debrisDetail).map((id) => ({ id, d: file<{ name: string; cleanup: string | null; inspect: string | null }>(manifest.debrisDetail[id as keyof typeof manifest.debrisDetail]!) }))
  .sort((a, b) => (b.d.cleanup?.length ?? 0) - (a.d.cleanup?.length ?? 0))[0]!;

test.describe('#260 the debris panel at 720 px', () => {
  for (const [W, H] of VIEWPORTS) {
    test(`both command boxes of the longest cleanup (${LONGEST.d.name}) are visible without scrolling, and the panel fits the window, at ${W}x${H}`, async ({ page }) => {
      const server = await showcase(['debris']);
      await open(page, server.url, W, H, async (p) => {
        await expect.poll(async () => { await settle(p); return p.$eval('#debris-hud', (e) => e.textContent ?? ''); }, { timeout: 15_000 }).toContain('debris');
      });
      const panelLeft = (await boxOf(page, '#panel'))?.x ?? W;
      const spot = debrisSpot(LONGEST.id, (await boxOf(page, '#view'))!, panelLeft);
      expect(spot, `a view where ${LONGEST.d.name}'s piece can be clicked`).not.toBeNull();
      for (let k = 0; k < spot!.presses; k++) { await page.locator('#view').press(']'); await settle(page); }
      await page.mouse.click(spot!.x, spot!.y);
      await settle(page);
      await expect(page.locator('#debris-panel .command code').first()).toBeVisible({ timeout: 10_000 });
      await expect(page.locator('#debris-panel dd', { hasText: LONGEST.d.name })).toHaveCount(1);
      await settle(page);
      const n = await page.locator('#debris-panel .command').count();
      expect(n, 'the cleanup and inspect commands').toBe(2);
      const panel = (await boxOf(page, '#debris-panel'))!;
      const measured: { code: Shows; copy: Shows }[] = [];
      for (let i = 1; i <= n; i++) {
        measured.push({ code: await shows(page, '#debris-panel .detail', `#debris-panel .command:nth-of-type(${i}) code`),
          copy: await shows(page, '#debris-panel .detail', `#debris-panel .command:nth-of-type(${i}) button`) });
      }
      console.log(`[#260 ${W}x${H}] panel ${JSON.stringify(panel)} commands ${JSON.stringify(measured)}`);
      expect(panel.y, 'the panel\'s top is in the window').toBeGreaterThanOrEqual(0);
      expect(panel.bottom, 'the panel\'s bottom is in the window').toBeLessThanOrEqual(H);
      expect(measured.map((m) => m.code.scrollTop), 'nothing scrolled yet').toEqual(measured.map(() => 0));
      const hidden = measured.flatMap((m, i) => [m.code.inside ? null : `command ${i + 1}'s text at y ${m.code.el[1]}-${m.code.el[3]}`, m.copy.inside ? null : `command ${i + 1}'s copy button at y ${m.copy.el[1]}-${m.copy.el[3]}`])
        .filter((x) => x !== null).map((x) => `${x}, the detail showing y ${measured[0]!.code.visible[0]}-${measured[0]!.code.visible[1]}`);
      expect(hidden, 'parts of the commands out of view without scrolling (#260 criterion 1)').toEqual([]);
    });
  }

  test('every command can be reached by scrolling inside the debris panel, which stays in the window, at 1280x720 (guard for the fix)', async ({ page }) => {
    const [W, H] = [1280, 720];
    const server = await showcase(['debris']);
    await open(page, server.url, W, H, async (p) => {
      await expect.poll(async () => { await settle(p); return p.$eval('#debris-hud', (e) => e.textContent ?? ''); }, { timeout: 15_000 }).toContain('debris');
    });
    const spot = debrisSpot(LONGEST.id, (await boxOf(page, '#view'))!, (await boxOf(page, '#panel'))?.x ?? W)!;
    for (let k = 0; k < spot.presses; k++) { await page.locator('#view').press(']'); await settle(page); }
    await page.mouse.click(spot.x, spot.y);
    await settle(page);
    await expect(page.locator('#debris-panel .command code').first()).toBeVisible({ timeout: 10_000 });
    await settle(page);
    for (const part of ['code', 'button']) {
      for (let i = 1; i <= 2; i++) {
        const sel = `#debris-panel .command:nth-of-type(${i}) ${part}`;
        await page.locator(sel).evaluate((e) => e.scrollIntoView({ block: 'nearest' }));
        const s = await shows(page, '#debris-panel .detail', sel);
        expect(s.inside, `${sel} can be scrolled into view inside the panel (${JSON.stringify(s)})`).toBe(true);
      }
    }
    const panel = (await boxOf(page, '#debris-panel'))!;
    expect(panel.y).toBeGreaterThanOrEqual(0);
    expect(panel.bottom).toBeLessThanOrEqual(H);
  });
});

// ---- #190, #191: the drone panel's files and timeline

/**
 * The Day 9 session's shape (#190: `feature/81-sun`, 16 files in 8 folders), as a detail answer for whichever session
 * the panel asks about, at its own real UTC start and end times (#191). Invented paths; the counts are only edit counts.
 */
function sixteenFiles(s: DroneSession, head: string): DroneDetailResult {
  const folders = ['web/src/render', 'web/src/model', 'web/src/camera', 'web/src/labels', 'src/core/contract', 'src/core/layout', 'test/render', 'docs/features'];
  const paths = folders.flatMap((d, i) => [`${d}/sun-${i}.ts`, `${d}/star-${i}.ts`]).sort((a, b) => {
    const [fa, fb] = [a.slice(0, a.lastIndexOf('/')), b.slice(0, b.lastIndexOf('/'))];
    return fa !== fb ? (fa < fb ? -1 : 1) : a < b ? -1 : a > b ? 1 : 0;
  });
  const files = paths.map((path, i) => ({ fileId: fileIdOf(path), path, edits: 1 + (i % 4) }));
  // every edit in one of the 24 slices, spread over the session (the check: they add up to every edit)
  const buckets = Array.from({ length: DETAIL_BUCKETS }, () => 0);
  files.forEach((f, i) => { buckets[(i * 3) % DETAIL_BUCKETS]! += f.edits; });
  const d: DroneDetailResult = { ok: true, schemaVersion: 'drone-detail.1', head, key: s.key, startedAt: s.startedAt, endedAt: s.endedAt,
    files, otherFiles: 0, otherEdits: 0, buckets, spanMs: Date.parse(s.endedAt) - Date.parse(s.startedAt), needsRescan: false };
  const problems = droneDetailProblems(d);
  if (problems.length > 0) throw new Error(`the 16-file detail is refused by the view's check: ${problems.join('; ')}`);
  return d;
}

/** A showcase drone to click from the start pose (no debris or crew served): clear of the other drones and of the review panel's column. */
function droneSpot(model: SystemModel, sessions: readonly DroneSession[], view: Box, panelLeft: number): { s: DroneSession; x: number; y: number } | null {
  const { w: W, h: H } = view;
  const pose = startPose(model);
  const at = sessions.filter((s) => s.home !== null).map((s) => {
    const d = placeDrone(model, s.home!, s.seed, 0);
    const p = d ? project(pose, d.centre) : null;
    return p ? { s, x: view.x + ((p.x + 1) / 2) * W, y: view.y + ((1 - p.y) / 2) * H, r: projectedRadius(DRONE_PICK_RADIUS, p.depth) * (H / 2) } : null;
  }).filter((a) => a !== null);
  const pick = at.find((a) => a.r >= 3 && a.x > view.x + 40 && a.x < panelLeft - 40 && a.y > view.y + H * 0.12 && a.y < view.y + H * 0.85 && at.every((b) => b === a || Math.hypot(b.x - a.x, b.y - a.y) > 2 * (a.r + b.r)));
  return pick ? { s: pick.s, x: pick.x, y: pick.y } : null;
}

async function openSixteen(page: Page, W: number, H: number): Promise<void> {
  const view = route<DroneView>('/api/drones');
  const server = await showcase(['drones'], {
    droneDetail: async (q) => { const s = view.sessions.find((x) => x.key === q.key); return s ? sixteenFiles(s, q.at) : { ok: false, error: 'no-such-session' }; },
  });
  await open(page, server.url, W, H, async (p) => {
    await expect.poll(async () => { await settle(p); return p.$eval('#drones-hud', (e) => e.textContent ?? ''); }, { timeout: 15_000 }).toContain('drone');
  });
  const spot = droneSpot(systemModel(showcaseLayout()), view.sessions, (await boxOf(page, '#view'))!, (await boxOf(page, '#panel'))?.x ?? W);
  expect(spot, 'a showcase drone in clear view from the start pose').not.toBeNull();
  await page.mouse.click(spot!.x, spot!.y);
  await settle(page);
  await expect(page.locator('#drone-panel:not([hidden])'), `the drone panel opened for ${spot!.s.key} clicked at ${Math.round(spot!.x)},${Math.round(spot!.y)}`).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('#drone-panel canvas.timeline'), 'its detail loaded (the panel says otherwise)').toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('#drone-panel li')).toHaveCount(16);
  await settle(page);
}

test.describe('#190 #191 the drone panel with a 16-file session', () => {
  for (const [W, H] of VIEWPORTS) {
    test(`the edit timeline is visible without scrolling, and the panel fits the window, at ${W}x${H} (#190 AC 1, 2)`, async ({ page }) => {
      await openSixteen(page, W, H);
      const panel = (await boxOf(page, '#drone-panel'))!;
      const timeline = await shows(page, '#drone-panel .detail', '#drone-panel canvas.timeline');
      const axis = await shows(page, '#drone-panel .detail', '#drone-panel .axis');
      console.log(`[#190 ${W}x${H}] panel ${JSON.stringify(panel)} timeline ${JSON.stringify(timeline)} axis ${JSON.stringify(axis)}`);
      expect(panel.y, 'the panel\'s top is in the window').toBeGreaterThanOrEqual(0);
      expect(panel.bottom, 'the panel\'s bottom is in the window').toBeLessThanOrEqual(H);
      expect(timeline.scrollTop, 'nothing scrolled yet').toBe(0);
      expect(timeline.inside, `the timeline graph is in view with no scrolling: graph at y ${timeline.el[1]}-${timeline.el[3]}, the detail showing y ${timeline.visible[0]}-${timeline.visible[1]} (${timeline.clientHeight} of ${timeline.scrollHeight} px)`).toBe(true);
    });
  }

  test('the timeline can be reached by scrolling inside the panel at 1280x720 (guard for the fix, #190 AC 2)', async ({ page }) => {
    await openSixteen(page, 1280, 720);
    await page.locator('#drone-panel canvas.timeline').evaluate((e) => e.scrollIntoView({ block: 'nearest' }));
    const s = await shows(page, '#drone-panel .detail', '#drone-panel canvas.timeline');
    expect(s.inside, JSON.stringify(s)).toBe(true);
    const last = await shows(page, '#drone-panel .detail', '#drone-panel li:last-of-type');
    await page.locator('#drone-panel ul:last-of-type li:last-of-type').evaluate((e) => e.scrollIntoView({ block: 'nearest' }));
    expect((await shows(page, '#drone-panel .detail', '#drone-panel ul:last-of-type li:last-of-type')).inside, `the last file can be scrolled to (${JSON.stringify(last)})`).toBe(true);
  });

  for (const [W, H] of VIEWPORTS) {
    test(`the timeline's start time sits under the graph's left end and its end time under its right end, on one line, at ${W}x${H} (#191 AC 1)`, async ({ page }) => {
      await openSixteen(page, W, H);
      const m = await page.evaluate(() => {
        const r = (e: Element) => { const b = e.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; };
        const canvas = document.querySelector('#drone-panel canvas.timeline')!, spans = [...document.querySelectorAll('#drone-panel .axis span')];
        return { graph: r(canvas), start: r(spans[0]!), end: r(spans[1]!), texts: spans.map((s) => s.textContent), panel: r(document.querySelector('#drone-panel')!) };
      });
      console.log(`[#191 ${W}x${H}] ${JSON.stringify(m)}`);
      expect(m.texts.every((t) => / UTC$/.test(t ?? '')), 'both times are real UTC times').toBe(true);
      expect.soft(Math.round(m.end.top), `the end time is on the start time's line (start top ${m.start.top}, end top ${m.end.top})`).toBe(Math.round(m.start.top));
      expect.soft(Math.abs(m.start.left - m.graph.left), `the start time begins at the graph's left end (${m.start.left} vs ${m.graph.left})`).toBeLessThanOrEqual(1);
      expect.soft(Math.abs(m.end.right - m.graph.right), `the end time ends at the graph's right end (${m.end.right} vs ${m.graph.right})`).toBeLessThanOrEqual(1);
    });
  }
});

// ---- #198: the drone panel's corner and the planet labels under it (drone-panel.spec.ts's repo and drone)

/** drone-panel.spec.ts's repo: planets aa (two files) and bb (one), and a README on the star, all fogged; scanned, served with one drone on bb (seed 28). */
async function twoPlanets(): Promise<{ server: CommetServer; layout: LayoutV1; s: DroneSession }> {
  const dir = realTempDir('commet-198-');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']]) git('config', k!, v!);
  for (const [path, text] of [['aa/one.ts', 'one\n'], ['aa/two.ts', 'two\n'], ['bb/three.ts', 'three\n'], ['README.md', '# r\n']]) {
    mkdirSync(dirname(join(dir, path!)), { recursive: true });
    writeFileSync(join(dir, path!), text!);
  }
  git('add', '-A');
  const at = '2026-10-10T09:00:00Z';
  execFileSync('git', ['commit', '-q', '-m', at], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at } });
  expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
  const layout = JSON.parse(readFileSync(join(dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1;
  const bb = systemModel(layout).planets.find((p) => p.path === 'bb')!;
  const s = session(1, bb.dirId as DirId, { seed: 28 });
  const server = await startServer({
    stateDir: join(dir, '.git', 'commet'), webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => readFog(dir), unseen: (q) => readUnseen(dir, q), beacons: () => readBeacons(dir), cochange: () => readCoChange(dir),
    drones: async () => droneView(layout.source.head, [s]),
    droneDetail: async (q) => ({ ok: true, schemaVersion: 'drone-detail.1', head: q.at, key: q.key, startedAt: s.startedAt, endedAt: s.endedAt,
      files: [{ fileId: fileIdOf('bb/three.ts'), path: 'bb/three.ts', edits: 3 }], otherFiles: 0, otherEdits: 0,
      buckets: Array.from({ length: DETAIL_BUCKETS }, (_, i) => (i === DETAIL_BUCKETS - 1 ? 3 : 0)), spanMs: 3_600_000, needsRescan: false }),
  });
  servers.push(server);
  return { server, layout, s };
}

/** Opaque pixels of the label canvas (the bitmap labels: planet names, notes, drones, the info and help lines) inside a CSS box. */
const labelPixelsUnder = (page: Page, b: Box) => page.evaluate((b) => {
  const c = document.getElementById('labels') as HTMLCanvasElement, r = c.getBoundingClientRect();
  const kx = c.width / r.width, ky = c.height / r.height;
  const x0 = Math.max(0, Math.floor((b.x - r.left) * kx)), y0 = Math.max(0, Math.floor((b.y - r.top) * ky));
  const x1 = Math.min(c.width, Math.ceil((b.right - r.left) * kx)), y1 = Math.min(c.height, Math.ceil((b.bottom - r.top) * ky));
  if (x1 <= x0 || y1 <= y0) return 0;
  const px = c.getContext('2d')!.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  let n = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i]! > 0) n++;
  return n;
}, b);

test.describe('#198 the drone panel and the planets under its corner', () => {
  for (const [W, H] of VIEWPORTS) {
    test(`no planet label is drawn under the open drone panel at ${W}x${H} (#198 AC 1)`, async ({ page }) => {
      const { server, layout, s } = await twoPlanets();
      await open(page, server.url, W, H, async (p) => {
        await expect.poll(async () => { await settle(p); return p.$eval('#drones-hud', (e) => e.textContent ?? ''); }, { timeout: 15_000 }).toContain('1 drone shown');
      });
      const model = systemModel(layout), pose = startPose(model);
      const at = project(pose, placeDrone(model, s.home!, s.seed, 0)!.centre)!;
      const v = (await boxOf(page, '#view'))!; // the canvas: a whole-number upscale of the internal frame, centred in the window
      await page.mouse.click(v.x + ((at.x + 1) / 2) * v.w, v.y + ((1 - at.y) / 2) * v.h);
      await page.waitForSelector('#drone-panel:not([hidden]) li', { timeout: 10_000 });
      await settle(page);
      const panel = (await boxOf(page, '#drone-panel'))!;
      const dock = await page.$eval('#drone-panel', (e) => ({ left: (e as HTMLElement).style.left, right: (e as HTMLElement).style.right, top: (e as HTMLElement).style.top, bottom: (e as HTMLElement).style.bottom }));
      const planets = model.planets.map((p) => {
        const c = project(pose, planetCentre(p, 0))!, r = projectedRadius(p.radius, c.depth) * (v.h / 2);
        const x = v.x + ((c.x + 1) / 2) * v.w, y = v.y + ((1 - c.y) / 2) * v.h;
        const disc: Box = { x: x - r, y: y - r, w: 2 * r, h: 2 * r, right: x + r, bottom: y + r };
        return { path: p.path, centre: [Math.round(x), Math.round(y)], r: Math.round(r), discUnderPanel: Math.round(overlapArea(disc, panel)) };
      });
      const under = await labelPixelsUnder(page, panel);
      // the same box with the panel closed: what the labels draw there when nothing covers it
      await page.locator('#drone-panel').press('Escape');
      await settle(page);
      const bare = await labelPixelsUnder(page, panel);
      console.log(`[#198 ${W}x${H}] panel ${JSON.stringify(panel)} dock ${JSON.stringify(dock)} label px under it ${under} (panel closed: ${bare}) planets ${JSON.stringify(planets)}`);
      expect(under, `label pixels drawn under the open drone panel (docked ${JSON.stringify(dock)}; planets ${JSON.stringify(planets)})`).toBe(0);
    });
  }
});
