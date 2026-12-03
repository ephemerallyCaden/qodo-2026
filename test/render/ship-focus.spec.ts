// Clicking the crew's ship (#207): the built view (dist/web) served by the real server over the crew fixture repo
// (test/fixtures/crew: an invented crew of six, two bots), scanned with the CLI, under reduced motion so the view's
// clock holds at frame 0 and a focus cuts. Clicking the hull (between its portholes) focuses the ship the way
// clicking a planet does: the status line and the map's text say so, and the camera frames it (a porthole is where
// this checkout's focus pose puts it, with the ship bigger on screen; the exact pose is ship-focus.test.ts's, and the
// depth fade moves the hull off its palette colours, so pixels aren't counted). Clicking a porthole, there or from the start
// view, opens that crew member's panel led by roughly what they worked on (their most-touched planet and file).
// Esc, Home and ] leave the ship as they leave a planet.
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { WEB_DIST } from '../../src/core/contract/api.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { applyChart, readDroneDetail, readDrones, readFog } from '../../src/state/chart.js';
import { applyBeacon, readBeacons } from '../../src/state/beacons.js';
import { readCoChange } from '../../src/state/cochange.js';
import { readDebrisDetail, readDebrisView } from '../../src/state/debris.js';
import { readCrew, readCrewDetail } from '../../src/state/crew.js';
import { focusPose, pick, project, startPose, type OrbitPose } from '../../web/src/camera/pose.js';
import { hullOccluders, placeShip, portholes, shipCorners, shipTarget } from '../../web/src/crew/place.js';
import { systemModel, type SystemModel } from '../../web/src/model/system.js';
import { buildShip, type ShipSpec } from '../../web/src/render/ship-spec.js';
import { cli } from '../fixtures/cli.js';
import { buildCrewRepo } from '../fixtures/crew/repo.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const W = 1280, H = 720;
const ABOARD = 'crew: 6 aboard, 2 bot or agent authors left out';
const servers: CommetServer[] = [];
test.afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
test.afterAll(() => removeTempDirs());

/** The crew fixture, scanned and served as `commet open` serves it (the crew routes included). */
async function serve(): Promise<{ server: CommetServer; layout: LayoutV1 }> {
  const { dir } = await buildCrewRepo(realTempDir('commet-ship-focus-'));
  expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
  const server = await startServer({
    stateDir: join(dir, '.git', 'commet'), webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => readFog(dir), chart: (a) => applyChart(dir, a),
    crew: () => readCrew(dir), crewDetail: (q) => readCrewDetail(dir, q),
    // the map's other routes, as `commet open` always serves them (none adds anything here: the fixture has no agent
    // sessions or stale branches). A route left out answers 501, and its refresh says "… unavailable: … 501" on the
    // status line over the line under test whenever it lands (#440's CI, d88c0b98: co-change; beacons locally)
    cochange: () => readCoChange(dir), beacons: () => readBeacons(dir), beacon: (a) => applyBeacon(dir, a),
    drones: () => readDrones(dir), droneDetail: (q) => readDroneDetail(dir, q), debris: () => readDebrisView(dir), debrisDetail: (q) => readDebrisDetail(dir, q),
  });
  servers.push(server);
  return { server, layout: JSON.parse(readFileSync(join(dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1 };
}

const toWindow = (q: { x: number; y: number }) => ({ x: ((q.x + 1) / 2) * W, y: ((1 - q.y) / 2) * H });
const toNdc = (p: { x: number; y: number }) => ({ x: (p.x / W) * 2 - 1, y: 1 - (p.y / H) * 2 });
/** Seat `seat`'s porthole centre in the window under `pose` (window px), at frame 0. */
function seatAt(model: SystemModel, spec: ShipSpec, pose: OrbitPose, seat: number): { x: number; y: number } {
  return toWindow(project(pose, portholes(spec, placeShip(model, 0), 0)[seat]!.centre)!);
}
/** The ship's box on screen under `pose` (window px), at frame 0. */
function shipBox(model: SystemModel, spec: ShipSpec, pose: OrbitPose): { x: number; y: number; w: number; h: number } {
  const ps = shipCorners(model, spec).map((c) => toWindow(project(pose, c)!));
  const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}
/**
 * A point on the hull under `pose`, well clear of every porthole (each grown to twice its size and to the crew's
 * click minimum): what clicking the ship itself, not a crew member, means. From this checkout's own pick code.
 */
function hullPoint(model: SystemModel, spec: ShipSpec, pose: OrbitPose): { x: number; y: number } {
  const hull = hullOccluders(model, spec, 0), holes = portholes(spec, placeShip(model, 0), 0).map((h) => ({ centre: h.centre, radius: h.radius * 2 }));
  const b = shipBox(model, spec, pose);
  for (let v = 0.5; v < 0.95; v += 0.05) {
    for (const u of [0.5, 0.4, 0.6, 0.3, 0.7]) {
      const p = { x: b.x + u * b.w, y: b.y + v * b.h };
      if (pick(pose, toNdc(p), hull, [], 0) !== null && pick(pose, toNdc(p), holes, [], 0.03) === null) return p;
    }
  }
  throw new Error('no hull point clear of the portholes');
}

const status = (page: Page) => page.$eval('#status', (e) => e.textContent ?? '');
const summary = (page: Page) => page.$eval('#summary', (e) => e.textContent ?? '');
const panelText = (page: Page) => page.$eval('#crew-panel', (e) => ((e as HTMLElement).hidden ? null : e.textContent));
const leadText = (page: Page) => page.$eval('#crew-panel', (e) => {
  const lead = (e as HTMLElement).hidden ? null : e.querySelector<HTMLElement>('.lead');
  return lead && !lead.hidden ? lead.textContent : null;
});

async function open(page: Page, url: string): Promise<string[]> {
  await page.setViewportSize({ width: W, height: H });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  await expect.poll(() => page.$eval('#crew-hud', (e) => e.textContent ?? ''), { timeout: 30_000 }).toBe(ABOARD); // the scan and first load, on a loaded machine
  return errors;
}

test('clicking the ship\'s hull focuses it as a planet is focused: said, framed, and left by Esc, Home and ]', async ({ page }) => {
  const { server, layout } = await serve();
  const errors = await open(page, server.url);
  const model = systemModel(layout), spec = buildShip(6), start = startPose(model, shipCorners(model, spec));
  const aim = shipTarget(model, spec, 0)!, focused = focusPose(start, aim.sphere.centre, aim.sphere.radius, aim.facing);
  const before = shipBox(model, spec, start), after = shipBox(model, spec, focused);
  console.log(`ship on screen: ${before.w.toFixed(0)}x${before.h.toFixed(0)} px at the start view, ${after.w.toFixed(0)}x${after.h.toFixed(0)} px focused`);
  expect(after.h).toBeGreaterThan(before.h * 1.25); // not vacuous: the focus frames the ship bigger than the start view does

  await page.mouse.click(...Object.values(hullPoint(model, spec, start)) as [number, number]);
  await expect.poll(() => status(page), { timeout: 10_000 }).toBe('focused the crew ship, 6 aboard');
  expect(await summary(page)).toMatch(/^focused the crew ship, 6 aboard\. /); // the map's text says it first
  expect(await panelText(page)).toBeNull(); // the hull is the ship, not a crew member
  // framed: a porthole is where this checkout's focus pose puts it
  const bram = seatAt(model, spec, focused, 1), was = seatAt(model, spec, start, 1);
  expect(Math.hypot(bram.x - was.x, bram.y - was.y)).toBeGreaterThan(40); // a click there at the start view would miss Bram
  await page.mouse.click(bram.x, bram.y);
  await expect.poll(() => leadText(page), { timeout: 10_000 }).toBe('worked on ui · most often ui/nav.ts');
  expect(await panelText(page)).toContain('Bram Tiller');
  expect(await status(page)).not.toBe('free flight'); // picking a crew member keeps the ship in focus

  // Esc closes the panel (its own), then leaves the focus
  await page.keyboard.press('Escape');
  await expect.poll(() => panelText(page)).toBeNull();
  await page.keyboard.press('Escape');
  await expect.poll(() => status(page)).toBe('free flight');
  expect(await summary(page)).not.toContain('crew ship');
  // Home, from a ship in focus
  await page.keyboard.press('h');
  await page.mouse.click(...Object.values(hullPoint(model, spec, start)) as [number, number]);
  await expect.poll(() => status(page)).toBe('focused the crew ship, 6 aboard');
  await page.keyboard.press('h');
  await expect.poll(() => status(page)).toBe('free flight');
  // back at the start view: a porthole is where it was at first
  const ada = seatAt(model, spec, start, 5);
  await page.mouse.click(ada.x, ada.y);
  await expect.poll(() => leadText(page), { timeout: 10_000 }).toBe('worked mostly on engine · most often engine/physics.ts');
  await page.keyboard.press('Escape'); // the panel's own Escape closes it
  await expect.poll(() => panelText(page)).toBeNull();
  // ] from a ship in focus goes to the first planet
  await page.mouse.click(...Object.values(hullPoint(model, spec, start)) as [number, number]);
  await expect.poll(() => status(page)).toBe('focused the crew ship, 6 aboard');
  await page.keyboard.press(']');
  await expect.poll(() => status(page)).toMatch(/^focused (?!the crew ship)/);
  expect(errors).toEqual([]);
});

test('clicking a porthole from the start view opens that crew member\'s panel, led by their most-touched planet', async ({ page }) => {
  const { server, layout } = await serve();
  const errors = await open(page, server.url);
  const model = systemModel(layout), spec = buildShip(6), start = startPose(model, shipCorners(model, spec));
  // seat 5: the fixture's last teammate by person id, Ada Quill (engine twice, ui once)
  const ada = seatAt(model, spec, start, 5);
  await page.mouse.click(ada.x, ada.y);
  await expect.poll(() => leadText(page), { timeout: 10_000 }).toBe('worked mostly on engine · most often engine/physics.ts');
  const text = (await panelText(page))!;
  expect(text).toContain('Ada Quill');
  // the line comes first under the title, before their rows and lists; and no total anywhere (Rule 6). #440's card head
  // is its kicker row (role and close), the name as the title, then this line (ui/card.ts cardHead)
  expect(await page.$eval('#crew-panel', (e) => [...e.children].map((c) => (c.classList.contains('lead') ? 'lead' : c.classList.contains('card-title') ? 'title' : c.tagName.toLowerCase()))))
    .toEqual(['div', 'title', 'lead', 'dl', 'section']);
  expect(text).toContain('engine/');
  expect(text).not.toMatch(/total|in all|altogether|\d+ files/i);
  await expect.poll(() => status(page)).toBe('showing what Ada Quill touched in the scan window'); // the start view stays: a porthole isn't the ship
  expect(errors).toEqual([]);
});
