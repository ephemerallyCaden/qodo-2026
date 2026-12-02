// A teammate's AI summary in live mode at 1280x720 (#208 AC 3): the built view (dist/web) served by the real
// server over the crew fixture repo, with the real summary reader and a fake agent (no agent runs in a test).
// From the start view, a teammate's porthole opens their panel; it offers the button and asks for nothing
// until it's pressed; pressing it shows the wait line, then the agent's bullets as plain text and the range
// footer, all inside the docked panel and the window, with the planets and files still below. The first press
// opens the one-time opt-in card (#202); nothing is asked of the agent until "Turn on". The captain's own panel
// has no summary. Reduced motion, so the view's clock holds at frame 0.
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { AgentConsent, AgentStatus, SummaryInput, SummaryOutcome } from '../../src/core/contract/agent.js';
import { WEB_DIST } from '../../src/core/contract/api.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { applyChart, readFog } from '../../src/state/chart.js';
import { readCrew, readCrewDetail } from '../../src/state/crew.js';
import { readTeammateSummary } from '../../src/state/teammate-summary.js';
import { project, startPose } from '../../web/src/camera/pose.js';
import { placeShip, portholes, shipCorners } from '../../web/src/crew/place.js';
import { SUMMARY_BUTTON, SUMMARY_WAIT } from '../../web/src/crew/summary.js';
import { systemModel } from '../../web/src/model/system.js';
import { buildShip } from '../../web/src/render/ship-spec.js';
import { cli } from '../fixtures/cli.js';
import { buildCrewRepo } from '../fixtures/crew/repo.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const W = 1280, H = 720;
const BULLETS = [
  'Changed the menu in `ui/menu.ts` to shorter labels for each entry and one more line.',
  'Added a second menu line to `ui/menu.ts` and a matching panel tweak beside it.',
  'Changed the panel layout in `ui/panel.ts` so the menu sits above the close button.',
];
const servers: CommetServer[] = [];
test.afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
test.afterAll(() => removeTempDirs());

/** The crew fixture, scanned and served with the real summary reader over a fake agent that waits for `release`. */
async function serve(): Promise<{ server: CommetServer; layout: LayoutV1; asked: SummaryInput[]; release: () => void }> {
  const { dir } = await buildCrewRepo(realTempDir('commet-crew-summary-'));
  expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
  const asked: SummaryInput[] = [];
  let release = () => {};
  const gate = new Promise<void>((r) => { release = r; });
  const ask = async (input: SummaryInput): Promise<SummaryOutcome> => {
    asked.push(input);
    await gate;
    return { ok: true, bullets: BULLETS, range: input.range, cached: false, model: 'haiku' };
  };
  // AI starts unasked in this repo; the card's answer is what the status says next
  let consent: AgentStatus['consent'] = 'unasked';
  const status = (): AgentStatus => ({ ok: true, consent, available: consent === 'granted', ...(consent === 'granted' ? {} : { reason: consent }), capLeft: 40, dailyCap: 40, model: 'haiku', recorded: false });
  const server = await startServer({
    stateDir: join(dir, '.git', 'commet'), webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => readFog(dir), chart: (a) => applyChart(dir, a), crew: () => readCrew(dir), crewDetail: (q) => readCrewDetail(dir, q),
    summary: (b) => readTeammateSummary(dir, b, ask),
    agent: { status: async () => status(), consent: async (c: AgentConsent) => { consent = c; return status(); } },
  });
  servers.push(server);
  return { server, layout: JSON.parse(readFileSync(join(dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1, asked, release };
}

function seatAt(layout: LayoutV1, aboard: number, seat: number): { x: number; y: number } {
  const model = systemModel(layout), spec = buildShip(aboard);
  const hole = portholes(spec, placeShip(model, 0), 0)[seat]!;
  const p = project(startPose(model, shipCorners(model, spec)), hole.centre)!;
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
}

const panelText = (page: Page) => page.$eval('#crew-panel', (e) => ((e as HTMLElement).hidden ? null : e.textContent));
type Box = { x: number; y: number; w: number; h: number };
const boxOf = (page: Page, sel: string) => page.$$eval(sel, (es) => es.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }));
const inside = (a: Box, b: Box) => a.x >= b.x - 0.5 && a.y >= b.y - 0.5 && a.x + a.w <= b.x + b.w + 0.5 && a.y + a.h <= b.y + b.h + 0.5;

test("a teammate's panel summarises their recent work on demand, inside the panel at 1280x720", async ({ page }) => {
  const { server, layout, asked, release } = await serve();
  await page.setViewportSize({ width: W, height: H });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(server.url);
  await expect.poll(() => page.$eval('#crew-hud', (e) => e.textContent ?? ''), { timeout: 15_000 }).toBe('crew: 6 aboard, 2 bot or agent authors left out');

  // the captain's own panel: no summary
  const top = seatAt(layout, 6, 0);
  await page.mouse.click(top.x, top.y);
  await expect.poll(() => panelText(page), { timeout: 10_000 }).toContain('planets touched');
  expect(await panelText(page)).not.toContain(SUMMARY_BUTTON);
  await page.keyboard.press('Escape');
  await expect.poll(() => panelText(page)).toBeNull();

  // a teammate (seat 1: Bram Tiller): the button, and nothing asked until it's pressed
  const mate = seatAt(layout, 6, 1);
  await page.mouse.click(mate.x, mate.y);
  await expect.poll(() => panelText(page), { timeout: 10_000 }).toContain('files touched');
  expect(await panelText(page)).toContain(SUMMARY_BUTTON);
  expect(asked).toEqual([]);
  await page.click('#crew-panel button.summarise');
  // the one-time opt-in first: nothing is asked of the agent until it's turned on
  await page.waitForSelector('.agent-consent[role="dialog"]', { timeout: 10_000 });
  expect(await panelText(page)).not.toContain(SUMMARY_WAIT); // no wait line under the card
  expect(asked).toEqual([]);
  await page.click('.agent-consent button.yes');
  await expect.poll(() => panelText(page), { timeout: 10_000 }).toContain(SUMMARY_WAIT);
  await expect.poll(() => asked.length, { timeout: 10_000 }).toBe(1);
  expect(asked[0]!.rendered).toContain('=== ui/menu.ts');
  expect(asked[0]!.rendered).not.toContain('Bram');
  release();
  await expect.poll(() => page.$$eval('#crew-panel ul.bullets li', (es) => es.map((e) => e.textContent)), { timeout: 10_000 }).toEqual(BULLETS);
  const text = (await panelText(page))!;
  expect(text).toMatch(/summary by your agent · covers [0-9a-f]{7}…[0-9a-f]{7}/);
  expect(text).toContain('files touched'); // the planets and files are still there, below
  expect(text).not.toMatch(/\d+ commits/); // the range, never a count of their commits (Rule 6)

  // everything shown is inside the window, and the bullets inside the panel's own box
  const [panel] = await boxOf(page, '#crew-panel');
  expect(inside(panel!, { x: 0, y: 0, w: W, h: H })).toBe(true);
  const scroller = (await boxOf(page, '#crew-panel .detail'))[0]!;
  for (const li of await boxOf(page, '#crew-panel ul.bullets li')) {
    expect(li.w).toBeGreaterThan(0);
    expect(inside(li, scroller), JSON.stringify({ li, scroller })).toBe(true);
  }
  await expect.poll(() => page.$eval('#status', (e) => e.textContent ?? '')).toBe('summary ready: 3 points');
  expect(errors).toEqual([]);
});
