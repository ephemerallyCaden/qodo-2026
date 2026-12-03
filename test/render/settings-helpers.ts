// Helpers for the accessibility settings specs (settings*.spec.ts): the built demo (dist/demo, which global-setup.ts
// builds) opened as demo.spec.ts opens it, every request answered from dist/demo and any other origin refused and
// recorded, and the dialog's own ways in.
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { DEFAULT_BASE, DEMO_DIST, ROOT } from '../../web/demo/site.js';

const ORIGIN = 'http://demo.commet.test';
const SITE = join(ROOT, DEMO_DIST);
const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
export const VIEWPORTS: readonly (readonly [number, number])[] = [[1280, 720], [1024, 768]];

export interface Visit { page: Page; offsite: string[]; errors: string[] }

/** Opens the site at its base path, answering from dist/demo; an off-origin request is refused and recorded. */
export async function visit(page: Page, query = ''): Promise<Visit> {
  const v: Visit = { page, offsite: [], errors: [] };
  page.on('pageerror', (e) => v.errors.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') v.errors.push(`console.error: ${m.text()}`); });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== ORIGIN) { v.offsite.push(url.origin); return route.abort('blockedbyclient'); }
    if (!url.pathname.startsWith(DEFAULT_BASE)) return route.fulfill({ status: 404, body: 'not found' });
    const file = resolve(SITE, decodeURIComponent(url.pathname.slice(DEFAULT_BASE.length)) || 'index.html');
    if (!file.startsWith(SITE + sep) || !existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ contentType: MIME[extname(file)] ?? 'application/octet-stream', body: readFileSync(file) });
  });
  await page.goto(`${ORIGIN}${DEFAULT_BASE}${query}`);
  return v;
}

/**
 * Presses Play, waits for the system, and skips the first-run tour that opens after it (onboarding O8, #280: it took
 * the legend's place there), so the map has the keyboard.
 */
export async function play(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('#summary')).toContainText('planets:', { timeout: 60_000 });
  await expect(page.locator('#tour')).toBeVisible({ timeout: 60_000 }); // once the drones, crew and debris are in
  await page.keyboard.press('Escape');
  await expect(page.locator('#tour')).toBeHidden(); // skipped, as #295's demo-mission visit() sees it
  await expect(page.locator('#view')).toBeFocused();
}

export const dialog = (page: Page) => page.getByRole('dialog', { name: 'Accessibility settings' });
export const focusedIn = (page: Page, sel: string) => page.evaluate((s) => document.querySelector(s)?.contains(document.activeElement) ?? false, sel);
export const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
export const style = (page: Page, sel: string, prop: string) => page.locator(sel).first().evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), prop);
/** Two looks at the map, `ms` apart: whether the view canvas changed (the map moving). */
export async function moves(page: Page, ms = 700): Promise<boolean> {
  const a = await page.locator('#view').screenshot({ animations: 'disabled' });
  await page.waitForTimeout(ms);
  const b = await page.locator('#view').screenshot({ animations: 'disabled' });
  return !a.equals(b);
}
/** Opens the dialog from the gear (after Play) or the title card's link (before). */
export async function openSettings(page: Page): Promise<void> {
  const gear = page.getByRole('button', { name: 'Accessibility settings', exact: true });
  await (await gear.isVisible() ? gear : page.getByRole('button', { name: 'accessibility settings', exact: true })).click();
  await expect(dialog(page)).toBeVisible();
}
export const box = (page: Page, sel: string) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom, right: r.right }; });
