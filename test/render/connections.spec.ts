// The connections panel in live mode (#212, U14; AC 1, 4, 5, 7): the built view (dist/web) served by the real
// server over the import fixture repo (test/fixtures/build/imports.ts), scanned with the CLI, at 1280x720. From
// the directory view, C on a file opens its connections (the tree steps aside): in / file / out, read from the
// scan's import edges, with the external count; the panel fits the window under the HUD and clear of the review
// panel. Enter follows a row (the panel moves to that file and the map focuses its planet), Backspace goes
// back, Escape closes it and brings the tree back. The map behind it is drawn, never blank. Reduced motion,
// so the view's clock holds still.
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { WEB_DIST } from '../../src/core/contract/api.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { applyChart, readFog } from '../../src/state/chart.js';
import { readCoChange } from '../../src/state/cochange.js';
import { readDiff, readUnseen } from '../../src/state/diff.js';
import { readImportView } from '../../src/state/imports.js';
import { cli } from '../fixtures/cli.js';
import { buildImportsRepo } from '../fixtures/build/imports.js';
import { removeTempDirs } from '../fixtures/tmp.js';
import { coverage } from './frame.js';
import { openReview } from './harness.js';
import { decodeScreenshot } from './png.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const W = 1280, H = 720;
const servers: CommetServer[] = [];
test.afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
test.afterAll(() => removeTempDirs());

async function serve(): Promise<CommetServer> {
  const { dir } = await buildImportsRepo();
  expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
  const server = await startServer({
    stateDir: join(dir, '.git', 'commet'), webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => readFog(dir), chart: (a) => applyChart(dir, a), cochange: () => readCoChange(dir), imports: () => readImportView(dir),
    unseen: (q) => readUnseen(dir, q), diff: (q, signal) => readDiff(dir, q, signal),
  });
  servers.push(server);
  return server;
}

type Box = { x: number; y: number; w: number; h: number };
const box = (page: Page, sel: string) => page.$eval(sel, (e) => {
  if ((e as HTMLElement).hidden) return null;
  const r = e.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
});
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const colText = (page: Page, cls: string) => page.$eval(`#connections .col.${cls}`, (e) => e.textContent ?? '');
const status = (page: Page) => page.$eval('#status', (e) => e.textContent ?? '');

test('from the directory view, a file\'s connections: in / file / out, a walk along a row and back, then the tree again', async ({ page }) => {
  const server = await serve();
  await page.setViewportSize({ width: W, height: H });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(server.url);
  await expect.poll(() => page.$eval('#summary', (e) => e.textContent ?? ''), { timeout: 15_000 }).not.toBe(''); // the map is drawn

  // the directory view: web/ → src/ → view.ts, then C
  await page.click('#tree-toggle');
  const dir = (name: string, level: number) => page.locator(`#tree .row.dir[aria-level="${level}"]`, { has: page.locator('.name', { hasText: new RegExp(`^${name}/$`) }) });
  await dir('web', 1).click();
  await dir('src', 2).click();
  const viewRow = page.locator('#tree .row.file', { has: page.locator('.name', { hasText: /^view\.ts$/ }) });
  await viewRow.click();
  await viewRow.focus();
  await page.keyboard.press('c');
  await expect.poll(() => box(page, '#connections'), { timeout: 10_000 }).not.toBeNull();
  expect(await box(page, '#tree')).toBeNull(); // it stands in for the tree

  // in: main.ts and the odd-named file; the file; out: model/index.ts (import type); no external
  await expect.poll(() => colText(page, 'in'), { timeout: 10_000 }).toContain('main.ts');
  expect(await colText(page, 'in')).toContain('name.ts');
  expect(await colText(page, 'in')).not.toContain('big.ts'); // over the read limit: its own imports are unknown, not drawn
  expect(await colText(page, 'file')).toContain('web/src/view.ts');
  expect(await colText(page, 'out')).toContain('index.ts');
  expect(await page.$eval('#connections .col.in', (e) => e.getAttribute('aria-label'))).toMatch(/^imported by 2 files: /);
  expect(await page.$eval('#connections .col.out', (e) => e.getAttribute('aria-label'))).toBe('imports 1 file: web/src/model/index.ts');
  expect(await page.$eval('#connections .col.together', (e) => e.getAttribute('aria-label'))).toBe('changes together with no other file');

  // it fits the window under the HUD, and clear of the review panel's column
  const c = (await box(page, '#connections'))!;
  const hudBottom = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-bottom')) || 0);
  expect(c.x).toBeGreaterThanOrEqual(0);
  expect(c.x + c.w).toBeLessThanOrEqual(W);
  expect(c.y).toBeGreaterThanOrEqual(hudBottom);
  expect(c.y + c.h).toBeLessThanOrEqual(H);
  const review = await box(page, '#panel');
  if (review) expect(overlaps(c, review)).toBe(false);

  // the keyboard starts on the first in row: Enter follows it to main.ts, whose planet the map focuses
  const first = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
  expect(first).toMatch(/^web\/src\/main\.ts, on web: imports this file/);
  await page.keyboard.press('Enter');
  await expect.poll(() => colText(page, 'file')).toContain('web/src/main.ts');
  expect(await page.$eval('#connections .trail', (e) => e.textContent)).toBe('view.ts›main.ts');
  expect(await colText(page, 'out')).toContain('lazy.tsx');
  expect(await colText(page, 'out')).toContain('external: 1'); // three
  await expect.poll(() => status(page)).toContain('connections of web/src/main.ts');
  // Backspace goes back to view.ts; Escape closes the panel and brings the tree back, its row still active
  await page.keyboard.press('Backspace');
  await expect.poll(() => colText(page, 'file')).toContain('web/src/view.ts');
  expect(await page.$$('#connections .trail')).toHaveLength(0);
  await page.keyboard.press('Escape');
  await expect.poll(() => box(page, '#connections')).toBeNull();
  expect(await box(page, '#tree')).not.toBeNull();

  // the map behind it rendered: never a blank canvas
  const shot = decodeScreenshot(await page.locator('#view').screenshot());
  expect(coverage(shot).nonSpace).toBeGreaterThan(shot.width * shot.height * 0.002);
  expect(errors).toEqual([]);
});

test('from the review panel\'s open diff: the file\'s connections, and a file of no listed language says so', async ({ page }) => {
  const server = await serve();
  await page.setViewportSize({ width: W, height: H });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(server.url);
  // free flight: the review panel lists the star's unseen files (root files): open go.mod's diff, then its connections.
  // Map chrome C: the panel starts closed, so it's opened from the corner HUD's count first, as a reader does.
  await openReview(page);
  const file = page.locator('#panel li button', { hasText: /^go\.mod, unseen since/ });
  await file.click({ timeout: 15_000 });
  // behind the review card's one "details" row (the panels redesign)
  await page.locator('#panel details.card-more > summary').click({ timeout: 10_000 });
  await page.locator('#panel button[data-key="connections"]').click({ timeout: 10_000 });
  await expect.poll(() => box(page, '#connections')).not.toBeNull();
  expect(await colText(page, 'file')).toContain('go.mod');
  await expect.poll(() => colText(page, 'out')).toContain('imports not read for this language');
  expect(await page.$eval('#connections .col.out', (e) => e.getAttribute('aria-label'))).toBe('its imports aren\'t read: no pattern set for its language');
  // both panels fit side by side at 1280x720
  const c = (await box(page, '#connections'))!, review = (await box(page, '#panel'))!;
  expect(overlaps(c, review)).toBe(false);
  await page.keyboard.press('Escape');
  await expect.poll(() => box(page, '#connections')).toBeNull();
  expect(errors).toEqual([]);
});
