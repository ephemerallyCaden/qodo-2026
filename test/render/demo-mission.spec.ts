// #203 in the public demo (bridge §10): a mission on a showcase file from its recorded pool, run by the
// same engine in the page and labelled "recorded". The built site in dist/demo (global-setup.ts builds
// it), served from disk by request interception; nothing reaches any other origin, and nothing is posted.
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type { DemoDrill } from '../../src/core/contract/drill.js';
import type { DemoQuiz } from '../../src/core/contract/quiz.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import type { FogView } from '../../src/core/contract/fog.js';
import { DEFAULT_BASE, DEMO_DIST, ROOT } from '../../web/demo/site.js';
import { seedPixelFont } from './demo-font.js';
import { openReview } from './harness.js';

const ORIGIN = 'http://demo.commet.test';
const SITE = join(ROOT, DEMO_DIST);
const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

const manifest = () => JSON.parse(readFileSync(join(SITE, 'data/manifest.json'), 'utf8')) as { routes: Record<string, string> };
const baked = <T>(route: string): T => JSON.parse(readFileSync(join(SITE, 'data', manifest().routes[route]!), 'utf8')) as T;

async function visit(page: Page): Promise<{ posts: string[]; offsite: string[]; errors: string[] }> {
  const v = { posts: [] as string[], offsite: [] as string[], errors: [] as string[] };
  page.on('pageerror', (e) => v.errors.push(e.message));
  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== ORIGIN) { v.offsite.push(url.origin); return route.abort('blockedbyclient'); }
    if (req.method() !== 'GET') v.posts.push(url.pathname);
    const rel = decodeURIComponent(url.pathname.slice(DEFAULT_BASE.length)) || 'index.html';
    const file = resolve(SITE, rel);
    if (!url.pathname.startsWith(DEFAULT_BASE) || !file.startsWith(SITE + sep) || !existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ contentType: MIME[extname(file)] ?? 'application/octet-stream', body: readFileSync(file) });
  });
  await seedPixelFont(page); // the demo starts in plain (demo-font.ts); this spec was written in pixel
  await page.goto(`${ORIGIN}${DEFAULT_BASE}`);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('#demo-title')).toBeHidden();
  await expect(page.locator('#summary')).toContainText('planets:', { timeout: 60_000 });
  // The first-run tour (onboarding O8, #280) opens after Play and makes the map inert while a card is open, so
  // a key pressed before it opens is lost and one pressed while it is open never reaches the map. Wait for it,
  // skip it with Escape, and see it gone before driving the map (as test/render/demo.spec.ts and the monitor's journey do).
  await expect(page.locator('#tour')).toBeVisible({ timeout: 60_000 }); // once the drones, crew and debris are in
  await page.keyboard.press('Escape');
  await expect(page.locator('#tour')).toBeHidden();
  return v;
}

test.describe('#203 the demo\'s recorded missions', () => {
  test('a planet\'s mission runs on its recorded pool, says "recorded", and clears the file in the page', async ({ page }) => {
    // Bounded work (Play, SwiftShader's shader compile, then 3–5 answers): 1.1 min unloaded, near the 120 s cap while local gates run under heavy load (CI out).
    test.slow();
    const quizzes = Object.keys(manifest().routes).filter((r) => r.startsWith('/api/quiz/start?'));
    test.skip(quizzes.length === 0, 'the dataset has no recorded quiz');
    const layout = baked<LayoutV1>('/api/layout');
    const fog = baked<FogView>('/api/fog');
    // The planet whose mission lands on a recorded file: its foggiest drawn file, as the panel picks it.
    const recs = quizzes.map((r) => baked<DemoQuiz>(r));
    const rec = recs.find((q) => q.path === 'src/sync/queue.ts') ?? recs[0]!; // src/sync's start-here top (#210)
    const index = layout.planets.findIndex((p) => rec.path.startsWith(`${p.path}/`));
    expect(index).toBeGreaterThanOrEqual(0);
    const planet = layout.planets[index]!;
    const before = fog.planets.find((p) => p.dirId === planet.dirId)!;
    const v = await visit(page);
    for (let i = 0; i <= index; i++) await page.locator('#view').press(']');
    await expect(page.locator('#status')).toContainText(`focused ${planet.path}`);
    await page.click('#panel button[data-key="mission"]');
    await page.waitForSelector('#mission .prompt');
    expect(await page.$eval('#mission h2', (h) => h.textContent)).toBe(`Mission: chart ${rec.path}`);
    await expect(page.locator('#mission .tag')).toHaveText('recorded');
    for (let n = 0; n < 5 && !(await page.$('#mission .win')); n++) {
      const prompt = await page.$eval('#mission .prompt', (p) => p.textContent ?? '');
      const q = rec.questions.find((x) => x.prompt === prompt)!;
      expect(q, prompt).toBeTruthy();
      if (q.kind === 'choice') { await page.click(`#mission button[data-key="choice:${q.answer}"]`); await page.click('#mission button[data-key="answer"]'); } // picked, then ANSWER (the panels redesign)
      else {
        await page.waitForSelector(`#mission .line[data-line="${q.cite.startLine}"]`);
        await page.click(`#mission .line[data-line="${q.cite.startLine}"]`);
      }
      await expect(page.locator('#mission .verdict')).toHaveText('Right.');
      await expect(page.locator('#mission .cite .lines')).toContainText(rec.lines[q.cite.startLine - 1]!.trim());
      await page.click('#mission button[data-key="continue"]');
    }
    await expect(page.locator('#mission .win')).toHaveText(`Fog cleared over ${rec.path}`);
    // The planet's fog line counts it clear now, in the page only.
    await page.click('#mission button[data-key="done"]');
    await expect(page.locator('#summary')).toContainText(`${before.clear + 1} clear (understood)`);
    expect(v.posts).toEqual([]);
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('a file with no recording says so in one line, and its one action starts a mission on a file that has one', async ({ page }) => {
    const quizzes = Object.keys(manifest().routes).filter((r) => r.startsWith('/api/quiz/start?'));
    test.skip(quizzes.length === 0, 'the dataset has no recorded quiz');
    const recorded = new Set(quizzes.map((r) => baked<DemoQuiz>(r).path));
    const layout = baked<LayoutV1>('/api/layout');
    const index = layout.planets.findIndex((p) => ![...recorded].some((r) => r.startsWith(`${p.path}/`)) && baked<FogView>('/api/fog').planets.find((c) => c.dirId === p.dirId)!.fogged > 0);
    test.skip(index < 0, 'every fogged planet has a recording');
    await visit(page);
    for (let i = 0; i <= index; i++) await page.locator('#view').press(']');
    await page.click('#panel button[data-key="mission"]');
    // the panels redesign: one short line, and the next file with questions as the card's one action
    await expect(page.locator('#mission')).toContainText('This demo has questions for a few files only.');
    await page.click('#mission button[data-key="next-file"]');
    await page.waitForSelector('#mission .prompt');
    expect(recorded.has((await page.$eval('#mission h2', (h) => h.textContent ?? '')).replace(/^Mission: chart /, ''))).toBe(true);
  });
});

test.describe('#206 the demo\'s recorded incident drill', () => {
  test('a drill on its recorded bug: says "recorded", planet then file then line, the diff, the file cleared in the page', async ({ page }) => {
    const route = Object.keys(manifest().routes).find((r) => r.startsWith('/api/drill/start?'));
    test.skip(route === undefined, 'the dataset has no recorded drill');
    const rec = baked<DemoDrill>(route!);
    const layout = baked<LayoutV1>('/api/layout');
    const index = layout.planets.findIndex((p) => rec.path.startsWith(`${p.path}/`));
    const v = await visit(page);
    await openReview(page); // map chrome C: the review card starts closed; the corner HUD's count opens it on the star
    if (!(await page.$('#panel details.card-more[open]'))) await page.click('#panel details.card-more > summary'); // behind the card's details row
    await page.click('#panel button[data-key="drill"]');
    await page.waitForSelector('#drill .prompt');
    await expect(page.locator('#drill .tag')).toHaveText('recorded');
    await expect(page.locator('#drill .prompt')).toHaveText(`Incident: ${rec.drill.symptom}`);
    if (index >= 0) {
      await page.focus('#view');
      for (let i = 0; i <= index; i++) await page.keyboard.press(']');
      await expect(page.locator('#drill button[data-key="here"]')).toHaveText(`it's on ${layout.planets[index]!.path}`);
    }
    await page.click('#drill button[data-key="here"]');
    await page.click(`#drill button[data-key="file:${rec.fileId}"]`);
    await page.click(`#drill .line[data-line="${rec.drill.bug.startLine}"]`);
    await expect(page.locator('#drill .win')).toHaveText(`Bug found in ${rec.path}. Fog cleared over it.`);
    await expect(page.locator('#drill .diff .add')).toContainText(rec.drill.patch.lines[0]!.trim());
    await expect(page.locator('#drill .diff .ctx')).toHaveCount(rec.lines.length - (rec.drill.patch.endLine - rec.drill.patch.startLine + 1)); // the real file around it
    expect(v.posts).toEqual([]);
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });
});
