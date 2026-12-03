// Hover feedback (ui/hover.ts): a pointer resting on a planet, no button held, gives the pointer cursor, a pixel
// bracket round the planet in the UI's ink, and a tooltip with its name, files, fog and health that ends with what
// a click does; leaving the canvas clears all three, and the frame is exactly what it was before the hover. Drives
// the built view (dist/web) against a real `startServer` on a temp repo, as review.spec.ts does, under reduced
// motion so the frame holds still and only the hover changes the pixels. The review panel starts closed (map chrome C,
// #440), so neither test waits on it or opens it.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { WEB_DIST } from '../../src/core/contract/api.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { project, startPose } from '../../web/src/camera/pose.js';
import { planetCentre, systemModel } from '../../web/src/model/system.js';
import { BRACKET_COLOUR } from '../../web/src/ui/hover.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { applyChart, readFog } from '../../src/state/chart.js';
import { readDiff, readUnseen } from '../../src/state/diff.js';
import { cli } from '../fixtures/cli.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';
import { decodeScreenshot } from './png.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const W = 1280, H = 720;

const servers: CommetServer[] = [];
test.afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
test.afterAll(() => removeTempDirs());

/** review.spec.ts's repo: planets aa (two files) and bb (one), and a README on the star, all fogged; scanned and served. */
async function fixture(): Promise<{ server: CommetServer; layout: LayoutV1 }> {
  const dir = realTempDir('commet-hover-');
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
  const server = await startServer({
    stateDir: join(dir, '.git', 'commet'), webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => readFog(dir), unseen: (q) => readUnseen(dir, q), diff: (q, s) => readDiff(dir, q, s), chart: (a) => applyChart(dir, a),
  });
  servers.push(server);
  return { server, layout: JSON.parse(readFileSync(join(dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1 };
}

const rgb = [1, 3, 5].map((k) => parseInt(BRACKET_COLOUR.slice(k, k + 2), 16));
/** The page's pixels in a box, as the user sees them. */
const shot = async (page: Page, box: { x: number; y: number; width: number; height: number }) => decodeScreenshot(await page.screenshot({ clip: box }));
/** Pixels in the bracket's colour. */
const inked = (f: { rgba: Uint8Array }) => {
  let n = 0;
  for (let i = 0; i < f.rgba.length; i += 4) if (f.rgba[i] === rgb[0] && f.rgba[i + 1] === rgb[1] && f.rgba[i + 2] === rgb[2]) n++;
  return n;
};
const cursor = (page: Page) => page.$eval('#view', (c) => getComputedStyle(c).cursor);
const tip = (page: Page) => page.evaluate(() => {
  const t = document.getElementById('hover-tip');
  return t && !t.hidden && t.getClientRects().length > 0 ? t.innerText : null;
});

test.use({ viewport: { width: W, height: H } });
// fail fast: a stale premise (a panel that never opens) shouldn't cost two 2-minute timeouts a run
test.setTimeout(60_000);

/** The map has loaded: the screen-reader summary names its planets (live.ts summarise, after the first layout). */
const mapLoaded = (page: Page) => expect.poll(() => page.$eval('#summary', (s) => s.textContent ?? ''), { timeout: 20_000 }).toMatch(/\bplanets?\b/);
/** A world point's position in the viewport at frame 0 from the start pose (no crew or debris: Home is the layout's own). */
const screenAt = (model: ReturnType<typeof systemModel>, c: [number, number, number]) => {
  const at = project(startPose(model), c)!;
  return { x: ((at.x + 1) / 2) * W, y: ((1 - at.y) / 2) * H };
};
/** The points where the view canvas itself gets the pointer (the label canvas lets it through; the HUD and panels don't). */
const onCanvas = async <T extends { x: number; y: number }>(page: Page, pts: T[]): Promise<T[]> => {
  const hits = await page.evaluate((ps) => ps.map((p) => document.elementFromPoint(p.x, p.y)?.id === 'view'), pts.map(({ x, y }) => ({ x, y })));
  return pts.filter((_, i) => hits[i]);
};

test('hovering a planet shows the pointer, a bracket round it and its tooltip; leaving clears them', async ({ page }) => {
  const { server, layout } = await fixture();
  await page.emulateMedia({ reducedMotion: 'reduce' }); // frame 0 holds: only the hover changes the pixels
  await page.goto(server.url);
  await mapLoaded(page); // map chrome C (#440): the review panel starts closed, so the map itself is the ready signal
  // a planet the canvas gets the pointer at (no HUD, chip or panel over it): its centre at frame 0 from the start pose
  const model = systemModel(layout);
  const spots = await onCanvas(page, model.planets.map((p) => ({ path: p.path, ...screenAt(model, planetCentre(p, 0)) })));
  expect(spots.length, 'a planet the canvas gets the pointer at').toBeGreaterThan(0);
  const spot = spots[0]!;
  const box = { x: Math.max(0, Math.round(spot.x - 120)), y: Math.max(0, Math.round(spot.y - 120)), width: 240, height: 240 };
  await page.mouse.move(2, H - 2); // on the canvas, over empty space
  await page.waitForTimeout(300);
  expect(await tip(page)).toBeNull();
  expect(await cursor(page)).not.toBe('pointer');
  const before = await shot(page, box);

  await page.mouse.move(spot.x, spot.y, { steps: 4 });
  await expect.poll(() => cursor(page), { timeout: 10_000 }).toBe('pointer');
  const text = await tip(page);
  expect(text).toContain(spot.path);
  expect(text).toMatch(/\d+ files?/);
  expect(text).toContain('fogged');
  expect(text).toContain('health: ');
  expect(text!.trim().split('\n').at(-1)).toBe('click to focus');
  // the tooltip is beside the pointer and ≥ 16 px text
  expect(await page.$eval('#hover-tip', (t) => parseFloat(getComputedStyle(t).fontSize))).toBeGreaterThanOrEqual(16);
  // the bracket: ink pixels round the planet that weren't there, and only there (the tooltip is outside the box below and right)
  await page.$eval('#hover-tip', (t) => { (t as HTMLElement).style.visibility = 'hidden'; }); // the tooltip's own ink isn't the bracket
  const hovered = await shot(page, box);
  await page.$eval('#hover-tip', (t) => { (t as HTMLElement).style.visibility = ''; });
  const added = inked(hovered) - inked(before);
  expect(added).toBeGreaterThan(16);
  let changed = 0;
  for (let i = 0; i < before.rgba.length; i += 4) {
    if (before.rgba.slice(i, i + 3).join() === hovered.rgba.slice(i, i + 3).join()) continue;
    changed++;
    expect(hovered.rgba.slice(i, i + 3).join()).toBe(rgb.join()); // every pixel the hover changed is the bracket's ink
  }
  expect(changed).toBe(added);

  // leaving the canvas clears the cursor, the tooltip and the bracket: the frame is the one before
  await page.dispatchEvent('#view', 'pointerleave'); // the pointer left the canvas (onto a panel, or off the page)
  await expect.poll(() => tip(page), { timeout: 10_000 }).toBeNull();
  expect(await cursor(page)).not.toBe('pointer');
  await page.waitForTimeout(300);
  const after = await shot(page, box);
  expect(Buffer.from(after.rgba).equals(Buffer.from(before.rgba))).toBe(true);
});

test('a drag gives no hover, and touch never does', async ({ page }) => {
  const { server, layout } = await fixture();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(server.url);
  await mapLoaded(page);
  const model = systemModel(layout);
  const [spot] = await onCanvas(page, model.planets.map((p) => screenAt(model, planetCentre(p, 0))));
  expect(spot, 'a planet the canvas gets the pointer at').toBeDefined();
  const { x, y } = spot!;
  // the same point hovers with a mouse and no button: so the two misses below are the drag's and touch's own
  await page.dispatchEvent('#view', 'pointermove', { pointerType: 'mouse', clientX: x, clientY: y, buttons: 0, isPrimary: true });
  await expect.poll(() => tip(page), { timeout: 10_000 }).not.toBeNull();
  await page.dispatchEvent('#view', 'pointerleave');
  await expect.poll(() => tip(page), { timeout: 10_000 }).toBeNull();
  await page.dispatchEvent('#view', 'pointermove', { pointerType: 'touch', clientX: x, clientY: y, buttons: 0, isPrimary: true });
  await page.waitForTimeout(300);
  expect(await tip(page)).toBeNull();
  await page.dispatchEvent('#view', 'pointermove', { pointerType: 'mouse', clientX: x, clientY: y, buttons: 1, isPrimary: true });
  await page.waitForTimeout(300);
  expect(await tip(page)).toBeNull();
  expect(await cursor(page)).not.toBe('pointer');
});
