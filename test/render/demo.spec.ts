// The public demo (live-demo L3–L5, L8): the built site in dist/demo (global-setup.ts builds it), opened at
// its Pages base path from an in-memory origin, as an anonymous visitor would. Every request is answered
// from dist/demo by interception; one to any other origin is refused and fails the test. It opens on the
// title screen, frozen; Play starts the real view, which draws a frame that isn't blank and moves; focusing
// a planet shows its name and file count (the Checkly check's journey, L7).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type { DiffView, UnseenFile, UnseenList } from '../../src/core/contract/api.js';
import type { FogCounts, FogView } from '../../src/core/contract/fog.js';
import type { ImportView } from '../../src/core/contract/imports.js';
import type { DemoChain } from '../../src/core/contract/chain.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { DEFAULT_BASE, DEMO_DIST, ROOT, siteHits } from '../../web/demo/site.js';
import type { CrewView } from '../../src/core/contract/crew.js';
import type { DebrisDetail, DebrisView } from '../../src/core/contract/debris.js';
import { focusPose, project, projectedRadius, startPose } from '../../web/src/camera/pose.js';
import { shipCorners } from '../../web/src/crew/place.js';
import { seatCrew } from '../../web/src/crew/select.js';
import { orbitPoint, planDebris, shellPoints, withDebrisHomes } from '../../web/src/debris/place.js';
import { drawables } from '../../web/src/debris/select.js';
import { planetCentre, systemModel } from '../../web/src/model/system.js';
import { nextFile } from '../../web/src/ui/next-file.js';
import { buildShip } from '../../web/src/render/ship-spec.js';
import { palette } from '../../src/core/palette.js';
import { UI_COLOURS } from '../../web/src/ui/colours.js';
import { WORDMARK } from '../../web/src/demo/wordmark.js';
import { coverage, type Frame } from './frame.js';
import { decodeScreenshot as screenshotPixels } from './png.js';
import { BLANK, OVERVIEW } from './thresholds.js';
import { seedPixelFont } from './demo-font.js';
import { dialog, openSettings, tab } from './settings-helpers.js';

const ORIGIN = 'http://demo.commet.test';
const SITE = join(ROOT, DEMO_DIST);
const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

/** A route's baked answer, as the site serves it, or null when the dataset doesn't have it. */
function baked<T>(route: string): T | null {
  const manifest = JSON.parse(readFileSync(join(SITE, 'data/manifest.json'), 'utf8')) as { routes: Record<string, string> };
  const file = manifest.routes[route];
  return file === undefined ? null : JSON.parse(readFileSync(join(SITE, 'data', file), 'utf8')) as T;
}
/** The dataset's layout: what the info panel must say about a planet. */
const bakedLayout = () => baked<LayoutV1>('/api/layout')!;

/** The first planet the dataset can be reviewed on: a fogged file in its unseen list with a whole text diff (opening it charts it). */
function reviewable(): { index: number; path: string; dirId: string; file: UnseenFile; counts: FogCounts } | null {
  const layout = bakedLayout(), fog = baked<FogView>('/api/fog')!;
  for (const [index, p] of layout.planets.entries()) {
    const list = baked<UnseenList>(`/api/unseen?home=${p.dirId}`);
    const file = list?.files[0];
    const diff = file ? baked<DiffView>(`/api/diff?fileId=${file.fileId}`) : null;
    const counts = fog.planets.find((c) => c.dirId === p.dirId);
    if (file && diff && counts && !diff.truncated && diff.sections.length > 0 && diff.sections.every((x) => !x.binary && x.hunks.length > 0)) {
      return { index, path: p.path, dirId: p.dirId, file, counts };
    }
  }
  return null;
}

interface Visit { page: Page; offsite: string[]; requests: { method: string; path: string }[]; errors: string[] }

/** Opens the site at its base path. Records every request, refuses any off the site's own origin, and collects page and console errors (a CSP refusal is one). */
async function visit(page: Page, opts: { missing?: readonly string[]; fresh?: boolean } = {}): Promise<Visit> {
  const v: Visit = { page, offsite: [], requests: [], errors: [] };
  page.on('pageerror', (e) => v.errors.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') v.errors.push(`console.error: ${m.text()}`); });
  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== ORIGIN) { v.offsite.push(url.origin); return route.abort('blockedbyclient'); }
    v.requests.push({ method: req.method(), path: url.pathname });
    if (!url.pathname.startsWith(DEFAULT_BASE)) return route.fulfill({ status: 404, body: 'not found' });
    const rel = decodeURIComponent(url.pathname.slice(DEFAULT_BASE.length)) || 'index.html';
    if (opts.missing?.includes(rel)) return route.fulfill({ status: 404, body: 'not found' }); // a data file the host lost
    const file = resolve(SITE, rel);
    if (!file.startsWith(SITE + sep) || !existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ contentType: MIME[extname(file)] ?? 'application/octet-stream', body: readFileSync(file) });
  });
  // the demo starts in plain; these specs test the bitmap font and the title's grid, so they seed pixel unless `fresh`
  if (!opts.fresh) await seedPixelFont(page);
  await page.goto(`${ORIGIN}${DEFAULT_BASE}`);
  return v;
}


/** The view canvas as the visitor sees it, with what's laid over it. */
async function shot(page: Page): Promise<Frame> {
  return screenshotPixels(await page.locator('#view').screenshot({ animations: 'disabled' }));
}
/** A whole system from its start pose isn't blank: the overview floor (system-design §10; the 5% one is for the golden fixtures), and 12 colours. */
const notBlank = (f: Frame) => {
  const { colours, nonSpace } = coverage(f);
  expect(colours, 'unique colours in the view').toBeGreaterThanOrEqual(BLANK.minColours);
  expect(nonSpace / (f.width * f.height), 'share of the view off the space colour').toBeGreaterThanOrEqual(OVERVIEW.minNonSpaceFraction);
};
const same = (a: Frame, b: Frame) => a.width === b.width && a.height === b.height && Buffer.from(a.rgba).equals(Buffer.from(b.rgba));

/** The colours the title's pixel layer may hold: the UI's, and the wordmark's palette colours (title-logo W1). */
const TITLE_COLOURS = [...new Set<string>([...Object.values(UI_COLOURS), palette.world.cloud[3], palette.world.cloud[1], palette.world.cloud[0],
  palette.world.ice[0], palette.world.ice[1], palette.world.ice[2], palette.world.ice[4], ...palette.world.stars])];

/**
 * The title's pixel layer cell by cell of the view's grid, round the wordmark's, Play's, DEMO's and the settings button's
 * slots (title-logo W1 W4): per part, how many cells hold more than one colour and which inked ones are off the palette.
 */
function titleCells(page: Page, ids: readonly string[] = ['demo-name', 'demo-play', 'demo-label', 'demo-settings']) {
  return page.evaluate(({ allowed, ids }) => {
    const view = document.getElementById('view') as HTMLCanvasElement, layer = document.getElementById('title-pixels') as HTMLCanvasElement;
    const vr = view.getBoundingClientRect(), lr = layer.getBoundingClientRect(), k = view.width / 320;
    const d = layer.getContext('2d')!.getImageData(0, 0, layer.width, layer.height).data;
    const hex = (i: number) => `#${[0, 1, 2].map((c) => d[i + c]!.toString(16).padStart(2, '0')).join('')}`;
    const parts: Record<string, { cells: number; mixed: number; ink: number; off: string[] }> = {};
    for (const id of ids) {
      const s = document.querySelector(`#${id} .title-slot`)!.getBoundingClientRect();
      // the slot's box and one internal pixel round it, in whole cells of the view's grid
      const x0 = Math.max(0, (Math.floor((s.left - lr.left) / k) - 1) * k), y0 = Math.max(0, (Math.floor((s.top - lr.top) / k) - 1) * k);
      const x1 = Math.min(layer.width, (Math.ceil((s.right - lr.left) / k) + 1) * k), y1 = Math.min(layer.height, (Math.ceil((s.bottom - lr.top) / k) + 1) * k);
      const p = { cells: 0, mixed: 0, ink: 0, off: [] as string[] };
      for (let cy = y0; cy + k <= y1; cy += k) {
        for (let cx = x0; cx + k <= x1; cx += k) {
          const i0 = (cy * layer.width + cx) * 4;
          let same = true;
          for (let y = cy; y < cy + k; y++) for (let x = cx; x < cx + k; x++) { const i = (y * layer.width + x) * 4; for (let c = 0; c < 4; c++) if (d[i + c] !== d[i0 + c]) same = false; }
          p.cells++;
          if (!same) p.mixed++;
          if (d[i0 + 3]) { p.ink++; if (d[i0 + 3] !== 255 || !allowed.includes(hex(i0))) p.off.push(hex(i0)); }
        }
      }
      parts[id] = p;
    }
    const hero = document.querySelector('#demo-title .hero') as HTMLElement;
    return { k, aligned: lr.left === vr.left && lr.top === vr.top && layer.width === view.width && layer.height === view.height, parts, scrollTop: hero.scrollTop };
  }, { allowed: TITLE_COLOURS, ids });
}

/**
 * The hero (variation A, 2026-12-03): the pitch over Play, the widest line, then the small row under Play, DEMO and
 * to its right the settings button, by its own name "accessibility settings" (S2); Tab goes straight from Play to it.
 */
async function settingsUnderPlay(page: Page): Promise<void> {
  const play = page.locator('#demo-play'), settings = page.getByRole('button', { name: 'accessibility settings', exact: true });
  const [p, s, d, t] = [(await play.boundingBox())!, (await settings.boundingBox())!, (await page.locator('#demo-label').boundingBox())!,
    (await page.locator('#demo-pitch').boundingBox())!];
  expect(t.y + t.height, 'the pitch is over Play').toBeLessThanOrEqual(p.y);
  expect(d.y, 'DEMO is under Play').toBeGreaterThanOrEqual(p.y + p.height);
  expect(s.y, 'the settings button is under Play').toBeGreaterThanOrEqual(p.y + p.height);
  expect(s.x, 'to DEMO\'s right, on its row').toBeGreaterThan(d.x + d.width);
  expect(Math.abs((s.y + s.height / 2) - (d.y + d.height / 2)), 'on DEMO\'s row').toBeLessThanOrEqual(2);
  await play.focus();
  await page.keyboard.press('Tab');
  await expect(settings, 'next after Play by Tab').toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(play).toBeFocused();
}

/**
 * Presses Play and waits until the live view has drawn its system (the summary says what it shows) and the
 * first-run tour (onboarding O8) has opened over it, holding the keyboard: Escape skips it.
 */
async function play(v: Visit): Promise<void> {
  await v.page.getByRole('button', { name: 'Play' }).click();
  await expect(v.page.locator('#demo-title')).toBeHidden();
  await expect(v.page.locator('#summary')).toContainText('planets:', { timeout: 60_000 }); // SwiftShader compiles every shader first
  await expect(v.page.locator('#tour')).toBeVisible({ timeout: 60_000 }); // once the drones, crew and debris are in
}

/**
 * R13: a piece of the dataset's debris to click, under reduced motion (the clock at frame 0, focus a cut): the
 * planet to focus with `]` (its index), and where the piece is in the view canvas (CSS px of a w×h canvas), worked
 * out with the view's own code from the camera the presses leave. That starts at Home, which frames the crew's ship
 * and every debris shell. The piece is in front of its planet or beside its disc, clear of every other piece, and in the view's left
 * half, away from the review panel the focus opens at the top right. Null when no piece is.
 */
function debrisTarget(w: number, h: number): { index: number; id: string; x: number; y: number } | null {
  const debris = baked<DebrisView>('/api/debris'), crew = baked<CrewView>('/api/crew');
  if (!debris) return null;
  const base = systemModel(bakedLayout()), items = drawables(debris);
  const model = withDebrisHomes(base, planDebris(base, items).pieces.map((p) => p.home));
  const pieces = planDebris(model, items).pieces;
  const seats = crew ? seatCrew(crew).seats.length : 0;
  let pose = startPose(model, [...shipCorners(model, seats > 0 ? buildShip(seats) : null), ...shellPoints(model)]);
  for (const [index, p] of model.planets.entries()) {
    const c = planetCentre(p, 0);
    pose = focusPose(pose, c, p.radius);
    const body = project(pose, c)!, bx = ((body.x + 1) / 2) * w, by = ((1 - body.y) / 2) * h, disc = projectedRadius(p.radius, body.depth) * (h / 2);
    const at = pieces.filter((q) => q.home === p.dirId).map((q) => {
      const o = orbitPoint(q.orbit, 0), s = project(pose, [c[0] + o[0], c[1] + o[1], c[2] + o[2]]);
      if (!s) return null;
      const x = ((s.x + 1) / 2) * w, y = ((1 - s.y) / 2) * h, r = projectedRadius(q.bound, s.depth) * (h / 2);
      return { id: q.id, x, y, r, clear: s.depth < body.depth || Math.hypot(x - bx, y - by) > disc + r }; // in front of its planet, or beside it
    }).filter((a) => a !== null);
    const pick = at.find((a) => a.clear && a.x > 60 && a.x < w * 0.5 && a.y > h * 0.15 && a.y < h * 0.85 && at.every((b) => b === a || Math.hypot(b.x - a.x, b.y - a.y) > a.r + b.r));
    if (pick) return { index, id: pick.id, x: pick.x, y: pick.y };
  }
  return null;
}

test.describe('demo site', () => {
  test('is a static site that passes the privacy scan, with a strict CSP and nothing inline', () => {
    expect(existsSync(join(SITE, 'index.html')), 'global-setup builds dist/demo').toBe(true);
    expect(existsSync(join(SITE, '.nojekyll'))).toBe(true);
    expect(siteHits(SITE)).toEqual([]);
    const html = readFileSync(join(SITE, 'index.html'), 'utf8');
    const head = html.slice(0, html.indexOf('</head>'));
    const csp = head.indexOf('http-equiv="Content-Security-Policy"');
    expect(csp, 'a CSP meta').toBeGreaterThan(0);
    expect(csp, 'the CSP comes before any script or stylesheet').toBeLessThan(head.search(/<script|<link/));
    expect(head).toMatch(/content="default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self';/);
    // the whole policy: only font-src opened, to this site, for the reading font (readable-fonts R7); nothing else looser
    expect(/http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(head)?.[1]).toBe("default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; " +
      "img-src 'self' data:; font-src 'self'; object-src 'none'; worker-src 'none'; frame-src 'none'; manifest-src 'none'; base-uri 'none'; form-action 'none'");
    for (const r of [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]!)) {
      expect(r).toMatch(new RegExp(`^(?:${DEFAULT_BASE}assets/[\\w.-]+\\.(?:js|css)|\\./favicon\\.svg|https://github\\.com/ephemerallyCaden/qodo-2026)$`));
    }
    expect(html).not.toMatch(/<script>|<script [^>]*>[^<]|<style|\sstyle="|\son[a-z]+="/);
    expect(html, 'Play is focused by titleScreen with preventScroll, never autofocus (title-logo W5)').not.toMatch(/\sautofocus/);
    // the favicon is the title's 16 px comet (title-logo W6): whole-pixel rects, nothing it fetches
    const icon = readFileSync(join(SITE, 'favicon.svg'), 'utf8');
    expect(icon).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect /);
    expect(icon).not.toMatch(/href|url\(|<image|<script/);
    expect(icon).toContain(`fill="${palette.world.ice[4]}"`);
  });

  test('a first visit reads in the plain font, its settings say so, and the wordmark stays pixels on the grid (the human, 2026-12-03)', async ({ page }) => {
    const v = await visit(page, { fresh: true }); // no record: the demo's own default (DEMO_PREFS), never the product's pixel
    await expect(page.locator('html')).toHaveAttribute('data-font', 'plain');
    await expect(page.locator('#demo-label')).toHaveText('DEMO: invented data'); // the Checkly journey's check, in plain
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeFocused();
    expect(await page.$eval('#demo-pitch', (e) => getComputedStyle(e).fontFamily), 'the title\'s words in the system sans').toMatch(/^system-ui,/);
    expect(await page.locator('#demo-title .bitmap-host:not(.logo) :is(canvas, .sr, .title-slot)').count(), 'no bitmap text, no second copy').toBe(0);
    await page.waitForFunction(() => (document.getElementById('view') as HTMLCanvasElement | null)?.width === 1280);
    const r = await titleCells(page, ['demo-name']);
    expect(r.k).toBe(4);
    expect(r.parts['demo-name']!.mixed, 'the wordmark: every grid cell one colour').toBe(0);
    expect(r.parts['demo-name']!.off, 'the wordmark: palette colours only').toEqual([]);
    expect(r.parts['demo-name']!.ink, 'the wordmark is drawn').toBeGreaterThan(200);
    await openSettings(page);
    await tab(page, 'Reading');
    await expect(dialog(page).getByRole('radio', { name: 'Plain', exact: true }), 'the dialog shows plain').toBeChecked();
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('opens on the title screen, frozen, with the DEMO label and Play', async ({ page }) => {
    const v = await visit(page);
    await expect(page.locator('#demo-title')).toBeVisible();
    await expect(page.locator('#demo-label')).toHaveText('DEMO: invented data');
    await expect(page.getByRole('button', { name: 'Play' })).toBeFocused();
    await expect(page.locator('#demo-badge')).toBeHidden();
    // The still behind the card is drawn, and nothing moves until Play.
    await page.waitForFunction(() => (document.querySelector('#view') as HTMLCanvasElement | null)?.width !== 300);
    const a = await shot(page);
    await page.waitForTimeout(800);
    const b = await shot(page);
    expect(same(a, b), 'the title screen holds still').toBe(true);
    await page.evaluate(() => { document.getElementById('demo-title')!.style.visibility = 'hidden'; });
    notBlank(await shot(page));
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('in a reading font, the page shows its own words once, the wordmark stays pixels, and the font comes from the site (readable-fonts R3 R7 R10)', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('commet.prefs', JSON.stringify({ v: 1, font: 'dyslexic' })));
    const v = await visit(page);
    await expect(page.locator('#demo-title')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.dataset['font'])).toBe('dyslexic');
    // the Checkly journey's exact checks hold in a reading font too: each host is its own text, once, with no second copy
    await expect(page.locator('#demo-label')).toHaveText('DEMO: invented data');
    await expect(page.locator('#demo-pitch')).toHaveText('Your codebase as a pocket universe.');
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeFocused();
    expect(await page.locator('#demo-title .bitmap-host:not(.logo) :is(canvas, .sr)').count(), 'no bitmap and no screen-reader copy').toBe(0);
    // the wordmark is a logo: pixels in every font (title.ts, title-logo W3), named Commet
    expect(await page.locator('#demo-name .title-slot').count()).toBe(1);
    expect(await page.locator('#demo-title canvas').evaluateAll((cs) => cs.map((c) => c.id))).toEqual(['title-panel', 'title-pixels']);
    await expect(page.getByRole('heading', { name: 'Commet', exact: true })).toHaveCount(1);
    expect(await page.$eval('#demo-pitch', (e) => getComputedStyle(e).fontFamily)).toMatch(/^"?OpenDyslexic"?,/);
    // the hero fits 1280×720 in OpenDyslexic too, its spacing in internal pixels (title-logo W2), measured once the
    // font is in (until then the fallback font's lines are taller)
    await page.waitForFunction(() => document.fonts.check('12px OpenDyslexic'), null, { timeout: 30_000 });
    await expect.poll(() => page.$eval('#demo-title .hero', (c) => c.scrollHeight - c.clientHeight), { timeout: 15_000 }).toBeLessThanOrEqual(0);
    await settingsUnderPlay(page); // the same layout in the font
    // big text in the font as well: the pitch at least 22 px, Play 28 (FONT_HEIGHT × data-px); settings shows its short word
    expect(parseFloat(await page.$eval('#demo-pitch', (e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(22);
    expect(parseFloat(await page.$eval('#demo-play', (e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(28);
    await expect(page.locator('#demo-settings')).toHaveText('settings');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('12px OpenDyslexic'))).toBe(true);
    await play(v);
    await expect(page.locator('#demo-badge')).toContainText('Demo: invented data');
    // other text is its name, once; the badge's keys button and source link are pictures, named in DOM text (map chrome C)
    expect(await page.locator('#demo-badge :is(canvas.bitmap, .bitmap-host .sr)').count()).toBe(0);
    await expect(page.getByRole('button', { name: 'Keys on the map', exact: true })).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Source on GitHub', exact: true })).toHaveCount(1);
    // the first-run tour's card and the help panel (onboarding O4-O7) follow the font too
    await expect(page.locator('#tour-title')).toContainText('welcome aboard, captain');
    expect(await page.$eval('#tour #tour-text', (e) => getComputedStyle(e).fontFamily)).toMatch(/^"?OpenDyslexic"?,/);
    // the welcome card's tiles are the legend's pictures (canvas.icon, map chrome C), not text
    expect(await page.locator('#tour :is(canvas:not(.icon), .sr)').count(), 'the tour card in the font: no bitmap, no second copy').toBe(0);
    await expect(page.getByRole('button', { name: 'Next step', exact: true })).toHaveText('next >');
    await expect(page.getByRole('button', { name: 'Skip the tour', exact: true })).toHaveText('skip tour');
    await page.keyboard.press('Escape');
    await expect(page.locator('#tour')).toBeHidden();
    await page.locator('#help-toggle').click(); // the one help entry point (map chrome C: the badge's legend button is merged into it)
    await expect(page.locator('#help-panel h2')).toHaveText('How to read the map');
    expect(await page.$eval('#help-panel dd', (e) => getComputedStyle(e).fontFamily)).toMatch(/^"?OpenDyslexic"?,/);
    expect(await page.locator('#help-panel :is(canvas.bitmap, .sr)').count()).toBe(0);
    await expect(page.getByRole('button', { name: 'Close the legend', exact: true })).toHaveText('close');
    // the font from the site's own assets, once; nothing off the site
    expect(v.requests.filter((r) => r.path.endsWith('.woff2')).map((r) => r.path)).toEqual([expect.stringMatching(new RegExp(`^${DEFAULT_BASE}assets/OpenDyslexic-Regular-[\\w-]+\\.woff2$`))]);
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  // The title on the view's grid (title-logo W1 W2 W4 W5): concept E's wordmark, Play, DEMO and settings are painted
  // into one layer the size of the view canvas, at internal-pixel places; the pitch at its own (finer) scale. Since
  // variation A (2026-12-03) the hero has no DOM prose, so in pixel mode its height is the same on every machine, and
  // it fits stacked with no scroll at all three sizes (640×360 was side by side and scrolled under the old card's text).
  // Play is drawn at least 28 px a line and the pitch 22 (FONT_HEIGHT font pixels), Play in whole grid steps: ×2k at
  // 1280 and 960, ×3k at 640.
  for (const [w, h, k, play, pitch] of [[1280, 720, 4, 8, 4], [960, 540, 3, 6, 4], [640, 360, 2, 6, 4]] as const) {
    const lockup = 'stacked';
    test.describe(`the title at ${w}×${h}`, () => {
      test.use({ viewport: { width: w, height: h } });
      test(`sits on the view's ×${k} grid in palette colours, ${lockup}, the hero at its top with no scroll, Play and the pitch big (title-logo W1 W2 W4 W5)`, async ({ page }) => {
        const v = await visit(page);
        await page.waitForFunction((w) => (document.getElementById('view') as HTMLCanvasElement | null)?.width === w, w);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('#demo-name')).toHaveAttribute('data-lockup', lockup);
        const fit = await page.evaluate(() => {
          const hero = document.querySelector('#demo-title .hero') as HTMLElement;
          const slot = (id: string) => document.querySelector(`#${id} .title-slot`)!.getBoundingClientRect().height;
          return { lockup: document.getElementById('demo-name')!.dataset['lockup'], content: hero.scrollHeight, room: hero.clientHeight,
            play: slot('demo-play'), pitch: slot('demo-pitch') };
        });
        // a slot is FONT_HEIGHT + 2 font pixels tall (wordmark.ts textMark)
        expect([fit.play / 8, fit.pitch / 8], 'Play and the pitch, CSS px a font pixel').toEqual([play, pitch]);
        expect(fit.content, 'the hero fits the window in pixel mode (no scroll)').toBeLessThanOrEqual(fit.room);
        await expect(page.getByRole('heading', { name: 'Commet', exact: true })).toHaveCount(1);
        await expect(page.locator('#demo-label')).toHaveText('DEMO: invented data'); // the Checkly journey's check, in pixel mode
        await expect(page.getByRole('button', { name: 'Play' })).toBeFocused();
        const r = await titleCells(page);
        expect(r.k).toBe(k);
        expect(r.aligned, 'the layer is the view canvas, pixel for pixel').toBe(true);
        expect(r.scrollTop, 'the hero opens at its top (W5)').toBe(0);
        for (const [id, p] of Object.entries(r.parts)) {
          expect(p.mixed, `${id}: every grid cell one colour`).toBe(0);
          expect(p.off, `${id}: palette colours only`).toEqual([]);
        }
        expect(r.parts['demo-name']!.ink, 'the wordmark is drawn').toBeGreaterThan(200);
        expect(r.parts['demo-label']!.ink, 'DEMO is drawn').toBeGreaterThan(20);
        expect(r.parts['demo-play']!.ink, 'Play\'s words are drawn').toBeGreaterThan(20);
        expect(r.parts['demo-settings']!.ink, 'settings is drawn').toBeGreaterThan(20);
        await settingsUnderPlay(page);
        expect(v.offsite).toEqual([]);
        expect(v.errors).toEqual([]);
      });
    });
  }

  test.describe('the title at 1100×660', () => {
    test.use({ viewport: { width: 1100, height: 660 } });
    test('chooses its lockup again when a part of the hero grows (title-logo W2: text size, reading font)', async ({ page }) => {
      const v = await visit(page);
      await page.waitForFunction(() => (document.getElementById('view') as HTMLCanvasElement | null)?.width === 960);
      await expect(page.locator('#demo-name')).toHaveAttribute('data-lockup', 'stacked'); // ×3, and the stacked hero fits
      // How much taller the hero must get to scroll stacked but fit side by side: past its room (its column, the
      // window's height) by half the lockups' difference (×3), so either lockup misses its edge by about 28 px.
      // Measured, as the hero is as tall as its content.
      const over = await page.evaluate((taller) => {
        const hero = document.querySelector('#demo-title .hero') as HTMLElement;
        return hero.parentElement!.clientHeight - hero.scrollHeight + taller / 2;
      }, (WORDMARK.stacked.h - WORDMARK.side.h) * 3);
      expect(over, 'the stacked hero fits with room to spare').toBeGreaterThan(0);
      // a part of the hero growing (as text in a reading font at 200% would): the stacked hero would scroll, so side by side
      await page.evaluate((over) => { const p = document.getElementById('demo-pitch')!; p.style.minHeight = `${p.offsetHeight + over}px`; }, over);
      await expect(page.locator('#demo-name')).toHaveAttribute('data-lockup', 'side');
      await page.evaluate(() => { document.getElementById('demo-pitch')!.style.minHeight = ''; });
      await expect(page.locator('#demo-name')).toHaveAttribute('data-lockup', 'stacked');
      // a part added to the hero later is watched as well (its height less the flex gap it adds, 4 internal px)
      await page.evaluate((over) => { const p = document.createElement('p'); p.id = 'added'; p.style.height = `${over - 12}px`; p.style.margin = '0'; p.style.flexShrink = '0'; /* as tall as text would be: the hero's flex column doesn't shrink it */ document.querySelector('#demo-title .hero')!.append(p); }, over);
      await expect(page.locator('#demo-name')).toHaveAttribute('data-lockup', 'side');
      await page.evaluate(() => { document.getElementById('added')!.remove(); });
      await expect(page.locator('#demo-name')).toHaveAttribute('data-lockup', 'stacked');
      expect(v.errors).toEqual([]);
    });
  });

  // A window tall enough for the hero at 200% text with no scroll (×4, as at 1280×720), so every slot is in view.
  test.describe('the title at 1280×1080', () => {
    test.use({ viewport: { width: 1280, height: 1080 } });
    test('text size grows the card\'s text, DEMO and Play by whole steps of the view\'s grid, and never the wordmark (title-logo W3 W4, accessibility settings S5)', async ({ page }) => {
      const v = await visit(page);
      const slots = async () => {
        await page.waitForFunction(() => (document.getElementById('view') as HTMLCanvasElement | null)?.width === 1280);
        return page.evaluate(() => {
          const box = (id: string) => document.querySelector(`#${id} .title-slot`)!.getBoundingClientRect();
          return { lockup: document.getElementById('demo-name')!.dataset['lockup'] as 'stacked' | 'side', name: box('demo-name').width, pitch: box('demo-pitch').height,
            label: box('demo-label').height, play: box('demo-play').height };
        });
      };
      const at100 = await slots();
      await page.evaluate(() => localStorage.setItem('commet.prefs', JSON.stringify({ v: 1, font: 'pixel', textSize: '200' })));
      await page.reload();
      const at200 = await slots();
      expect(await page.evaluate(() => document.documentElement.dataset['textSize'])).toBe('200');
      for (const at of [at100, at200]) expect(at.name / WORDMARK[at.lockup].w, 'the wordmark: one mark pixel per internal pixel at any text size').toBe(4);
      expect([at200.pitch, at200.label, at200.play], 'twice the size at 200%').toEqual([2 * at100.pitch, 2 * at100.label, 2 * at100.play]);
      const r = await titleCells(page);
      expect(r.scrollTop).toBe(0);
      for (const [id, p] of Object.entries(r.parts)) {
        expect(p.mixed, `${id}: every grid cell one colour at 200%`).toBe(0);
        expect(p.off, `${id}: palette colours only`).toEqual([]);
      }
      await settingsUnderPlay(page);
      expect(v.errors).toEqual([]);
    });
  });

  test('Play starts the real view: a frame that is not blank and moves, the badge, the tour and the legend', async ({ page }) => {
    const v = await visit(page);
    await play(v);
    await expect(page.locator('#demo-badge')).toBeVisible();
    await expect(page.locator('#demo-badge')).toContainText('Demo: invented data');
    // the first-run tour holds the keyboard; Escape skips it and hands it to the map
    await expect(page.locator('#tour-title')).toContainText('welcome aboard, captain');
    await expect(page.locator('#tour [data-key="next"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#tour')).toBeHidden();
    await expect(page.locator('#view')).toBeFocused();
    // the legend is one click away on the HUD's help button, its one entry point (map chrome C)
    const legend = page.locator('#help-panel');
    await expect(legend).toBeHidden();
    await page.locator('#help-toggle').click();
    await expect(legend).toBeVisible();
    await expect(legend).toContainText('unknown fog');
    await page.keyboard.press('Escape');
    await expect(legend).toBeHidden();
    await expect(page.locator('#view')).toBeFocused();
    const a = await shot(page);
    notBlank(a);
    await page.waitForTimeout(1000);
    expect(same(a, await shot(page)), 'the system animates after Play').toBe(false);
    // Only the site's own files, all read with GET: no server route, no write leaves the page.
    expect(v.offsite).toEqual([]);
    expect(v.requests.filter((r) => r.method !== 'GET')).toEqual([]);
    expect(v.requests.filter((r) => !r.path.startsWith(DEFAULT_BASE))).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('the review panel is closed after Play and after Esc, the tour\'s Next is the one filled button, and "review next file" opens the next file\'s diff (map chrome C)', async ({ page }) => {
    const v = await visit(page);
    await play(v);
    const bg = (sel: string) => page.locator(sel).evaluate((e) => getComputedStyle(e).backgroundColor);
    const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
    // after Play: the tour's card, and nothing over the star; the call to action is an outline while the card shows
    await expect(page.locator('#panel')).toBeHidden();
    await expect(page.locator('#uncharted')).toHaveClass(/touring/);
    expect(await bg('#review-next'), 'outlined during the tour').toBe(rgb(UI_COLOURS.space));
    expect(await bg('#tour [data-key="next"]'), 'the tour\'s Next, filled').toBe(rgb(UI_COLOURS.accent));
    const fog = baked<FogView>('/api/fog')!, layout = bakedLayout();
    const t = fog.planets.reduce((a, p) => ({ fogged: a.fogged + p.fogged, total: a.total + p.total }), { fogged: fog.star.fogged, total: fog.star.total });
    await expect(page.locator('#review-open')).toContainText(`${t.fogged} of ${t.total} files under cloud`); // the view's own fog, said
    await page.keyboard.press('Escape');
    await expect(page.locator('#tour')).toBeHidden();
    await expect(page.locator('#panel'), 'still closed once the tour is skipped').toBeHidden();
    await expect(page.locator('#uncharted')).not.toHaveClass(/touring/);
    expect(await bg('#review-next'), 'filled once the card is gone').toBe(rgb(UI_COLOURS.accent));
    await page.locator('#view').press('Escape'); // free flight on the star again: it stays closed
    await expect(page.locator('#panel')).toBeHidden();
    // "review next file": the next file to read (next-file.ts, from the same fog), on its body, its diff open
    const next = nextFile(fog, systemModel(layout), null)!;
    expect(next.state, 'the showcase has a fogged file to read first').toBe('fogged');
    await page.locator('#review-next').click();
    const panel = page.locator('#panel');
    await expect(panel).toBeVisible();
    await expect(panel.locator('h2 .sr')).toHaveText(next.home === null ? 'the star: root files and unmatched tests' : layout.planets.find((p) => p.dirId === next.home)!.path);
    await expect(panel.locator('pre.diff')).toBeVisible();
    // the diff is that file's: the card's title names it (its full path is the title's name). Not #status: opening a
    // whole diff marks it read, and the fog change that brings ("charted 1 file") can replace the diff's line there.
    await expect(panel.locator('h3 .sr')).toHaveText(next.path!);
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('the first-run tour after Play walks every card by keyboard, each inside the window and over no control, panel or the badge (O8)', async ({ page }) => {
    const v = await visit(page);
    await play(v);
    const box = (sel: string) => page.evaluate((q) => {
      const e = document.querySelector<HTMLElement>(q);
      if (!e || e.hidden || e.closest('[hidden]')) return null;
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
    }, sel);
    const clear = async () => {
      const c = await box('#tour');
      if (!c) return ['no card'];
      const win = page.viewportSize()!;
      const out = c.x < 0 || c.y < 0 || c.x + c.w > win.width || c.y + c.h > win.height ? ['outside the window'] : [];
      for (const sel of ['#settings-open', '#tree-toggle', '#help-toggle', '#uncharted', '#counts', '#demo-badge', '#panel', '#drone-panel', '#crew-panel', '#debris-panel']) {
        const b = await box(sel);
        if (b && Math.min(c.x + c.w, b.x + b.w) > Math.max(c.x, b.x) && Math.min(c.y + c.h, b.y + b.h) > Math.max(c.y, b.y)) out.push(`covers ${sel}`);
      }
      return out;
    };
    const titles: string[] = [];
    for (let i = 0; i < 10; i++) {
      const t = (await page.locator('#tour-title').textContent()) ?? '';
      titles.push(t);
      await expect.poll(clear, { message: t, timeout: 30_000 }).toEqual([]);
      await expect(page.locator('#tour [data-key="next"]')).toBeFocused();
      const last = (await page.locator('#tour [data-key="next"]').getAttribute('data-text')) === 'finish';
      await page.keyboard.press('Enter');
      if (last) break;
      await expect(page.locator('#tour-title')).not.toHaveText(t, { timeout: 30_000 }); // a few drawn frames on a loaded machine
    }
    expect(titles).toEqual(['welcome aboard, captain', 'unknown fog', 'drones', 'the crew', 'space debris', 'clearing the fog', 'start here']);
    await expect(page.locator('#tour')).toBeHidden();
    await expect(page.locator('#view')).toBeFocused();
    // the visit's "seen" is in memory: nothing was sent, and a new visit shows it again
    expect(v.requests.filter((q) => q.method !== 'GET' || !q.path.startsWith(DEFAULT_BASE))).toEqual([]);
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
    await page.reload();
    await play(v);
  });

  test('focusing a planet shows its name and file count (the monitor\'s journey)', async ({ page }) => {
    const v = await visit(page);
    await play(v);
    await page.keyboard.press('Escape'); // the tour
    await page.locator('#view').press(']');
    const p = bakedLayout().planets[0]!;
    const n = p.surface.settlements.length;
    await expect(page.locator('#summary')).toContainText(`${p.path}.`);
    await expect(page.locator('#summary')).toContainText(`${n} ${n === 1 ? 'file' : 'files'} on the surface`);
    await expect(page.locator('#status')).toContainText(`focused ${p.path}`);
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('reviewing a file charts it: the fog over its planet thins, and a note becomes a beacon, all in the page', async ({ page }) => {
    const r = reviewable();
    test.skip(r === null, 'the dataset has no planet with an unseen file and its diff');
    const v = await visit(page);
    await play(v);
    await page.keyboard.press('Escape'); // the tour
    const files = (n: number) => `${n} ${n === 1 ? 'file' : 'files'}`;
    const fogLine = (fogged: number, haze: number) => `uncharted: ${fogged} of ${files(r!.counts.total)}; ${haze} misted (read)`;
    for (let i = 0; i <= r!.index; i++) await page.locator('#view').press(']');
    await expect(page.locator('#status')).toContainText(`focused ${r!.path}`);
    await expect(page.locator('#summary')).toContainText(fogLine(r!.counts.fogged, r!.counts.haze));
    // the review panel lists the planet's unseen files; opening one shows its diff and marks it read
    const panel = page.locator('#panel');
    await panel.locator(`button[data-key="file:${r!.file.fileId}"]`).click();
    await expect(panel.locator('pre.diff')).toBeVisible();
    await expect(page.locator('#summary')).toContainText(fogLine(r!.counts.fogged - 1, r!.counts.haze + 1));
    // Chart with a captain's log note: the note is left as a beacon
    await panel.locator('input[data-key="note"]').fill('the entry point');
    await panel.locator('button[data-key="chart"]').click();
    await expect(page.locator('#status')).toContainText(`left a beacon: the entry point`);
    await expect(panel.locator(`button[data-key="file:${r!.file.fileId}"]`)).toHaveCount(0);
    // Nothing was sent: every request was a GET of the site's own files
    expect(v.requests.filter((q) => q.method !== 'GET' || !q.path.startsWith(DEFAULT_BASE))).toEqual([]);
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
    // and a reload starts from the dataset again
    await page.reload();
    await play(v);
    await page.keyboard.press('Escape'); // the tour, again: a reload starts the visit over
    for (let i = 0; i <= r!.index; i++) await page.locator('#view').press(']');
    await expect(page.locator('#summary')).toContainText(fogLine(r!.counts.fogged, r!.counts.haze));
  });

  test('a file\'s connections from the directory view: what imports it, what it imports, and a row followed and back (#212)', async ({ page }) => {
    const imports = baked<ImportView>('/api/imports');
    // the file most imported that imports something too: every column has rows
    const ins = (id: string) => imports?.links.filter((l) => l.to === id) ?? [];
    const outs = (id: string) => imports?.links.filter((l) => l.from === id) ?? [];
    const file = imports?.files.filter((f) => ins(f.fileId).length > 0 && outs(f.fileId).length > 0)
      .sort((a, b) => ins(b.fileId).length - ins(a.fileId).length || (a.path < b.path ? -1 : 1))[0];
    test.skip(!imports || !file, 'the dataset has no import view with a file both imported and importing');
    const name = (id: string) => { const p = imports!.files.find((f) => f.fileId === id)!.path; return p.slice(p.lastIndexOf('/') + 1); };
    const v = await visit(page);
    await play(v);
    await page.keyboard.press('Escape'); // the legend
    await page.click('#tree-toggle');
    const parts = file!.path.split('/');
    for (const [i, dir] of parts.slice(0, -1).entries()) {
      await page.locator(`#tree .row.dir[aria-level="${i + 1}"]`, { has: page.locator('.name', { hasText: new RegExp(`^${dir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/$`) }) }).click();
    }
    const row = page.locator(`#tree .row.file[aria-level="${parts.length}"]`, { has: page.locator('.name', { hasText: parts.at(-1)! }) }).first();
    await row.click();
    await row.focus();
    await page.keyboard.press('c');
    const col = (c: string) => page.locator(`#connections .col.${c}`);
    await expect(col('file')).toContainText(file!.path);
    for (const l of ins(file!.fileId).slice(0, 8)) await expect(col('in')).toContainText(name(l.from));
    for (const l of outs(file!.fileId)) await expect(col('out')).toContainText(name(l.to));
    // Enter follows the first in row; Backspace comes back; Escape closes it and brings the tree back
    await page.keyboard.press('Enter');
    await expect(col('file')).not.toContainText(file!.path);
    await expect(page.locator('#connections .trail')).toBeVisible();
    await page.keyboard.press('Backspace');
    await expect(col('file')).toContainText(file!.path);
    await page.keyboard.press('Escape');
    await expect(page.locator('#connections')).toBeHidden();
    await expect(page.locator('#tree')).toBeVisible();
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('traces the recorded call chain from a diff: where the flow goes next, found in the directory view, the chain drawn (#204)', async ({ page }) => {
    const chain = readdirSync(join(SITE, 'data')).find((f) => /^showcase\.chain\..*\.json$/.test(f));
    test.skip(!chain, 'the dataset has no recorded chain');
    const rec = JSON.parse(readFileSync(join(SITE, 'data', chain!), 'utf8')) as DemoChain;
    const layout = bakedLayout();
    const index = layout.planets.findIndex((p) => p.dirId === rec.files[0]!.home);
    test.skip(index < 0 || !baked(`/api/diff?fileId=${rec.fileId}`), 'the chain\'s start has no planet or baked diff');
    const v = await visit(page);
    await play(v);
    await page.keyboard.press('Escape'); // the legend
    for (let i = 0; i <= index; i++) await page.locator('#view').press(']');
    const panel = page.locator('#panel');
    await panel.locator(`button[data-key="file:${rec.fileId}"]`).click();
    await panel.locator('details.card-more > summary').click(); // behind the card's details row (the panels redesign)
    await panel.locator('button[data-key="chain"]').click();
    const box = page.locator('#chain');
    await expect(box).toContainText(`The flow is at ${rec.chain.start.symbol} in ${rec.path}.`, { timeout: 15_000 });
    await expect(box.locator('.card-kick .tag')).toHaveText('recorded'); // the public demo says it's a recorded chain (Qodo 1ccece1b)
    // the next hop's file, opened in the directory view, answers it
    const next = rec.chain.hops[0]!.path.split('/');
    await page.click('#tree-toggle');
    for (const [i, dir] of next.slice(0, -1).entries()) {
      await page.locator(`#tree .row.dir[aria-level="${i + 1}"]`, { has: page.locator('.name', { hasText: new RegExp(`^${dir}/$`) }) }).click();
    }
    await page.locator(`#tree .row.file[aria-level="${next.length}"]`, { has: page.locator('.name', { hasText: next.at(-1)! }) }).first().click();
    await expect(box).toContainText('Right.');
    await expect(box).toContainText(`${rec.chain.hops[0]!.symbol}`);
    await expect(box).toContainText(`Hop 2 of ${rec.chain.hops.length}`);
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test("clicking a piece of debris opens its panel: its branch, its kind and the commands to copy, none of them run (R13)", async ({ page }) => {
    test.skip(baked<DebrisView>('/api/debris') === null, 'the dataset has no debris');
    await page.emulateMedia({ reducedMotion: 'reduce' }); // the view's clock holds at frame 0 and focus cuts
    const v = await visit(page);
    await play(v);
    await page.keyboard.press('Escape'); // the tour
    await expect(page.locator('#debris-hud')).toContainText('debris: ');
    await expect(page.locator('#crew-hud')).toContainText('crew:'); // the ship is drawn, so Home framed it
    const box = (await page.locator('#view').boundingBox())!;
    const t = debrisTarget(box.width, box.height);
    expect(t, 'a piece of debris in clear view at some planet\'s focus').not.toBeNull();
    for (let i = 0; i <= t!.index; i++) await page.locator('#view').press(']');
    await expect(page.locator('#status')).toContainText(`focused ${bakedLayout().planets[t!.index]!.path}`);
    await page.locator('#view').click({ position: { x: t!.x, y: t!.y } });
    const panel = page.locator('#debris-panel');
    await expect(panel).toBeVisible();
    const d = baked<DebrisDetail>(`/api/debris-detail?id=${t!.id}`)!;
    await expect(panel).toContainText(d.name ?? 'a detached worktree');
    for (const command of [d.cleanup, d.inspect]) if (command) await expect(panel.locator('code', { hasText: command })).toHaveCount(1);
    await expect(panel).toContainText('Commet never runs a command');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    // nothing was sent: the panel's answer is the site's own baked file
    expect(v.requests.filter((q) => q.method !== 'GET' || !q.path.startsWith(DEFAULT_BASE))).toEqual([]);
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('a fog file that fails to load still plays: the still and the live view draw it all fogged, and say so (Qodo PR249 b8b8d925)', async ({ page }) => {
    const manifest = JSON.parse(readFileSync(join(SITE, 'data/manifest.json'), 'utf8')) as { routes: Record<string, string> };
    const v = await visit(page, { missing: [`data/${manifest.routes['/api/fog']!}`] });
    await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
    await expect(page.locator('#error')).toBeHidden();
    await play(v);
    await expect(page.locator('#status')).toContainText('fog view unavailable');
    await page.keyboard.press('Escape');
    notBlank(await shot(page));
  });

  test('a display change while the legend is open keeps its keyboard focus, so Escape still closes it (Qodo PR249 f215e7b5)', async ({ page }) => {
    const v = await visit(page);
    await play(v);
    await page.keyboard.press('Escape'); // the tour
    await page.locator('#help-toggle').click(); // the one help entry point (map chrome C merged the badge's legend button into it)
    const legend = page.locator('#help-panel');
    const close = legend.locator('[data-key="close"]');
    await expect(close).toBeFocused();
    // browser zoom changes the device pixel ratio, which redraws the legend's pictures
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 360, deviceScaleFactor: 2, mobile: false }); // as a 200% zoom does
    await expect.poll(() => page.evaluate(() => devicePixelRatio)).toBe(2);
    await expect.poll(() => legend.locator('canvas.icon').first().evaluate((c) => (c as HTMLCanvasElement).width)).toBe(2 * 13 * 2); // rebuilt at the new ratio
    await expect(close).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(legend).toBeHidden();
    await expect(page.locator('#view')).toBeFocused();
    expect(v.errors).toEqual([]);
  });
});

