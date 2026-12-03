// Reading fonts in the product view (docs/features/readable-fonts.md): the built view (dist/web) served by the real
// server over the showcase (test/fixtures/showcase, as panels-720.spec.ts serves it), under reduced motion with
// requestAnimationFrame stepped by hand. Per reading font (OpenDyslexic, plain) at 1280x720 and 1024x768 (the
// smallest desktop size #267's probe measured; at 720 px and less the review panel moves to the bottom), it measures:
// - R9: no text in the HUD, the review panel (its list and a diff), the directory view, a file's connections (#212),
//   the help panel (the legend, onboarding O6), or the drone, crew and debris panels is clipped or overflows (a box that clips its text shows all of it, nothing runs past its panel, no panel
//   scrolls sideways or leaves the window), and the HUD controls don't overlap and are where a pointer lands;
// - R2, R3: the DOM text and the bitmap-drawn UI text are real text in that font, the diff and the command monospace,
//   names unchanged and nothing named twice; the label canvas's colours are the label palette's (in a reading font,
//   anti-aliased between a palette colour and the backing's space; in pixel, exactly the palette's);
// - the map's labels (the readable-fonts follow-up to R4): in a reading font a planet's label is real text, not the
//   bitmap, laid out at its drawn width: no label clipped, none over another or under the open review panel.
// And R5: the choice (the prefs record's `font`, web/src/ui/prefs.ts) persists across a reload, is in place before any
// UI text is drawn, survives blocked storage or a bad record without an error, and test mode (`?test=1`) ignores it.
// The control that sets it is the accessibility settings dialog's (accessibility-settings.md S4), not this spec's.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { WEB_DIST } from '../../src/core/contract/api.js';
import type { CrewView } from '../../src/core/contract/crew.js';
import type { DailyView } from '../../src/core/contract/daily.js';
import { NOTICES_SCHEMA } from '../../src/core/contract/notices.js';
import type { DebrisDetailResult, DebrisView } from '../../src/core/contract/debris.js';
import type { DroneDetailResult, DroneView } from '../../src/core/contract/drones.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { TOUR_SCHEMA } from '../../src/core/contract/tour.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer, type ServerOptions } from '../../src/server/server.js';
import { focusPose, project, projectedRadius, startPose } from '../../web/src/camera/pose.js';
import { placeShip, portholes, shipCorners } from '../../web/src/crew/place.js';
import { seatCrew } from '../../web/src/crew/select.js';
import { orbitPoint, planDebris, shellPoints, withDebrisHomes } from '../../web/src/debris/place.js';
import { drawables } from '../../web/src/debris/select.js';
import { DRONE_PICK_RADIUS, placeDrone } from '../../web/src/drones/place.js';
import { planetCentre, systemModel } from '../../web/src/model/system.js';
import { buildShip } from '../../web/src/render/ship-spec.js';
import { UI_COLOURS } from '../../web/src/ui/colours.js';
import { PREFS_KEY, TEXT_SIZES, type TextSize } from '../../web/src/ui/prefs.js';
import { textWidth as bitmapWidth } from '../../web/src/labels/font.js';
import { fontScale } from '../../web/src/labels/overlay.js';
import { placeLabels } from '../../web/src/labels/place.js';
import { SHOWCASE_DATA_DIR, SHOWCASE_MANIFEST, type ShowcaseManifest } from '../fixtures/showcase/manifest.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';
import { openReview } from './harness.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const DATA = join(import.meta.dirname, '../fixtures/showcase', SHOWCASE_DATA_DIR);
const SIZES: readonly (readonly [number, number])[] = [[1280, 720], [1024, 768]];
const READING = [{ font: 'dyslexic', family: /^"?OpenDyslexic"?,/ }, { font: 'plain', family: /^system-ui,/ }] as const;
/**
 * The accessibility settings' text sizes (accessibility-settings.md S5, S12): each reading font is measured at each,
 * and the pixel font at the larger ones (at 100% it's the default view every other spec measures). A page is loaded
 * once per font and window, and the size chosen in the settings dialog between the measures, as a reader would:
 * a load per size would cost a shader compile each.
 */
const CASES: readonly { font: string; family: RegExp | null; sizes: readonly TextSize[] }[] = [
  ...READING.map((r) => ({ ...r, sizes: TEXT_SIZES })),
  { font: 'pixel', family: null, sizes: TEXT_SIZES.filter((size) => size !== '100') },
];

const servers: CommetServer[] = [];
test.afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
test.afterAll(() => removeTempDirs());

const manifest = JSON.parse(readFileSync(join(DATA, SHOWCASE_MANIFEST), 'utf8')) as ShowcaseManifest;
const file = <T>(name: string): T => JSON.parse(readFileSync(join(DATA, name), 'utf8')) as T;
const route = <T>(r: keyof ShowcaseManifest['routes']): T => file<T>(manifest.routes[r]);
const keyed = <T>(table: Record<string, string>, key: string, missing: string): Promise<T> =>
  Promise.resolve(table[key] === undefined ? ({ ok: false, error: missing } as T) : file<T>(table[key]!));
const layout = (): LayoutV1 => route<LayoutV1>('/api/layout');

type Parts = 'drones' | 'debris' | 'crew';
/**
 * The showcase from its committed route answers; a part left out answers 501, so it isn't drawn or framed. Nothing is
 * kept: the chart a diff makes as it opens (#201) answers the showcase's own fog, and the first-run tour reads as seen.
 */
async function showcase(parts: readonly Parts[]): Promise<CommetServer> {
  const state = realTempDir('commet-fonts-');
  writeFileSync(join(state, 'snapshot.json'), readFileSync(join(DATA, manifest.routes['/api/snapshot'])));
  writeFileSync(join(state, 'layout.json'), readFileSync(join(DATA, manifest.routes['/api/layout'])));
  const opts: ServerOptions = {
    stateDir: state, webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: async () => route('/api/fog'), beacons: async () => route('/api/beacons'), cochange: async () => route('/api/cochange'), imports: async () => route('/api/imports'),
    unseen: (q) => keyed(manifest.unseen, q.home ?? 'star', 'no-such-home'),
    diff: (q) => keyed(manifest.diff, q.fileId, 'no-such-file'),
    chart: async () => ({ ok: true, fog: route('/api/fog') }),
    tour: async () => ({ schemaVersion: TOUR_SCHEMA, seen: true }), // seen: the first-run tour doesn't start on its own here
    // #205: today's mission, none here (no chip), so the view's GET /api/daily answers 200, not 501, and the page logs no error
    daily: async (): Promise<DailyView> => ({ schemaVersion: 'daily.1', day: '2026-12-02', head: manifest.head, mission: null, done: false }),
    // #213: the debrief notice's switch, as `commet open` serves it, so the view's GET /api/notices answers 200 too, not 501
    notices: { read: async () => ({ schemaVersion: NOTICES_SCHEMA, debrief: true }), set: async (debrief) => ({ schemaVersion: NOTICES_SCHEMA, debrief }) },
    ...(parts.includes('drones') ? { drones: async () => route<DroneView>('/api/drones'), droneDetail: (q) => keyed<DroneDetailResult>(manifest.droneDetail, q.key, 'no-such-session') } : {}),
    ...(parts.includes('debris') ? { debris: async () => route<DebrisView>('/api/debris'), debrisDetail: (q) => keyed<DebrisDetailResult>(manifest.debrisDetail, q.id, 'no-such-item') } : {}),
    ...(parts.includes('crew') ? { crew: async () => route('/api/crew'), crewDetail: (q) => keyed(manifest.crewDetail, q.person, 'no-such-person') } : {}),
  };
  const server = await startServer(opts);
  servers.push(server);
  return server;
}

function clock(): void {
  const queue = new Map<number, FrameRequestCallback>();
  let id = 0;
  window.requestAnimationFrame = (cb) => { const h = ++id; queue.set(h, cb); return h; };
  window.cancelAnimationFrame = (h) => { queue.delete(h); };
  (window as unknown as { __step: (ts: number) => number }).__step = (ts) => { const cbs = [...queue.values()]; queue.clear(); for (const cb of cbs) cb(ts); return cbs.length; };
}
async function settle(page: Page): Promise<void> {
  for (let k = 0; k < 4; k++) {
    await page.evaluate(() => (window as unknown as { __step: (ts: number) => number }).__step(1000));
    await page.waitForTimeout(20);
  }
}
/** Every bitmap-drawn UI text canvas the page ever adds while a reading font is set (R5: none should appear first). */
function watchForPixelText(): void {
  const w = window as unknown as { __pixelText: string[] };
  w.__pixelText = [];
  new MutationObserver((records) => {
    if (document.documentElement.dataset['font'] === undefined) return;
    for (const r of records) for (const n of r.addedNodes) {
      const host = n instanceof HTMLCanvasElement && n.classList.contains('bitmap') ? n.parentElement : null;
      if (host) w.__pixelText.push(host.id || host.tagName);
    }
  }).observe(document, { childList: true, subtree: true });
}

/** The prefs record holding `font`, as the page stores it. */
const prefsWith = (font: string) => JSON.stringify({ v: 1, font });

/** Opens the view at W×H in `font` (stored before load), and waits for the system and the review panel's list. */
async function open(page: Page, url: string, W: number, H: number, font: string | null, ready: (p: Page) => Promise<void> = async () => {}): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });
  await page.setViewportSize({ width: W, height: H });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (font) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [PREFS_KEY, prefsWith(font)] as const); // each server is its own origin
  await page.addInitScript(clock);
  await page.addInitScript(watchForPixelText);
  await page.goto(url);
  await expect.poll(async () => { await settle(page); return page.$eval('#summary', (e) => e.textContent ?? ''); }, { timeout: 60_000 }).toContain('planets:');
  await openReview(page); // map chrome C: the review panel starts closed; the corner HUD's count opens it
  await expect.poll(async () => { await settle(page); return page.locator('#panel:not([hidden]) button[data-key^="file:"]').count(); }, { timeout: 15_000 }).toBeGreaterThan(0);
  await ready(page);
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  return errors;
}

interface Box { x: number; y: number; w: number; h: number; right: number; bottom: number }
const boxOf = (page: Page, sel: string): Promise<Box | null> => page.evaluate((s) => {
  const e = document.querySelector(s) as HTMLElement | null;
  if (!e || e.closest('[hidden]')) return null;
  const r = e.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
}, sel);

/**
 * What of `root`'s text is clipped or runs out (R9), as readable strings: a box that clips (overflow other than
 * visible, no ellipsis by design) whose content is bigger than it; text that runs past `root`'s sides; `root`
 * scrolling sideways or leaving the window. Vertical scrolling inside a panel's own scroller is how it fits, not a clip.
 */
const clipped = (page: Page, root: string) => page.evaluate((sel) => {
  const r = document.querySelector(sel) as HTMLElement;
  const out: string[] = [];
  const name = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${e.className && typeof e.className === 'string' ? `.${e.className.trim().split(/\s+/).join('.')}` : ''} "${(e.textContent ?? '').slice(0, 30)}"`;
  const rb = r.getBoundingClientRect();
  if (r.scrollWidth > r.clientWidth + 1) out.push(`${sel} scrolls sideways: ${r.scrollWidth} > ${r.clientWidth}`);
  if (rb.left < -0.5 || rb.top < -0.5 || rb.right > innerWidth + 0.5 || rb.bottom > innerHeight + 0.5) out.push(`${sel} leaves the window: ${[rb.left, rb.top, rb.right, rb.bottom].map(Math.round)}`);
  // screen-reader-only text (the .sr class, or the same visually hidden box by CSS, as #counts' count lines under their
  // chips, ui/chrome.css) is clipped to 1 px by design: not text a reader sees
  const srOnly = (e: Element) => {
    for (let a: Element | null = e; a && a !== r; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.position === 'absolute' && cs.clipPath === 'inset(50%)') return true; }
    return false;
  };
  for (const e of r.querySelectorAll<HTMLElement>('*')) {
    if (e.closest('.sr, [hidden]') || e.getClientRects().length === 0 || srOnly(e)) continue;
    const cs = getComputedStyle(e);
    const scroller = /auto|scroll/.test(cs.overflowY) && e.scrollHeight > e.clientHeight; // its own scroller (the detail, a diff)
    if (cs.textOverflow !== 'ellipsis' && !/auto|scroll/.test(cs.overflowX) && cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) out.push(`${name(e)} clips its text across: ${e.scrollWidth} > ${e.clientWidth}`);
    if (!scroller && !/auto|scroll/.test(cs.overflowY) && cs.overflowY !== 'visible' && e.scrollHeight > e.clientHeight + 1) out.push(`${name(e)} clips its text down: ${e.scrollHeight} > ${e.clientHeight}`);
    const hasText = [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '');
    if (!hasText) continue;
    const t = document.createRange();
    t.selectNodeContents(e);
    const tb = t.getBoundingClientRect();
    if (e.closest('pre.diff')) continue; // the diff scrolls sideways inside itself by design (white-space: pre)
    // a control's tooltip (ui/chrome-icons.ts .tip, shown on hover or focus) sits outside its control by design: its
    // text only has to stay in the window
    if (e.closest('.tip')) {
      if (tb.left < -0.5 || tb.right > innerWidth + 0.5 || tb.top < -0.5 || tb.bottom > innerHeight + 0.5) out.push(`${name(e)} (a tooltip) leaves the window: ${[tb.left, tb.top, tb.right, tb.bottom].map(Math.round)}`);
      continue;
    }
    if (tb.left < rb.left - 0.5 || tb.right > rb.right + 0.5) out.push(`${name(e)} runs past ${sel}: ${Math.round(tb.left)}-${Math.round(tb.right)} outside ${Math.round(rb.left)}-${Math.round(rb.right)}`);
  }
  return out;
}, root);

/** The font families of the reading text in `root`: every `.ui-text` and the DOM text elements given. */
const families = (page: Page, sels: readonly string[]) => page.evaluate((ss) => Object.fromEntries(ss.map((s) => [s, [...document.querySelectorAll(s)].map((e) => getComputedStyle(e).fontFamily)])), sels);

/** In a reading font: the page says so, no bitmap UI text came first (R5), and every bitmap host and DOM text is real text in it (R2, R3). */
async function readingText(page: Page, font: string, family: RegExp): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.dataset['font'])).toBe(font);
  expect(await page.evaluate(() => (window as unknown as { __pixelText: string[] }).__pixelText), 'bitmap UI text drawn before or in a reading font (R5)').toEqual([]);
  // R3: every bitmap host is real text now, in the font; R2: the panel's notes too; the diff and command never
  const got = await families(page, ['#hud .ui-text', '#panel .ui-text', '#panel .note', '#counts p']);
  for (const [sel, fs] of Object.entries(got)) {
    if (sel !== '#counts p') expect(fs.length, `${sel} present`).toBeGreaterThan(0);
    for (const f of fs) expect(f, sel).toMatch(family);
  }
  expect(await page.locator('#hud canvas.bitmap, #panel canvas').count(), 'no bitmap text left').toBe(0);
  if (font === 'dyslexic') expect(await page.evaluate(() => document.fonts.check('12px OpenDyslexic')), 'the self-hosted font loaded').toBe(true);
}

// map chrome C: the corner block (count and "review next file") at the top left, files, help and the gear at the top right
const HUD = ['#uncharted', '#settings-open', '#tree-toggle', '#help-toggle'] as const; // reduce motion and the pixel size are in the accessibility settings now

/**
 * Chooses a text size in the accessibility settings (S5), opened from the HUD's gear, and checks the dialog there (S1):
 * the whole window (the human's mockup B), its text in the font and nothing in it clipped, in every pane. Then shuts it
 * with Escape.
 */
/**
 * Opens a card's "details" row (#440's panels redesign: the drone's, crew's and debris's rows sit behind it), so the
 * clip check reads those rows as a reader who opens it sees them. A closed row's content isn't rendered at all
 * (content-visibility), so its boxes keep an old layout and say nothing about the text size now.
 */
const openDetails = (page: Page, root: string) => page.$$eval(`${root} details.card-more`, (ds) => { for (const d of ds) (d as HTMLDetailsElement).open = true; });

async function textSize(page: Page, size: TextSize, family: RegExp | null): Promise<void> {
  await page.getByRole('button', { name: 'Accessibility settings', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Accessibility settings' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('radio', { name: `${size}%`, exact: true }).check();
  await settle(page);
  expect(await page.evaluate(() => document.documentElement.dataset['textSize'] ?? '100')).toBe(size);
  if (family) for (const f of await page.$$eval('#settings :is(legend, .label, [role=tab], .line)', (es) => es.map((e) => getComputedStyle(e).fontFamily))) expect(f).toMatch(family);
  const d = (await boxOf(page, '#settings'))!;
  expect([d.x, d.y, d.w, d.h], `${size}%: the settings fill the window`).toEqual([0, 0, ...(await page.evaluate(() => [innerWidth, innerHeight]))]);
  for (const pane of ['Reading', 'Motion', 'Controls', 'Screen reader', 'Keys']) {
    await dialog.getByRole('tab', { name: pane, exact: true }).click();
    expect(await clipped(page, '#settings'), `${size}%: the accessibility settings, ${pane}`).toEqual([]);
  }
  await dialog.getByRole('tab', { name: 'Reading', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await settle(page);
}
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y));

/** One label as the label canvas shows it: its backing's box, and its ink's (any pixel not the backing's space), in device px. */
interface LabelBlob { x: number; y: number; w: number; h: number; filled: boolean; ink: { x0: number; y0: number; x1: number; y1: number } | null; blended: number }
/**
 * The label canvas read back (it's drawn outside the pixel pass, so this is what the reader sees): every opaque
 * region (a label's space backing and its ink) as one blob; `filled` is false when it isn't a solid box (two labels
 * over each other, or ink run past its backing). `offPalette` lists colours that are neither a label palette colour
 * nor one anti-aliased over the space backing; `blended` counts the blends; `underCover` counts drawn pixels under
 * the element `cover` (an open panel, DOM over the canvas).
 */
const labelInk = (page: Page, cover: string) => page.evaluate(([pal, space, sel]) => {
  const c = document.querySelector('#labels') as HTMLCanvasElement;
  const W = c.width, H = c.height;
  const d = c.getContext('2d')!.getImageData(0, 0, W, H).data;
  const rgb = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
  const sp = rgb(space), cols = pal.map(rgb);
  const exact = new Set(pal);
  const odd = new Set<string>();
  let drawn = 0, blended = 0, underCover = 0;
  const cv = document.querySelector(sel)?.getBoundingClientRect(), cb = c.getBoundingClientRect(), k = W / cb.width;
  const box = cv && cv.width > 0 ? { x0: (cv.left - cb.left) * k, y0: (cv.top - cb.top) * k, x1: (cv.right - cb.left) * k, y1: (cv.bottom - cb.top) * k } : null;
  // on the line from space to a palette colour (an anti-aliased edge over the backing), within rounding
  const onBlend = (p: number[]) => cols.some((q) => {
    const j = [0, 1, 2].reduce((a, b) => (Math.abs(q[b]! - sp[b]!) > Math.abs(q[a]! - sp[a]!) ? b : a), 0);
    if (q[j] === sp[j]) return false;
    const t = (p[j]! - sp[j]!) / (q[j]! - sp[j]!);
    return t >= -0.02 && t <= 1.02 && [0, 1, 2].every((ch) => Math.abs(sp[ch]! + t * (q[ch]! - sp[ch]!) - p[ch]!) <= 3);
  });
  const seen = new Uint8Array(W * H);
  const blobs: LabelBlob[] = [];
  for (let i = 0; i < W * H; i++) {
    if (seen[i] || d[4 * i + 3] === 0) continue;
    // one opaque region, flood-filled
    let x0 = W, y0 = H, x1 = -1, y1 = -1, n = 0, mixed = 0;
    let ink: LabelBlob['ink'] = null;
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const q = stack.pop()!, x = q % W, y = (q - x) / W;
      n++; drawn++;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      const p = [d[4 * q]!, d[4 * q + 1]!, d[4 * q + 2]!], a = d[4 * q + 3]!;
      const hex = `#${p.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      if (box && x >= box.x0 && x < box.x1 && y >= box.y0 && y < box.y1) underCover++;
      if (a !== 255) odd.add(`${hex}/${a}`);
      else if (!exact.has(hex)) { if (onBlend(p)) mixed++; else odd.add(hex); }
      if (hex !== space) ink = ink ? { x0: Math.min(ink.x0, x), y0: Math.min(ink.y0, y), x1: Math.max(ink.x1, x), y1: Math.max(ink.y1, y) } : { x0: x, y0: y, x1: x, y1: y };
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        const m = ny * W + nx;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && !seen[m] && d[4 * m + 3] !== 0) { seen[m] = 1; stack.push(m); }
      }
    }
    blended += mixed;
    blobs.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, filled: n === (x1 - x0 + 1) * (y1 - y0 + 1), ink, blended: mixed });
  }
  return { drawn, blended, underCover, offPalette: [...odd].slice(0, 5), blobs };
}, [Object.values(UI_COLOURS).map((h) => h.toLowerCase()), UI_COLOURS.space.toLowerCase(), cover] as const);

for (const { font, family, sizes } of CASES) {
  test.describe(family ? `reading font: ${font}` : 'pixel font', () => {
    for (const [W, H] of SIZES) {
      test(`the HUD, the review panel (list and diff), the directory view and the settings show all their text in it, nothing clipped, at ${W}x${H}, text ${sizes.join(', ')}% (R2 R3 R4 R9, S5 S12)`, async ({ page }) => {
        const server = await showcase(['drones', 'debris', 'crew']);
        const errors = await open(page, server.url, W, H, font);
        if (family) await readingText(page, font, family);
        // names: unchanged, and a heading names itself once (no second copy)
        await expect(page.locator('#pixel'), 'the pixel size: one control, in the accessibility settings').toHaveCount(1);
        await expect(page.getByRole('button', { name: /^Review next file/ })).toHaveCount(1);
        await expect(page.getByRole('button', { name: 'Accessibility settings', exact: true })).toHaveCount(1);
        await expect(page.getByRole('button', { name: 'Close the review panel', exact: true })).toHaveCount(1);
        await expect(page.getByRole('button', { name: 'directory view', exact: true })).toHaveCount(1);
        // the help control is an icon in every font, its short word shown on hover or focus and its full name kept (ui/chrome-icons.ts)
        expect(await page.locator('#help-toggle canvas.icon').count()).toBe(1);
        if (family) expect(await page.locator('#help-toggle .tip .ui-text').textContent()).toBe('help');
        await expect(page.getByRole('button', { name: 'Help: the legend and the first-run tour', exact: true })).toHaveCount(1);
        // the panels redesign: the star's card title shows its short name, "root files" (ui/panel.ts place()), and its
        // accessible name is the whole one, said once: the shown words are hidden from assistive tech
        const h2 = page.locator('#panel h2');
        await expect(h2.locator('.sr')).toHaveText('the star: root files and unmatched tests');
        if (family) {
          await expect(h2.locator('.ui-text')).toHaveText('root files');
          await expect(h2.locator('.ui-text')).toHaveAttribute('aria-hidden', 'true');
        } else expect(await h2.locator('canvas').count(), 'the title in the bitmap font').toBe(1);
        await expect(page.getByRole('heading', { name: 'the star: root files and unmatched tests', exact: true })).toHaveCount(1);
        for (const size of sizes) {
          await textSize(page, size, family);
          // R9: the HUD's controls apart, each where a pointer lands
          const boxes = await Promise.all(HUD.map((s) => boxOf(page, s)));
          console.log(`[fonts ${font} ${size}% ${W}x${H}] hud ${JSON.stringify(Object.fromEntries(HUD.map((s, i) => [s, boxes[i] && [boxes[i].x, boxes[i].y, boxes[i].w, boxes[i].h].map(Math.round)])))}`);
          for (let i = 0; i < HUD.length; i++) for (let j = i + 1; j < HUD.length; j++) expect(overlap(boxes[i]!, boxes[j]!), `${size}%: ${HUD[i]} overlaps ${HUD[j]}`).toBe(0);
          for (const s of HUD) {
            const hit = await page.evaluate((sel) => { const e = document.querySelector(sel)!, r = e.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h !== null && (h === e || e.contains(h)); }, s);
            expect(hit, `${size}%: a pointer at ${s}'s centre lands on it`).toBe(true);
          }
          // map chrome C: #counts is the count chips now, at the bottom left; its count lines are their screen-reader text
          expect(await page.locator('#counts .chip:not([hidden])').count(), `${size}%: the count chips are shown`).toBeGreaterThan(0);
          for (const s of [...HUD, '#counts']) expect(await clipped(page, s), `${size}%: ${s}`).toEqual([]);
          await expect.poll(async () => overlap((await boxOf(page, '#hud'))!, (await boxOf(page, '#panel'))!), { message: `${size}%: the review panel opens under the HUD` }).toBe(0);
          expect(await clipped(page, '#panel'), `${size}%: the review panel's list`).toEqual([]);
        }
        // a diff: its lines and the git command stay monospace
        await page.locator('#panel button[data-key^="file:"]').first().click();
        await expect(page.locator('#panel pre.diff')).toHaveCount(1, { timeout: 10_000 });
        await settle(page);
        expect(await page.$eval('#panel pre.diff', (e) => getComputedStyle(e).fontFamily)).toMatch(/^ui-monospace,/);
        if (await page.locator('#panel .cmd').count()) expect(await page.$eval('#panel .cmd', (e) => getComputedStyle(e).fontFamily)).toMatch(/^ui-monospace,/);
        for (const size of [...sizes].reverse()) {
          await textSize(page, size, family);
          expect(await clipped(page, '#panel'), `${size}%: the review panel with a diff open`).toEqual([]);
        }
        // the directory view
        await page.locator('#tree-toggle').click();
        await expect(page.locator('#tree [role="treeitem"]').first()).toBeVisible({ timeout: 10_000 });
        await settle(page);
        if (family) for (const f of Object.values(await families(page, ['#tree .row .name', '#tree h2'])).flat()) expect(f).toMatch(family);
        for (const size of sizes) {
          await textSize(page, size, family);
          expect(await clipped(page, '#tree'), `${size}%: the directory view`).toEqual([]);
        }
        // a file's connections (#212), from the tree: C on a file row
        const fileRow = page.locator('#tree .row.file').first();
        await fileRow.click();
        await fileRow.focus();
        await page.keyboard.press('c');
        await expect(page.locator('#connections')).toBeVisible({ timeout: 10_000 });
        await settle(page);
        if (family) for (const f of Object.values(await families(page, ['#connections h2', '#connections .row .name', '#connections .path'])).flat()) expect(f).toMatch(family);
        for (const size of sizes) {
          await textSize(page, size, family);
          expect(await clipped(page, '#connections'), `${size}%: the connections panel`).toEqual([]);
        }
        await page.getByRole('button', { name: 'Close the connections panel', exact: true }).click();
        // the help panel (the legend): its bitmap title and buttons are text, its words in the font
        await page.locator('#help-toggle').click();
        await expect(page.locator('#help-panel')).toBeVisible({ timeout: 10_000 });
        await settle(page);
        await expect(page.locator('#help-panel h2')).toHaveText('How to read the map');
        if (family) {
          expect(await page.locator('#help-panel :is(canvas.bitmap, .sr)').count(), 'no bitmap text, no second copy').toBe(0);
          for (const f of Object.values(await families(page, ['#help-panel h2', '#help-panel dd', '#help-panel .how', '#help-panel .name'])).flat()) expect(f).toMatch(family);
        }
        for (const size of sizes) {
          await textSize(page, size, family);
          expect(await clipped(page, '#help-panel'), `${size}%: the help panel`).toEqual([]);
        }
        await page.locator('#help-panel [data-key="close"]').click();
        // the label canvas's colours are the label palette's (Rule 5): in pixel exactly, in a reading font anti-aliased
        // between a palette colour and the space backing (readable-fonts follow-up to R4)
        const inks = await labelInk(page, '#panel');
        expect(inks.drawn, 'the label canvas holds labels').toBeGreaterThan(0);
        expect(inks.offPalette, 'label canvas colours outside the label palette and its blends over space').toEqual([]);
        if (family) expect(inks.blended, 'reading-font labels are real text, anti-aliased').toBeGreaterThan(0);
        else expect(inks.blended, 'pixel labels are the bitmap: palette colours only').toBe(0);
        expect(errors).toEqual([]);
      });

      if (family) test(`the drone, crew and debris panels show all their text in it, nothing clipped, at ${W}x${H}, text ${sizes.join(', ')}% (R2 R9, S5 S12)`, async ({ page }) => {
        // each panel from its own start pose: only its part served, so the view frames only it (panels-720.spec.ts)
        const model = systemModel(layout());
        // a drone clear of the others and of the review panel
        let server = await showcase(['drones']);
        await open(page, server.url, W, H, font, async (p) => {
          await expect.poll(async () => { await settle(p); return p.$eval('#drones-hud', (e) => e.textContent ?? ''); }, { timeout: 15_000 }).toContain('drone');
        });
        const view = (await boxOf(page, '#view'))!, panelLeft = (await boxOf(page, '#panel'))?.x ?? W;
        const sessions = route<DroneView>('/api/drones').sessions;
        const at = sessions.filter((s) => s.home !== null).map((s) => {
          const d = placeDrone(model, s.home!, s.seed, 0), p = d ? project(startPose(model), d.centre) : null;
          return p ? { x: view.x + ((p.x + 1) / 2) * view.w, y: view.y + ((1 - p.y) / 2) * view.h, r: projectedRadius(DRONE_PICK_RADIUS, p.depth) * (view.h / 2) } : null;
        }).filter((a) => a !== null);
        const drone = at.find((a) => a.r >= 3 && a.x > view.x + 40 && a.x < panelLeft - 40 && a.y > view.y + view.h * 0.12 && a.y < view.y + view.h * 0.85 && at.every((b) => b === a || Math.hypot(b.x - a.x, b.y - a.y) > 2 * (a.r + b.r)));
        expect(drone, 'a drone in clear view').toBeDefined();
        await page.mouse.click(drone!.x, drone!.y);
        await expect(page.locator('#drone-panel:not([hidden]) li').first()).toBeVisible({ timeout: 10_000 });
        await settle(page);
        for (const f of Object.values(await families(page, ['#drone-panel h2', '#drone-panel dd', '#drone-panel li .name', '#drone-panel .axis'])).flat()) expect(f).toMatch(family);
        for (const size of sizes) {
          await textSize(page, size, family);
          await openDetails(page, '#drone-panel');
          expect(await clipped(page, '#drone-panel'), `${size}%: the drone panel`).toEqual([]);
          expect(await page.$eval('#drone-panel .axis', (e) => e.getClientRects().length === 1 && e.scrollWidth <= e.clientWidth + 1), `${size}%: the timeline axis on one line, in the graph's width (#191)`).toBe(true);
        }
        await server.close();

        // a crew member's porthole, clear of the review panel
        server = await showcase(['crew']);
        await page.goto('about:blank');
        await open(page, server.url, W, H, font, async (p) => {
          await expect.poll(async () => { await settle(p); return p.$eval('#crew-hud', (e) => e.textContent ?? ''); }, { timeout: 15_000 }).toContain('aboard');
        });
        const seats = seatCrew(route<CrewView>('/api/crew')).seats.length, spec = buildShip(seats);
        const pose = startPose(model, shipCorners(model, spec)), panel = (await boxOf(page, '#panel'))!, hud = (await boxOf(page, '#hud'))!;
        const holes = portholes(spec, placeShip(model, 0), 0).slice(0, seats).map((h) => project(pose, h.centre)).filter((p) => p !== null)
          .map((p) => ({ x: view.x + ((p.x + 1) / 2) * view.w, y: view.y + ((1 - p.y) / 2) * view.h }));
        const clear = (b: Box, q: { x: number; y: number }) => q.x < b.x - 8 || q.x > b.right + 8 || q.y < b.y - 8 || q.y > b.bottom + 8;
        const hole = holes.find((q) => clear(panel, q) && clear(hud, q));
        expect(hole, 'a porthole in clear view').toBeDefined();
        await page.mouse.click(hole!.x, hole!.y);
        await expect(page.locator('#crew-panel:not([hidden]) li').first()).toBeVisible({ timeout: 10_000 });
        await settle(page);
        for (const f of Object.values(await families(page, ['#crew-panel h2', '#crew-panel dd', '#crew-panel li .name'])).flat()) expect(f).toMatch(family);
        for (const size of sizes) {
          await textSize(page, size, family);
          await openDetails(page, '#crew-panel');
          expect(await clipped(page, '#crew-panel'), `${size}%: the crew panel`).toEqual([]);
        }
        await server.close();

        // a piece of debris: from Home or after `]` presses, clear of its planet, the others and the review panel
        server = await showcase(['debris']);
        await page.goto('about:blank');
        await open(page, server.url, W, H, font, async (p) => {
          await expect.poll(async () => { await settle(p); return p.$eval('#debris-hud', (e) => e.textContent ?? ''); }, { timeout: 15_000 }).toContain('debris');
        });
        const items = drawables(route<DebrisView>('/api/debris'));
        const dm = withDebrisHomes(model, planDebris(model, items).pieces.map((q) => q.home));
        const pieces = planDebris(dm, items).pieces;
        const left = (await boxOf(page, '#panel'))?.x ?? W;
        let spot: { presses: number; x: number; y: number } | null = null;
        let dp = startPose(dm, shellPoints(dm));
        for (let presses = 0; presses <= dm.planets.length && !spot; presses++) {
          if (presses > 0) { const p = dm.planets[presses - 1]!; dp = focusPose(dp, planetCentre(p, 0), p.radius); }
          const seen = pieces.map((q) => {
            const home = dm.planets.find((p) => p.dirId === q.home);
            const c = home ? planetCentre(home, 0) : [0, 0, 0] as const;
            const o = orbitPoint(q.orbit, 0), s = project(dp, [c[0] + o[0], c[1] + o[1], c[2] + o[2]]), body = project(dp, [c[0], c[1], c[2]]);
            if (!s || !body) return null;
            const disc = projectedRadius(home ? home.radius : dm.star.radius, body.depth) * (view.h / 2);
            const x = view.x + ((s.x + 1) / 2) * view.w, y = view.y + ((1 - s.y) / 2) * view.h, r = projectedRadius(q.bound, s.depth) * (view.h / 2);
            const bx = view.x + ((body.x + 1) / 2) * view.w, by = view.y + ((1 - body.y) / 2) * view.h;
            return { x, y, r, clear: s.depth < body.depth || Math.hypot(x - bx, y - by) > disc + r };
          }).filter((a) => a !== null);
          const me = seen.find((a) => a.clear && a.r >= 3 && a.x > view.x + 40 && a.x < left - 40 && a.y > view.y + view.h * 0.12 && a.y < view.y + view.h * 0.88 && seen.every((b) => b === a || Math.hypot(b.x - a.x, b.y - a.y) > a.r + b.r));
          if (me) spot = { presses, x: me.x, y: me.y };
        }
        expect(spot, 'a piece of debris in clear view').not.toBeNull();
        for (let k = 0; k < spot!.presses; k++) { await page.locator('#view').press(']'); await settle(page); }
        await page.mouse.click(spot!.x, spot!.y);
        await expect(page.locator('#debris-panel .command code').first()).toBeVisible({ timeout: 10_000 });
        await settle(page);
        for (const f of Object.values(await families(page, ['#debris-panel h2', '#debris-panel dd'])).flat()) expect(f).toMatch(family);
        expect(await page.$eval('#debris-panel .command code', (e) => getComputedStyle(e).fontFamily), 'the cleanup command stays monospace').toMatch(/monospace/);
        for (const size of sizes) {
          await textSize(page, size, family);
          await openDetails(page, '#debris-panel');
          expect(await clipped(page, '#debris-panel'), `${size}%: the debris panel`).toEqual([]);
        }
      });
    }
  });
}

test.describe('the stored font (R5)', () => {
  test('persists across a reload, is in place before any UI text is drawn, and pixel draws the bitmap font again', async ({ page }) => {
    const server = await showcase(['drones', 'debris', 'crew']);
    const errors = await open(page, server.url, 1280, 720, null);
    expect(await page.evaluate(() => document.documentElement.dataset['font'] ?? null), 'pixel by default').toBeNull();
    expect(await page.locator('#help-toggle .tip canvas.line').count(), 'the HUD in the bitmap font').toBe(1);
    // a later visit with OpenDyslexic kept: in place before the first bitmap text would be drawn
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [PREFS_KEY, prefsWith('dyslexic')] as const);
    for (const visit of [1, 2]) {
      await page.reload();
      await expect.poll(async () => { await settle(page); return page.$eval('#summary', (e) => e.textContent ?? ''); }, { timeout: 60_000 }).toContain('planets:');
      await settle(page);
      expect(await page.evaluate(() => document.documentElement.dataset['font']), `visit ${visit}`).toBe('dyslexic');
      expect(await page.evaluate(() => (window as unknown as { __pixelText: string[] }).__pixelText), `visit ${visit}: no bitmap text first`).toEqual([]);
      await expect(page.locator('#help-toggle .tip .ui-text')).toHaveText('help');
      expect(await page.evaluate((k) => localStorage.getItem(k), PREFS_KEY), 'the record is left as it was').toBe(prefsWith('dyslexic'));
    }
    // back to pixel: the bitmap font again
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [PREFS_KEY, prefsWith('pixel')] as const);
    await page.reload();
    await expect.poll(async () => { await settle(page); return page.locator('#help-toggle .tip canvas.line').count(); }, { timeout: 60_000 }).toBe(1);
    expect(await page.evaluate(() => document.documentElement.dataset['font'] ?? null)).toBeNull();
    expect(errors).toEqual([]);
  });

  test('blocked storage starts in pixel without an error', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } }));
    const server = await showcase(['drones', 'debris', 'crew']);
    const errors = await open(page, server.url, 1280, 720, null);
    expect(await page.evaluate(() => document.documentElement.dataset['font'] ?? null)).toBeNull();
    expect(await page.locator('#help-toggle .tip canvas.line').count()).toBe(1);
    expect(errors).toEqual([]);
  });

  test('a record that is not one starts in pixel without an error', async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, '{"v":1,"font":"comic-sans"'), PREFS_KEY);
    const server = await showcase(['drones', 'debris', 'crew']);
    const errors = await open(page, server.url, 1280, 720, null);
    expect(await page.evaluate(() => document.documentElement.dataset['font'] ?? null)).toBeNull();
    expect(errors).toEqual([]);
  });

  test('test mode (?test=1) ignores a stored font', async ({ page }) => {
    const server = await showcase([]);
    await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [PREFS_KEY, prefsWith('dyslexic')] as const);
    await page.goto(`${new URL(server.url).origin}/?test=1`);
    await page.waitForFunction(() => (window as unknown as { __commet?: unknown }).__commet !== undefined, null, { timeout: 30_000 });
    expect(await page.evaluate(() => document.documentElement.dataset['font'] ?? null)).toBeNull();
    expect(await page.evaluate((k) => localStorage.getItem(k), PREFS_KEY), 'still stored, only not read').toBe(prefsWith('dyslexic'));
  });
});

// The readable-fonts follow-up to R4 (the human, 2026-12-03: "Labels too, code stays mono"): the map's labels on the
// label canvas follow the reading font, measured as drawn (labels/provider.ts), so placement keeps them clear.
test.describe('the map\'s labels in a reading font', () => {
  for (const font of [...READING.map((r) => r.font), 'pixel'] as const) {
    test(`${font}: a planet's label is ${font === 'pixel' ? 'the bitmap' : 'real text, not the bitmap'}, none clipped, over another or under the open review panel`, async ({ page }) => {
      const W = 1280, H = 720;
      const server = await showcase([]); // the planets alone: the view's start pose is the layout's own
      const errors = await open(page, server.url, W, H, font === 'pixel' ? null : font);
      expect(await page.evaluate(() => document.fonts.check('12px OpenDyslexic')) || font !== 'dyslexic', 'the self-hosted font loaded').toBe(true);
      await settle(page);
      const got = await labelInk(page, '#panel');
      const px = fontScale(H / 180); // the default 180-pixel height at 720: 4 device px per pixel
      // where placeLabels puts each planet's label at frame 0 (the star's own cover aside); one clear of the panel
      const model = systemModel(layout());
      const panel = (await boxOf(page, '#panel'))!;
      const spheres = model.planets.map((p) => ({ centre: planetCentre(p, 0), radius: p.radius }));
      const anchors = placeLabels(startPose(model), spheres, [], W, H, 2 * px, spheres.length).filter((l) => l.x < panel.x - 80 * px);
      const found = anchors.flatMap((l) => {
        const b = got.blobs.find((b) => l.x >= b.x && l.x < b.x + b.w && l.y >= b.y && l.y < b.y + b.h);
        return b ? [{ name: model.planets[l.i]!.path, b }] : [];
      });
      expect(found.length, 'a planet label where placeLabels puts it').toBeGreaterThan(0);
      for (const { name, b } of found) {
        // the bitmap form is exactly (width + 2) font px wide, every colour a palette one: the reading font's isn't
        if (font === 'pixel') {
          expect(b.blended, `${name}: the bitmap's blocks`).toBe(0);
          expect(b.w, `${name}: the bitmap's width`).toBe((bitmapWidth(name) + 2) * px);
          continue;
        }
        expect(b.blended, `${name}: anti-aliased text, not the bitmap's blocks`).toBeGreaterThan(0);
        expect(b.w, `${name}: not the bitmap's width`).not.toBe((bitmapWidth(name) + 2) * px);
      }
      // every label: one solid backing (none over another, no ink past it), its ink inside it on both sides and above
      for (const b of got.blobs) {
        const at = `label at ${b.x},${b.y} ${b.w}x${b.h}`;
        expect(b.filled, `${at}: one solid box`).toBe(true);
        if (!b.ink) continue;
        expect(b.ink.x0, `${at}: not clipped on the left`).toBeGreaterThan(b.x);
        expect(b.ink.x1, `${at}: not clipped on the right`).toBeLessThan(b.x + b.w - 1);
        expect(b.ink.y0, `${at}: not clipped above`).toBeGreaterThan(b.y);
      }
      expect(got.underCover, 'no label under the open review panel').toBe(0);
      expect(got.offPalette, 'label colours: the palette, anti-aliased over space').toEqual([]);
      expect(errors.filter((e) => !e.includes('status of 501')), 'no error but the parts left out (501)').toEqual([]);
    });
  }
});
