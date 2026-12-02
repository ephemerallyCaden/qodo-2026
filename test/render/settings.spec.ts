// The accessibility settings (docs/features/accessibility-settings.md S1–S12), on the built demo (dist/demo, which
// global-setup.ts builds) opened as demo.spec.ts opens it: every request answered from dist/demo, any other origin
// refused and failing the test. The demo has the product's HUD, panels and live mode, plus the title card, so one
// site covers the gear, the O key and the title card's link. It drives the dialog by keyboard and pointer and
// measures the page's own layout and computed styles.
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_BASE, DEMO_DIST, ROOT } from '../../web/demo/site.js';
import { UI_COLOURS } from '../../web/src/ui/colours.js';
import { PREFS_KEY } from '../../web/src/ui/prefs.js';

const ORIGIN = 'http://demo.commet.test';
const SITE = join(ROOT, DEMO_DIST);
const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const VIEWPORTS: readonly (readonly [number, number])[] = [[1280, 720], [1024, 768]];

interface Visit { page: Page; offsite: string[]; errors: string[] }

/** Opens the site at its base path, answering from dist/demo; an off-origin request is refused and recorded. */
async function visit(page: Page, query = ''): Promise<Visit> {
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

/** Presses Play, waits for the system, and closes the legend that opens after it, so the map has the keyboard. */
async function play(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('#summary')).toContainText('planets:', { timeout: 60_000 });
  await expect(page.locator('#demo-legend')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#view')).toBeFocused();
}

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Accessibility settings' });
const focusedIn = (page: Page, sel: string) => page.evaluate((s) => document.querySelector(s)?.contains(document.activeElement) ?? false, sel);
const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
const style = (page: Page, sel: string, prop: string) => page.locator(sel).first().evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), prop);
/** Two looks at the map, `ms` apart: whether the view canvas changed (the map moving). */
async function moves(page: Page, ms = 700): Promise<boolean> {
  const a = await page.locator('#view').screenshot({ animations: 'disabled' });
  await page.waitForTimeout(ms);
  const b = await page.locator('#view').screenshot({ animations: 'disabled' });
  return !a.equals(b);
}
/** Opens the dialog from the gear (after Play) or the title card's link (before). */
async function openSettings(page: Page): Promise<void> {
  const gear = page.getByRole('button', { name: 'Accessibility settings', exact: true });
  await (await gear.isVisible() ? gear : page.getByRole('button', { name: 'accessibility settings', exact: true })).click();
  await expect(dialog(page)).toBeVisible();
}
const box = (page: Page, sel: string) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom, right: r.right }; });

test.describe('accessibility settings', () => {
  test('the title card link opens the dialog before Play without starting the demo; Esc shuts it and focus goes back to the link', async ({ page }) => {
    const v = await visit(page);
    await expect(page.getByRole('button', { name: 'Play' })).toBeFocused();
    const link = page.getByRole('button', { name: 'accessibility settings', exact: true });
    await expect(link).toBeVisible();
    await link.click();
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page)).toHaveAttribute('aria-modal', 'true');
    expect(await focusedIn(page, '#settings'), 'focus moved into the dialog').toBe(true);
    await expect(page.locator('#demo-title'), 'the demo did not start').toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(link).toBeFocused();
    await expect(page.locator('#demo-title')).toBeVisible();
    await expect(page.locator('#demo-badge')).toBeHidden();
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('keyboard: the gear opens it, Tab and Shift+Tab stay inside, Close returns focus to the gear; O on the map opens it and Esc returns to the map', async ({ page }) => {
    const v = await visit(page);
    await play(page);
    const gear = page.getByRole('button', { name: 'Accessibility settings', exact: true });
    await gear.focus();
    await page.keyboard.press('Enter');
    await expect(dialog(page)).toBeVisible();
    const stops = await page.locator('#settings').evaluate((d) => d.querySelectorAll('button, input:not([type=radio]), fieldset').length);
    for (let i = 0; i < stops + 4; i++) {
      await page.keyboard.press('Tab');
      expect(await focusedIn(page, '#settings'), `Tab ${i + 1} stays in the dialog`).toBe(true);
    }
    for (let i = 0; i < stops + 4; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await focusedIn(page, '#settings'), `Shift+Tab ${i + 1} stays in the dialog`).toBe(true);
    }
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(gear).toBeFocused();

    await page.locator('#view').focus();
    await page.keyboard.press('o');
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(page.locator('#view')).toBeFocused();
    expect(v.errors).toEqual([]);
  });

  test('the shortcut list names every key the map answers, from the view\'s own table, and the O key', async ({ page }) => {
    await visit(page);
    await page.getByRole('button', { name: 'accessibility settings', exact: true }).click();
    const rows = await dialog(page).locator('table.keys tbody tr').evaluateAll((trs) => trs.map((tr) => tr.textContent ?? ''));
    for (const want of ['W or ↑fly forward', '] or Nfocus the next planet', 'Escback to free flight', 'Home or Hback to the start view', 'Oopen these accessibility settings']) {
      expect(rows, `a row "${want}"`).toContain(want);
    }
  });

  for (const [W, H] of VIEWPORTS) {
    test(`it docks to the right under the HUD and fits the window in every text size at ${W}x${H}`, async ({ page }) => {
      await page.setViewportSize({ width: W, height: H });
      await visit(page);
      await play(page);
      for (const size of ['100%', '150%', '200%']) {
        await page.getByRole('button', { name: 'Accessibility settings', exact: true }).click();
        await dialog(page).getByRole('radio', { name: size }).check();
        // the HUD's bitmap text grows too, and the dialog follows its bottom edge (--hud-bottom) once it's measured
        await expect.poll(async () => (await box(page, '#settings')).y - (await box(page, '#hud')).bottom, { message: `${size}: below the HUD` }).toBeGreaterThanOrEqual(0);
        const d = await box(page, '#settings');
        expect(d.right, `${size}: inside the window`).toBeLessThanOrEqual(W);
        expect(d.bottom, `${size}: inside the window`).toBeLessThanOrEqual(H);
        expect(d.x, `${size}: inside the window`).toBeGreaterThanOrEqual(0);
        const overflowX = await page.locator('#settings').evaluate((e) => e.scrollWidth - e.clientWidth);
        expect(overflowX, `${size}: nothing sticks out sideways`).toBeLessThanOrEqual(0);
        await page.keyboard.press('Escape');
      }
    });
  }

  test('the font option: each choice drawn in its own face, and choosing one restyles the title card at once (S3 S4)', async ({ page }) => {
    const v = await visit(page);
    await openSettings(page);
    const radios = dialog(page).getByRole('radiogroup', { name: 'Font' }).getByRole('radio');
    await expect(radios).toHaveCount(3);
    await expect(dialog(page).getByRole('radio', { name: 'pixel', exact: true })).toBeChecked();
    expect(await dialog(page).locator('.face.pixel canvas').count(), 'pixel: its name in the bitmap font').toBe(1);
    expect(await style(page, '#settings .face.dyslexic', 'font-family')).toMatch(/^"?OpenDyslexic"?,/);
    expect(await style(page, '#settings .face.plain', 'font-family')).toMatch(/^system-ui,/);
    await dialog(page).getByRole('radio', { name: 'OpenDyslexic' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-font', 'dyslexic');
    expect(await style(page, '#demo-title .lede', 'font-family'), 'the card beside it, at once').toMatch(/^"?OpenDyslexic"?,/);
    expect(await dialog(page).locator('.face.pixel canvas').count(), 'the pixel option stays pixel').toBe(1);
    expect(await style(page, '#settings legend', 'font-family'), 'the dialog itself').toMatch(/^"?OpenDyslexic"?,/);
    await dialog(page).getByRole('radio', { name: 'pixel', exact: true }).check();
    await expect(page.locator('html')).not.toHaveAttribute('data-font', /./);
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('text size, spacing and high contrast each show at once on the HUD, the panels and the title card (S3 S5 S6 S7)', async ({ page }) => {
    const v = await visit(page);
    await openSettings(page);
    // before Play: the title card beside the dialog
    expect(await style(page, '#demo-title .lede', 'font-size')).toBe('12px');
    const pitch = () => page.locator('#demo-pitch canvas.bitmap').evaluate((c) => (c as HTMLCanvasElement).height);
    const pitch100 = await pitch();
    await dialog(page).getByRole('radio', { name: '200%' }).check();
    expect(await style(page, '#demo-title .lede', 'font-size')).toBe('24px');
    expect(await pitch(), 'the bitmap pitch, in whole pixels').toBe(2 * pitch100);
    await dialog(page).getByRole('radio', { name: '100%' }).check();
    expect(await style(page, '#demo-title .lede', 'letter-spacing')).toBe('normal');
    await dialog(page).getByRole('radio', { name: 'wide' }).check();
    expect(parseFloat(await style(page, '#demo-title .lede', 'letter-spacing'))).toBeCloseTo(1.44, 1); // 0.12em of 12px
    expect(parseFloat(await style(page, '#demo-title .lede', 'line-height'))).toBeCloseTo(21.6, 0); // 1.8 × 12px
    await dialog(page).getByRole('radio', { name: 'normal' }).check();
    await page.keyboard.press('Escape');
    await play(page);

    const hudText = () => page.locator('#pixel-control canvas.bitmap').evaluate((c) => (c as HTMLCanvasElement).height);
    const hud100 = await hudText(), counts100 = await style(page, '#drones-hud', 'font-size');
    expect(counts100).toBe('12px');
    await openSettings(page);
    await dialog(page).getByRole('radio', { name: '150%' }).check();
    expect(await style(page, '#drones-hud', 'font-size')).toBe('18px');
    await expect.poll(hudText, { message: 'the HUD\'s bitmap text, a whole pixel bigger' }).toBe((hud100 / 2) * 3);
    expect(await style(page, '#settings', 'font-size'), 'the dialog too').toBe('18px');
    await dialog(page).getByRole('radio', { name: '100%' }).check();
    await expect.poll(hudText).toBe(hud100);

    // high contrast: the dim text in the cream, 2 px borders in the ink, a bold focus ring; the map's colours untouched
    expect(await style(page, '#settings .hint', 'color')).toBe(rgb(UI_COLOURS.dim));
    expect(await style(page, '#settings', 'border-top-width')).toBe('1px');
    await dialog(page).getByRole('checkbox', { name: 'High-contrast panels and controls' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    expect(await style(page, '#settings .hint', 'color')).toBe(rgb(UI_COLOURS.dimHigh));
    expect(await style(page, '#settings', 'border-top-width')).toBe('2px');
    expect(await style(page, '#settings', 'border-top-color')).toBe(rgb(UI_COLOURS.ink));
    expect(await style(page, '#panel', 'border-top-width'), 'the review panel').toBe('2px');
    expect(await style(page, '#tree-toggle', 'border-top-width'), 'the HUD\'s buttons').toBe('2px');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineWidth), 'a bold focus outline').toBe('3px');
    await dialog(page).getByRole('checkbox', { name: 'High-contrast panels and controls' }).uncheck();
    await expect(page.locator('html')).not.toHaveAttribute('data-contrast', /./);
    expect(v.errors).toEqual([]);
  });

  test('high contrast leaves the map\'s own pixels as they were (S7)', async ({ page }) => {
    await visit(page);
    await play(page);
    await openSettings(page);
    await dialog(page).getByRole('checkbox', { name: 'Pause all animation' }).check(); // a still map to compare
    await page.waitForTimeout(300);
    const region = { x: 16, y: 300, width: 400, height: 300 }; // the map's left, under no panel or HUD
    const before = await page.screenshot({ clip: region });
    await dialog(page).getByRole('checkbox', { name: 'High-contrast panels and controls' }).check();
    await page.waitForTimeout(300);
    expect((await page.screenshot({ clip: region })).equals(before), 'the map is unchanged').toBe(true);
  });

  test('motion: pause and reduce motion hold the map still, no flashes keeps it moving, and each undoes (S8)', async ({ page }) => {
    const v = await visit(page);
    await play(page);
    expect(await moves(page), 'the map moves by default').toBe(true);
    await openSettings(page);
    const reduce = dialog(page).getByRole('checkbox', { name: 'Reduce motion' });
    await expect(reduce, 'it follows the system: off here').not.toBeChecked();
    await dialog(page).getByRole('checkbox', { name: 'Pause all animation' }).check();
    expect(await moves(page), 'paused').toBe(false);
    await dialog(page).getByRole('checkbox', { name: 'Pause all animation' }).uncheck();
    expect(await moves(page), 'running again').toBe(true);
    await reduce.check();
    expect(await moves(page), 'reduced motion').toBe(false);
    await reduce.uncheck();
    expect(await moves(page), 'reduced motion off, chosen over the system').toBe(true);
    await dialog(page).getByRole('checkbox', { name: 'No flashes' }).check();
    expect(await moves(page), 'no flashes: everything else keeps moving').toBe(true);
    expect(v.errors).toEqual([]);
  });

  test('reduce motion follows the system until it is chosen, then the choice wins (S8)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit(page);
    await play(page);
    expect(await moves(page), 'the system asks for reduced motion').toBe(false);
    await openSettings(page);
    const reduce = dialog(page).getByRole('checkbox', { name: 'Reduce motion' });
    await expect(reduce).toBeChecked();
    await reduce.uncheck();
    expect(await moves(page), 'chosen off: it wins over the system').toBe(true);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await moves(page), 'still the choice after the system changes').toBe(true);
    await dialog(page).getByRole('button', { name: 'Reset to defaults' }).click();
    await expect(reduce, 'reset: the system\'s setting again').toBeChecked();
    expect(await moves(page)).toBe(false);
  });

  test('every setting is kept in the one record and is in place after a reload, before Play; reset brings back the defaults (S11)', async ({ page }) => {
    const v = await visit(page);
    await openSettings(page);
    await dialog(page).getByRole('radio', { name: 'plain' }).check();
    await dialog(page).getByRole('radio', { name: '150%' }).check();
    await dialog(page).getByRole('radio', { name: 'wide' }).check();
    await dialog(page).getByRole('checkbox', { name: 'High-contrast panels and controls' }).check();
    await dialog(page).getByRole('checkbox', { name: 'Reduce motion' }).check();
    await dialog(page).getByRole('checkbox', { name: 'Pause all animation' }).check();
    await dialog(page).getByRole('checkbox', { name: 'No flashes' }).check();
    const kept = { v: 1, font: 'plain', textSize: '150', spacing: 'wide', contrast: 'high', reduceMotion: true, pauseAnimation: true, noFlashes: true };
    expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), PREFS_KEY))!)).toEqual(kept);
    expect(await page.evaluate(() => Object.keys(localStorage)), 'one namespaced record').toEqual([PREFS_KEY]);
    await page.reload();
    expect(await page.evaluate(() => ({ ...document.documentElement.dataset }))).toEqual({ font: 'plain', textSize: '150', spacing: 'wide', contrast: 'high' });
    expect(await style(page, '#demo-title .lede', 'font-size'), 'the card in its size before Play').toBe('18px');
    await openSettings(page);
    for (const name of ['plain', '150%', 'wide']) await expect(dialog(page).getByRole('radio', { name, exact: true })).toBeChecked();
    for (const name of ['High-contrast panels and controls', 'Reduce motion', 'Pause all animation', 'No flashes']) await expect(dialog(page).getByRole('checkbox', { name })).toBeChecked();
    await dialog(page).getByRole('button', { name: 'Reset to defaults' }).click();
    expect(await page.evaluate(() => ({ ...document.documentElement.dataset })), 'the page as it was').toEqual({});
    await expect(dialog(page).getByRole('radio', { name: 'pixel', exact: true })).toBeChecked();
    await expect(dialog(page).getByRole('radio', { name: '100%' })).toBeChecked();
    expect(v.errors).toEqual([]);
  });

  test('a record that is not one, or storage that is blocked, gives the defaults without an error; a change still applies to the page and says it is not kept (S11)', async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, '{"v":1,"textSize":"999","contrast":"high","spacing":7}'), PREFS_KEY);
    let v = await visit(page);
    expect(await page.evaluate(() => ({ ...document.documentElement.dataset })), 'the bad keys fall back; the good one applies').toEqual({ contrast: 'high' });
    expect(v.errors).toEqual([]);

    const blocked = await page.context().newPage();
    await blocked.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } }));
    v = await visit(blocked);
    expect(await blocked.evaluate(() => ({ ...document.documentElement.dataset }))).toEqual({});
    await openSettings(blocked);
    await dialog(blocked).getByRole('radio', { name: '200%' }).check();
    await expect(blocked.locator('html')).toHaveAttribute('data-text-size', '200');
    await expect(dialog(blocked).getByRole('status')).toContainText('for this page only');
    expect(v.errors).toEqual([]);
    await blocked.close();
  });
});
