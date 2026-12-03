// The first-run tour (onboarding O4–O7) in the built view (dist/web, global-setup.ts) at 1280×720, against a
// real `startServer` serving the showcase fixture's answers (every kind of thing: drones, a crew, debris) and
// the real tour state module on a temp state dir. Keyboard only: the tour opens on its own the first time,
// every card is fully inside the window and covers no HUD control and no open panel (the #250 lesson), the
// drone, crew and debris cards open their panels, Escape skips, Tab stays in the card, the keyboard goes
// back to the map, and the flag holds across a reload. The help control shows the legend and replays it.
// Under reduced motion a card's camera move is a cut.
import { cpSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { WEB_DIST } from '../../src/core/contract/api.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { markTourSeen, readTour, TOUR_FILE } from '../../src/state/tour.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';
import { palette } from '../../src/core/palette.js';
import { frameProblems } from './frame.js';
import { decodeScreenshot } from './png.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
/** The space colour as one RGBA pixel: a frame of only this is blank. */
const SPACE_RGBA = [...(palette.world.space.slice(1).match(/../g) ?? []).map((h) => parseInt(h, 16)), 255];
const DATA = join(import.meta.dirname, '../fixtures/showcase/data');
const index = JSON.parse(readFileSync(join(DATA, 'showcase.manifest.json'), 'utf8')) as {
  routes: Record<string, string>; droneDetail: Record<string, string>; crewDetail: Record<string, string>; unseen: Record<string, string>;
  diff: Record<string, string>; debrisDetail: Record<string, string>;
};
const baked = <T>(file: string): T => JSON.parse(readFileSync(join(DATA, file), 'utf8')) as T;
const item = async <T>(map: Record<string, string>, id: string, missing: T): Promise<T> => (map[id] ? baked<T>(map[id]!) : missing);
/** The HUD's controls: none may ever be under the card. */
const CONTROLS = ['#settings-open', '#tree-toggle', '#help-toggle', '#uncharted', '#counts', '#keys-toggle']; // reduce motion and the pixel size are in the accessibility settings; map chrome C adds the corner block, chips and keys
/** The panels: none may be under the card while it's open either. */
const PANELS = ['#panel', '#drone-panel', '#crew-panel', '#debris-panel', '#tree', '#connections'];

const servers: CommetServer[] = [];
test.afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
test.afterAll(() => removeTempDirs());

/** The showcase's answers on a real server, with the tour flag in a fresh state dir (not seen). */
async function serve(): Promise<{ server: CommetServer; state: string }> {
  const state = join(realTempDir('commet-tour-'), 'commet');
  mkdirSync(state, { mode: 0o700 });
  cpSync(join(DATA, index.routes['/api/layout']!), join(state, 'layout.json'));
  cpSync(join(DATA, index.routes['/api/snapshot']!), join(state, 'snapshot.json'));
  const r = index.routes;
  const server = await startServer({
    stateDir: state, webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: async () => baked(r['/api/fog']!), drones: async () => baked(r['/api/drones']!), crew: async () => baked(r['/api/crew']!),
    debris: async () => baked(r['/api/debris']!), beacons: async () => baked(r['/api/beacons']!), cochange: async () => baked(r['/api/cochange']!),
    droneDetail: (q) => item(index.droneDetail, q.key, { ok: false, error: 'no-such-session' } as const),
    crewDetail: (q) => item(index.crewDetail, q.person, { ok: false, error: 'no-such-person' } as const),
    debrisDetail: (q) => item(index.debrisDetail, q.id, { ok: false, error: 'no-such-item' } as const),
    unseen: (q) => item(index.unseen, q.home ?? 'star', { ok: true, at: q.at, home: q.home, files: [] }),
    diff: (q) => item(index.diff, q.fileId, { ok: false, error: 'no-such-file' } as const),
    tour: () => readTour(state), tourSeen: () => markTourSeen(state),
  });
  servers.push(server);
  return { server, state };
}

interface Rect { x: number; y: number; w: number; h: number }
const boxOf = (page: Page, sel: string) => page.evaluate((s) => {
  const e = document.querySelector<HTMLElement>(s);
  if (!e || e.hidden || e.closest('[hidden]')) return null;
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
}, sel);
const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** What's wrong with where the card is now: off the window, or over a control or an open panel. Empty when nothing. */
async function cardProblems(page: Page): Promise<string[]> {
  const card = await boxOf(page, '#tour');
  if (!card) return ['the card is not shown'];
  const out: string[] = [];
  const win = page.viewportSize()!;
  if (card.x < 0 || card.y < 0 || card.x + card.w > win.width || card.y + card.h > win.height) out.push(`outside the window: ${JSON.stringify(card)}`);
  for (const sel of [...CONTROLS, ...PANELS]) {
    const b = await boxOf(page, sel);
    if (b && overlap(card, b) > 0) out.push(`covers ${sel}`);
  }
  return out;
}
/** A step's card can take a few drawn frames to land on a loaded machine (SwiftShader draws the focused planet first). */
const STEP = { timeout: 30_000 };
const title = (page: Page) => page.$eval('#tour-title', (e) => e.textContent ?? '');
const focusIn = (page: Page) => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null;
  return a?.closest('#tour') ? `tour:${a.dataset['key'] ?? a.tagName}` : a?.id || a?.tagName || 'none';
});

test.describe('the first-run tour', () => {
  test('opens on its own the first time, and walks every card by keyboard without covering a control or an open panel', async ({ page }) => {
    const { server, state } = await serve();
    await page.goto(server.url);
    await expect(page.locator('#tour')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('#tour')).toHaveAttribute('role', 'dialog');
    expect(await focusIn(page)).toBe('tour:next');
    const seen: string[] = [];
    for (;;) {
      const t = await title(page);
      seen.push(t);
      await expect.poll(() => cardProblems(page), { message: `card "${t}"`, ...STEP }).toEqual([]);
      // the card's own panel is open for the drone, crew and debris stops
      if (t === 'drones') await expect(page.locator('#drone-panel')).toBeVisible();
      if (t === 'the crew') await expect(page.locator('#crew-panel')).toBeVisible();
      if (t === 'space debris') await expect(page.locator('#debris-panel')).toBeVisible();
      if (t === 'clearing the fog') await expect(page.locator('#panel')).toHaveClass(/tour-target/);
      // the last card points at the review panel's real start-here list (#210) for the planet in focus
      if (t === 'start here') {
        await expect(page.locator('#panel [data-tour="start-here"]')).toHaveClass(/tour-target/);
        await expect(page.locator('#tour-text')).toContainText('the start-here list in the review panel shows');
      }
      // Tab never leaves the card
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press('Tab');
        expect(await focusIn(page), `Tab on "${t}"`).toMatch(/^tour:/);
      }
      await page.focus('#tour [data-key="next"]');
      const last = (await page.$eval('#tour [data-key="next"]', (b) => (b as HTMLElement).dataset['text'])) === 'finish';
      await page.keyboard.press('Enter');
      if (last) break;
      await expect.poll(() => title(page), STEP).not.toBe(t);
    }
    expect(seen).toEqual(['welcome aboard, captain', 'unknown fog', 'drones', 'the crew', 'space debris', 'clearing the fog', 'start here']);
    await expect(page.locator('#tour')).toBeHidden();
    expect(await focusIn(page)).toBe('view'); // back to the map, where it was before the tour
    await expect(page.locator('#status')).toHaveText('tour finished');
    await expect.poll(() => readTour(state), STEP).toEqual({ schemaVersion: 'tour.1', seen: true });
    // a new launch (a reload here) doesn't show it again
    await page.reload();
    await expect(page.locator('#summary')).toContainText('planets', { timeout: 60_000 });
    await page.waitForTimeout(1500);
    await expect(page.locator('#tour')).toBeHidden();
  });

  test('Escape skips it from any card, hands the keyboard back to the map and records it; the help control shows the legend and replays it', async ({ page }) => {
    const { server, state } = await serve();
    await page.goto(server.url);
    await expect(page.locator('#tour')).toBeVisible({ timeout: 60_000 });
    // a click on the map while a card is open doesn't take the keyboard out of it: the map's keys stay off (Qodo ee4e995e)
    const view = (await page.locator('#view').boundingBox())!;
    await page.mouse.click(view.x + view.width / 2, view.y + view.height / 3);
    await expect.poll(() => focusIn(page), STEP).toMatch(/^tour:/);
    await page.keyboard.press(']');
    await expect(page.locator('#status')).not.toContainText('focused');
    // nor the accessibility settings' O, a key of the map's: no dialog opens over the card, which keeps the keyboard,
    // so its Escape below still skips the tour (PR #305)
    await page.keyboard.press('o');
    await expect(page.getByRole('dialog', { name: 'Accessibility settings' })).toBeHidden();
    expect(await focusIn(page)).toMatch(/^tour:/);
    expect(await title(page)).toBe('welcome aboard, captain');
    await page.keyboard.press('Enter'); // on to the fog card
    await expect.poll(() => title(page), STEP).toBe('unknown fog');
    await page.keyboard.press('Escape');
    await expect(page.locator('#tour')).toBeHidden();
    expect(await focusIn(page)).toBe('view');
    await expect(page.locator('#status')).toHaveText('tour skipped: the help button replays it');
    await page.keyboard.press(']'); // the map has its keys back
    await expect(page.locator('#status')).toContainText('focused', STEP);
    await expect.poll(() => readFileSync(join(state, TOUR_FILE), 'utf8'), STEP).toContain('"seen": true');
    // the help control, by keyboard: the legend, with the replay
    await page.focus('#help-toggle');
    await page.keyboard.press('Enter');
    const help = page.locator('#help-panel');
    await expect(help).toBeVisible();
    await expect(help).toContainText('unknown fog');
    await expect(help).toContainText('debris');
    await expect(page.locator('#help-toggle')).toHaveAttribute('aria-expanded', 'true');
    expect(await focusIn(page)).not.toBe('view');
    await page.keyboard.press('Escape');
    await expect(help).toBeHidden();
    await page.click('#help-toggle');
    await page.click('#help-panel [data-key="replay"]');
    await expect(help).toBeHidden();
    await expect(page.locator('#tour')).toBeVisible();
    await expect.poll(() => title(page), STEP).toBe('welcome aboard, captain');
    await expect.poll(() => cardProblems(page), STEP).toEqual([]);
  });

  test('under reduced motion a card cuts to its stop: the frame is still right after the move', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { server } = await serve();
    await page.goto(server.url);
    await expect(page.locator('#tour')).toBeVisible({ timeout: 60_000 });
    await page.keyboard.press('Enter'); // the fog card focuses a planet
    await expect.poll(() => title(page), STEP).toBe('unknown fog');
    await expect(page.locator('#status')).toContainText('focused', STEP);
    await page.waitForTimeout(300);
    const a = await page.locator('#view').screenshot();
    await page.waitForTimeout(400);
    const b = await page.locator('#view').screenshot();
    expect(a.equals(b), 'no glide, no motion: the frame holds').toBe(true);
    // ...and it is a drawn frame, not two blank ones (Qodo 5fafef22, #314; CLAUDE.md: render tests fail on empty output)
    const frame = decodeScreenshot(a);
    expect(frameProblems(frame), 'the focused planet is drawn').toEqual([]);
    const blank = { ...frame, rgba: new Uint8Array(frame.rgba.length).map((_, i) => SPACE_RGBA[i % 4]!) };
    expect(frameProblems(blank), 'the check fails on a blank frame of the same size (Rule 12)').not.toEqual([]);
  });
});
