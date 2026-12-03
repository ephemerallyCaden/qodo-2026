// Two-finger pan in live mode (the human, 2026-12-03: "click with two fingers and drag to pan"): the built view
// (dist/web, global-setup.ts) served by the real server over a small temp repo. A trackpad's two-finger click is a
// secondary press, so Playwright's right-button drag is that gesture. Grabbing a planet with it and dragging moves
// the camera parallel to the screen: the planet ends up where this checkout's own pan maths put it (under the
// pointer, give or take its depth), and a click there focuses it. The browser's context menu never opens on the
// map. Reduced motion, so the view's clock holds at frame 0 and only the camera moves the planets.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { WEB_DIST } from '../../src/core/contract/api.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { applyChart, readFog } from '../../src/state/chart.js';
import { panMove, panOf } from '../../web/src/camera/pan.js';
import { fovOf, project, projectedRadius, startPose, type OrbitPose } from '../../web/src/camera/pose.js';
import { planetCentre, systemModel } from '../../web/src/model/system.js';
import { add, type Vec3 } from '../../web/src/model/vec.js';
import { cli } from '../fixtures/cli.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const W = 1280, H = 720;
const servers: CommetServer[] = [];
test.afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
test.afterAll(() => removeTempDirs());

/** A repo with planets aa and bb and a README on the star, scanned and served with no crew, drones or debris, so the start pose is the layout's own. */
async function serve(): Promise<{ server: CommetServer; layout: LayoutV1 }> {
  const dir = realTempDir('commet-pan-');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']]) git('config', k!, v!);
  for (const [path, text] of [['aa/one.ts', 'one\n'], ['aa/two.ts', 'two\n'], ['bb/three.ts', 'three\n'], ['README.md', '# r\n']]) {
    mkdirSync(dirname(join(dir, path!)), { recursive: true });
    writeFileSync(join(dir, path!), text!);
  }
  git('add', '-A');
  execFileSync('git', ['commit', '-q', '-m', 'one'], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-10T09:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T09:00:00Z' } });
  expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
  const server = await startServer({
    stateDir: join(dir, '.git', 'commet'), webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => readFog(dir), chart: (a) => applyChart(dir, a),
  });
  servers.push(server);
  return { server, layout: JSON.parse(readFileSync(join(dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1 };
}

/** A world point in window CSS px (the view canvas fills the 1280×720 window), with its disc's radius in px. */
function onScreen(pose: OrbitPose, pt: Vec3, radius: number): { x: number; y: number; r: number } {
  const q = project(pose, pt)!;
  return { x: ((q.x + 1) / 2) * W, y: ((1 - q.y) / 2) * H, r: projectedRadius(radius, q.depth, fovOf(pose)) * (H / 2) };
}
/** The element under a window point is the map canvas (not a panel or HUD control over it). */
const onMap = (page: Page, x: number, y: number) => page.evaluate(([px, py]) => document.elementFromPoint(px!, py!)?.id === 'view', [x, y]);

test('a two-finger (secondary-button) drag pans the map: the grabbed planet follows the pointer, and no context menu opens', async ({ page }) => {
  const { server, layout } = await serve();
  await page.setViewportSize({ width: W, height: H });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(server.url);
  await expect(page.locator('#summary')).toContainText('planets:', { timeout: 30_000 });
  await page.evaluate(() => {
    const w = window as unknown as { menus: boolean[] };
    w.menus = [];
    addEventListener('contextmenu', (e) => w.menus.push(e.defaultPrevented)); // after the canvas's own listener
  });

  const model = systemModel(layout), start = startPose(model);
  // a planet and a drag towards the middle of the window, both ends on the map itself
  const plans = model.planets.map((p) => {
    const from = onScreen(start, planetCentre(p, 0), p.radius);
    const dx = from.x < W / 2 ? 220 : -220, dy = from.y < H / 2 ? 110 : -110;
    const moved: OrbitPose = { ...start, target: add(start.target, panMove(start, panOf(dx, dy, W, H), 1)) };
    return { p, from, dx, dy, to: onScreen(moved, planetCentre(p, 0), p.radius) };
  });
  let plan: (typeof plans)[number] | undefined;
  for (const c of plans) if (await onMap(page, c.from.x, c.from.y) && await onMap(page, c.to.x, c.to.y)) { plan = c; break; }
  expect(plan, 'a planet to grab, with room to drag it').toBeDefined();
  const { p, from, dx, dy, to } = plan!;
  // the pan is the camera's: the planet moves with the drag, as far as its depth lets a pan move it
  expect(Math.sign(to.x - from.x)).toBe(Math.sign(dx));
  expect(Math.sign(to.y - from.y)).toBe(Math.sign(dy));
  // and far enough that a click at its new place could not have hit it at its old one
  expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeGreaterThan(3 * Math.max(from.r, 0.04 * (H / 2)));

  await page.mouse.move(from.x, from.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 12 });
  await page.mouse.up({ button: 'right' });
  const menus = await page.evaluate(() => (window as unknown as { menus: boolean[] }).menus);
  expect(menus.length, 'the secondary press asked for a context menu').toBeGreaterThan(0);
  expect(menus.every(Boolean), 'and the map refused every one').toBe(true);
  await expect(page.locator('#status')).not.toContainText('focused'); // a secondary press never picks

  await page.mouse.click(to.x, to.y);
  await expect(page.locator('#status')).toContainText(`focused ${p.path}`, { timeout: 10_000 });
  expect(errors).toEqual([]);
});
