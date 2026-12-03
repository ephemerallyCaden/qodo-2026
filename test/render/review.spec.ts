// #75 (R5): the live review panel in the built view (dist/web, global-setup.ts), against a real
// `startServer` on a temp repo. Not a render check: it drives the panel's keyboard and request
// ordering, which only a browser can (Vitest has no DOM). The server's own routes are covered in
// test/server/diff.test.ts. Each test gets its own repo and server, with hooks to delay or replace
// a route's answer.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { DIFF_LIMITS, WEB_DIST, type ChartResult, type DiffQuery, type DiffResult } from '../../src/core/contract/api.js';
import type { BeaconAction, BeaconResult } from '../../src/core/contract/beacons.js';
import { DETAIL_BUCKETS, type DroneDetailQuery, type DroneDetailResult, type DroneView } from '../../src/core/contract/drones.js';
import type { ChartAction, FogView } from '../../src/core/contract/fog.js';
import { fileIdOf } from '../../src/core/fog/index.js';
import type { LayoutV1 } from '../../src/core/contract/layout.js';
import type { DirId } from '../../src/core/snapshot/types.js';
import { fovOf, project, projectedRadius, startPose, type OrbitPose } from '../../web/src/camera/pose.js';
import { DRONE_PICK_RADIUS, placeDrone } from '../../web/src/drones/place.js';
import { rasterText, textWidth } from '../../web/src/labels/font.js';
import { fontScale, lineHeight } from '../../web/src/labels/overlay.js';
import { placeLabels } from '../../web/src/labels/place.js';
import { CORONA } from '../../web/src/model/star.js';
import { planetCentre, systemModel, type SystemModel } from '../../web/src/model/system.js';
import { PREFS_KEY } from '../../web/src/ui/prefs.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { applyBeacon, readBeacons } from '../../src/state/beacons.js';
import { applyChart, readFog } from '../../src/state/chart.js';
import { readCoChange } from '../../src/state/cochange.js';
import { readDiff, readUnseen } from '../../src/state/diff.js';
import { cli } from '../fixtures/cli.js';
import { droneView, session } from '../fixtures/drones.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';
import { dialog, openSettings } from './settings-helpers.js';
import { openReview } from './harness.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const STAR = 'the star: root files and unmatched tests';

interface Hooks {
  fog?: () => Promise<FogView>;
  diff?: (q: DiffQuery, s: AbortSignal) => Promise<DiffResult>;
  chart?: (a: ChartAction) => Promise<ChartResult>;
  beacon?: (a: BeaconAction) => Promise<BeaconResult>;
  /** #169: the drone view and a session's detail, when the fixture was made with `drones: true`. */
  drones?: () => Promise<DroneView>;
  droneDetail?: (q: DroneDetailQuery) => Promise<DroneDetailResult>;
}
interface Fixture { dir: string; server: CommetServer; hooks: Hooks; posted: BeaconAction[]; commit(at: string, change: () => void): void; scan(): Promise<void> }

const servers: CommetServer[] = [];
test.afterEach(async () => {
  for (const s of servers.splice(0)) await s.close();
});
test.afterAll(() => removeTempDirs());

/** A repo with planets aa (two files) and bb (one), and a README on the star, all fogged; scanned and served. No drone route unless `drones`. */
async function fixture(opts: { drones?: boolean } = {}): Promise<Fixture> {
  const dir = realTempDir('commet-review-');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']]) git('config', k!, v!);
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  const commit = (at: string, change: () => void) => {
    change();
    git('add', '-A');
    execFileSync('git', ['commit', '-q', '-m', at], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at } });
  };
  // No session logs: every commit is unknown, so every file is fogged.
  const scan = async () => {
    expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
  };
  commit('2026-10-10T09:00:00Z', () => {
    for (const [path, text] of [['aa/one.ts', 'one\n'], ['aa/two.ts', 'two\n'], ['bb/three.ts', 'three\n'], ['README.md', '# r\n']]) write(path!, text!);
  });
  await scan();
  const hooks: Hooks = {};
  const posted: BeaconAction[] = [];
  const server = await startServer({
    stateDir: join(dir, '.git', 'commet'), webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => (hooks.fog ?? (() => readFog(dir)))(), unseen: (q) => readUnseen(dir, q),
    diff: (q, s) => (hooks.diff ?? ((x, y) => readDiff(dir, x, y)))(q, s),
    chart: (a) => (hooks.chart ?? ((x) => applyChart(dir, x)))(a),
    // #79: beacons through the real state module; `beacon` records every note the page sends.
    beacons: () => readBeacons(dir), beacon: (a) => { posted.push(a); return (hooks.beacon ?? ((x) => applyBeacon(dir, x)))(a); },
    cochange: () => readCoChange(dir), // #211, as `commet open` serves it
    ...(opts.drones ? {
      drones: () => (hooks.drones ?? (() => Promise.reject(new Error('no drone view set'))))(),
      droneDetail: (q: DroneDetailQuery) => (hooks.droneDetail ?? (() => Promise.reject(new Error('no drone detail set'))))(q),
    } : {}),
  });
  servers.push(server);
  return { dir, server, hooks, posted, commit, scan };
}

/** New layout.json bytes with the same layout: the server announces it and the view reloads layout and fog. */
const touchLayout = (f: Fixture) => appendFileSync(join(f.dir, '.git', 'commet', 'layout.json'), '\n');
const later = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** A promise and the function that settles it. */
function gate(): { wait: Promise<void>; open: () => void } {
  let open = () => {};
  const wait = new Promise<void>((resolve) => { open = resolve; });
  return { wait, open };
}

/** The panels redesign: the review card keeps its baseline, start-here list, drill, connections and chain behind one "details" row. */
const openMore = async (page: Page) => { if (!(await page.$('#panel details.card-more[open]'))) await page.click('#panel details.card-more > summary'); };
const heading = (page: Page) => page.$eval('#panel h2 .sr', (h) => h.textContent);
const listed = (page: Page) => page.$$eval('#panel li button .sr', (xs) => xs.map((x) => (x.textContent ?? '').split(',')[0]));
const has = async (page: Page, key: string) => (await page.$(`#panel button[data-key="${key}"]`)) !== null;
const activeInPanel = (page: Page) => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null;
  return a?.closest('#panel') ? `${a.tagName}:${a.dataset['key'] ?? ''}` : `outside:${a?.id ?? a?.tagName ?? ''}`;
});

/** Opens the view, turns down the baseline offer (unless `keepOffer`), and focuses planet `name` with the bracket keys. */
async function open(page: Page, f: Fixture, name: string, keepOffer = false): Promise<void> {
  await page.goto(f.server.url);
  await openReview(page); // map chrome C: the review panel starts closed; the corner HUD's count opens it
  await page.waitForSelector('#panel:not([hidden]) li button');
  if (!keepOffer) { await openMore(page); await page.click('#panel button[data-key="dismiss"]'); }
  await page.focus('#view');
  for (let i = 0; i < 4 && (await heading(page)) !== name; i++) {
    await page.keyboard.press(']');
    await expect.poll(() => heading(page)).not.toBe(STAR);
  }
  await expect.poll(() => heading(page)).toBe(name);
  await page.waitForSelector('#panel li button');
}

const openFile = async (page: Page, path: string) => {
  await page.click(`#panel button[data-key="file:${fileIdOf(path)}"]`);
};

/** #170: aa/one.ts grows to 400 lines of over 200 characters, so its diff scrolls both ways. */
async function longDiff(f: Fixture): Promise<void> {
  f.commit('2026-10-10T10:00:00Z', () => writeFileSync(join(f.dir, 'aa/one.ts'), Array.from({ length: 400 }, (_, i) => `// line ${i} ${'='.repeat(200)}\n`).join('')));
  await f.scan();
}
const panelText = (page: Page) => page.$eval('#panel', (p) => p.textContent ?? '');
const diffScroll = (page: Page) => page.$eval('#panel pre.diff', (p) => [p.scrollTop, p.scrollLeft]);
/** #196: the open diff's first line in view (the first whose middle is below the diff's top edge), as its text. */
const firstLine = (page: Page) => page.$eval('#panel pre.diff', (p) => {
  const top = p.getBoundingClientRect().top + p.clientTop;
  const line = [...p.children].find((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2 > top; });
  return line?.textContent?.slice(0, 14) ?? '';
});
/** Scrolls the open diff to where the issue's reader was (scrollTop 1310), and some way right. */
async function scrollDiff(page: Page): Promise<void> {
  await page.$eval('#panel pre.diff', (p) => { p.scrollTop = 1310; p.scrollLeft = 240; });
  // The diff really scrolled, so the checks after a redraw can't pass on a diff too short to move.
  expect(await diffScroll(page)).toEqual([1310, 240]);
}

test.describe('#75 review panel', () => {
  test('a diff still loading for the old planet never opens under the new one (Qodo local r1 #2)', async ({ page }) => {
    const f = await fixture();
    const g = gate();
    f.hooks.diff = async (q, s) => { await g.wait; return readDiff(f.dir, q, s); };
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.focus('#view');
    await page.keyboard.press(']');
    await expect.poll(() => heading(page)).toBe('bb');
    g.open();
    await page.waitForTimeout(500);
    expect(await page.$('#panel pre.diff')).toBeNull();
    expect(await heading(page)).toBe('bb');
    expect(await listed(page)).toEqual(['bb/three.ts']);
  });

  test('Escape from the diff text keeps keyboard focus in the panel (Qodo local r1 #5)', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel pre.diff');
    await page.focus('#panel pre.diff');
    await page.keyboard.press('Escape');
    await expect.poll(() => page.$('#panel pre.diff')).toBeNull();
    expect(await activeInPanel(page)).toMatch(/^BUTTON:file:/);
  });

  test('after a chart the list comes from the server, so a file still unseen stays listed (Qodo local r1 #1)', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    const fog = await readFog(f.dir);
    // The chart "succeeds" without charting aa/one.ts, and a newer fog (aa/two.ts charted for real,
    // which the server announces) lands before its answer, so the answer's own fog loses the ticket race.
    f.hooks.chart = async () => {
      await applyChart(f.dir, { kind: 'chart', fileId: fileIdOf('aa/two.ts'), at: fog.head });
      await later(1500);
      return { ok: true, fog };
    };
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel button[data-key="chart"]');
    await page.click('#panel button[data-key="chart"]');
    await expect.poll(() => listed(page), { timeout: 10_000 }).toEqual(['aa/one.ts']);
  });

  test('flying away from a focused planet returns the panel to the star (Qodo local r1 #4)', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    await page.focus('#view');
    await page.keyboard.down('KeyS');
    await expect.poll(() => heading(page), { timeout: 15_000 }).toBe(STAR);
    await page.keyboard.up('KeyS');
    expect(await listed(page)).toEqual(['README.md']);
  });

  test('a layout reload\'s older fog never replaces a newer chart answer (PR #108 r1 #1)', async ({ page }) => {
    const f = await fixture();
    // aa/one.ts's unseen diff is too long to show whole, so opening it charts nothing (#201 charts only a whole
    // text diff on open): the Chart click below is the first chart, as this race needs, and no open's write runs into the hook.
    f.commit('2026-10-10T10:00:00Z', () => writeFileSync(join(f.dir, 'aa/one.ts'), 'x\n'.repeat(DIFF_LIMITS.lines + 1)));
    await f.scan();
    await open(page, f, 'aa', true);
    expect(await has(page, 'baseline')).toBe(true);
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel button[data-key="chart"]');
    expect(await chartsOnDisk(f)).toEqual([]); // the open charted nothing
    // The reload's fog is read now (nothing charted yet) and held back until the chart's answer is in.
    const g = gate();
    let held = 0;
    f.hooks.fog = async () => {
      const fog = await readFog(f.dir);
      if (held++ === 0) await g.wait;
      return fog;
    };
    touchLayout(f);
    await expect.poll(() => held, { timeout: 10_000 }).toBe(1);
    await page.click('#panel button[data-key="chart"]');
    // A file is charted now, so there is chart state: no first-run offer.
    await expect.poll(() => has(page, 'baseline'), { timeout: 10_000 }).toBe(false);
    g.open();
    await page.waitForTimeout(1000);
    // Without the ticket, the older fog (no chart yet) would bring the offer back.
    expect(await has(page, 'baseline')).toBe(false);
  });

  test('a baseline whose answer loses the ticket race still shows as set (PR #108 r1 #2)', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa', true);
    const before = await readFog(f.dir);
    // The page's read after the write's announcement is answered with the fog from before it, and
    // lands first. Counted from the end of the write: the server's watcher reads the fog once itself
    // (for the event's head) before it announces, so the page's read is the second.
    let after = -1;
    let served = 0;
    f.hooks.fog = async () => {
      if (after < 0 || ++after !== 2) return readFog(f.dir);
      served++;
      return before;
    };
    f.hooks.chart = async (a) => {
      const r = await applyChart(f.dir, a);
      after = 0;
      await expect.poll(() => served, { timeout: 10_000 }).toBe(1);
      await later(500);
      return r;
    };
    await openMore(page);
    await page.click('#panel button[data-key="baseline"]');
    await expect.poll(() => has(page, 'undo'), { timeout: 10_000 }).toBe(true);
    expect(await has(page, 'baseline')).toBe(false);
  });

  test('charting, then opening another planet\'s diff, keeps the newer diff open (PR #108 r1 #5)', async ({ page }) => {
    const f = await fixture();
    f.hooks.chart = async (a) => { await later(1500); return applyChart(f.dir, a); };
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel button[data-key="chart"]');
    await page.click('#panel button[data-key="chart"]');
    await page.focus('#view');
    await page.keyboard.press(']');
    await expect.poll(() => heading(page)).toBe('bb');
    await openFile(page, 'bb/three.ts');
    await page.waitForSelector('#panel pre.diff');
    await page.waitForTimeout(2000);
    expect(await page.$eval('#panel h3 .sr', (h) => h.textContent)).toBe('bb/three.ts');
    expect(await page.$('#panel pre.diff')).not.toBeNull();
  });

  test('a diff still loading while the fog is unavailable never reopens when it returns (PR #108 r1 #6)', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    const g = gate();
    f.hooks.diff = async (q, s) => { await g.wait; return readDiff(f.dir, q, s); };
    await openFile(page, 'aa/one.ts');
    // A new scan lands while the fog read fails: the view keeps no fog of the drawn layout (#64), so none is usable.
    f.hooks.fog = () => Promise.reject(new Error('fog down'));
    f.commit('2026-10-10T10:00:00Z', () => appendFileSync(join(f.dir, 'aa/one.ts'), '// next\n'));
    await f.scan();
    await expect.poll(() => page.$eval('#panel', (p) => p.textContent ?? ''), { timeout: 10_000 }).toContain("isn't available");
    g.open();
    await page.waitForTimeout(500);
    delete f.hooks.fog;
    touchLayout(f);
    await page.waitForSelector('#panel li button', { timeout: 10_000 });
    expect(await page.$('#panel pre.diff')).toBeNull();
  });

  test('a newer commit landing while a diff is read redraws the panel and keeps the diff where the reader was (#170)', async ({ page }) => {
    const f = await fixture();
    await longDiff(f);
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel pre.diff');
    await scrollDiff(page);
    // Another file's commit: the head moves on, the open diff stays chartable and gets a note above it.
    f.commit('2026-10-10T11:00:00Z', () => appendFileSync(join(f.dir, 'bb/three.ts'), '// next\n'));
    await f.scan();
    await expect.poll(() => panelText(page), { timeout: 10_000 }).toContain('Newer commits arrived.');
    expect(await diffScroll(page)).toEqual([1310, 240]);
  });

  test('with a diff open the card is wider, a long line scrolls sideways inside the diff, and the handle widens it (follow-up D)', async ({ page }) => {
    const f = await fixture();
    await longDiff(f);
    await open(page, f, 'aa');
    const listWidth = await page.$eval('#panel', (p) => p.getBoundingClientRect().width);
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel pre.diff');
    // 640 px or half the window, whichever is smaller, at 1280 wide
    await expect.poll(() => page.$eval('#panel', (p) => Math.round(p.getBoundingClientRect().width))).toBe(640);
    expect(listWidth).toBeLessThan(640);
    const box = await page.$eval('#panel pre.diff', (p) => ({ overflowX: getComputedStyle(p).overflowX, whiteSpace: getComputedStyle(p).whiteSpace, scroll: p.scrollWidth, client: p.clientWidth }));
    expect(box.overflowX).toBe('auto');
    expect(box.whiteSpace).toBe('pre');
    expect(box.scroll, 'a 200-character line is wider than the block: it can be scrolled to, not cut').toBeGreaterThan(box.client);
    await page.$eval('#panel pre.diff', (p) => { p.scrollLeft = 600; });
    expect(await page.$eval('#panel pre.diff', (p) => p.scrollLeft)).toBe(600);
    // the separator on its map-side edge widens it by keyboard, up to 70% of the window
    await page.focus('#card-resize');
    await page.keyboard.press('End');
    await expect.poll(() => page.$eval('#panel', (p) => Math.round(p.getBoundingClientRect().width))).toBe(896);
    expect(await page.getAttribute('#card-resize', 'aria-valuenow')).toBe('896');
  });

  test('a text-size change while a diff is read keeps the same first line in view (#196)', async ({ page }) => {
    const f = await fixture();
    await longDiff(f);
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel pre.diff');
    await scrollDiff(page);
    const size = () => page.$eval('#panel pre.diff', (p) => getComputedStyle(p).fontSize);
    expect(await size()).toBe('17px');
    const before = await firstLine(page);
    expect(before, 'well into the diff').toMatch(/^\+\/\/ line [1-9]\d+ /);
    await openSettings(page);
    await dialog(page).getByRole('radio', { name: '200%' }).check();
    await expect.poll(size).toBe('34px');
    await expect.poll(() => firstLine(page), { timeout: 5000 }).toBe(before);
    await page.waitForTimeout(300); // and it stays there after the redraws a new size brings
    expect(await firstLine(page)).toBe(before);
    await dialog(page).getByRole('radio', { name: '100%' }).check();
    await expect.poll(size).toBe('17px');
    await expect.poll(() => firstLine(page), { timeout: 5000 }).toBe(before);
  });

  test('a planet renamed under its id gets its new name in the panel (PR #108 r1 #9)', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    f.commit('2026-10-10T10:00:00Z', () => execFileSync('git', ['mv', 'aa', 'cc'], { cwd: f.dir }));
    await f.scan();
    await expect.poll(() => heading(page), { timeout: 15_000 }).toBe('cc');
  });
});

/** The charts in chart.json (none when there is no file yet). */
async function chartsOnDisk(f: Fixture): Promise<unknown[]> {
  const file = join(f.dir, '.git', 'commet', 'chart.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as { charts: unknown[] }).charts : [];
}
/** #201: the one chart opening `path`'s whole diff writes, at the head the view showed. */
const openedOnly = async (f: Fixture, path: string) => [{ fileId: fileIdOf(path), at: (await readFog(f.dir)).head }];

test.describe('#201 opening a file in the review panel', () => {
  test('opening a whole diff moves its file from fogged to haze, never clear, and it leaves the unseen list', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    expect(await listed(page)).toEqual(['aa/one.ts', 'aa/two.ts']);
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel pre.diff');
    await expect.poll(async () => (await readFog(f.dir)).files.find((x) => x.fileId === fileIdOf('aa/one.ts'))!.state, { timeout: 10_000 }).toBe('haze');
    expect(await chartsOnDisk(f)).toEqual(await openedOnly(f, 'aa/one.ts'));
    await expect.poll(() => panelText(page), { timeout: 10_000 }).toContain('Read: opening this diff charted it, so it is misted now');
    // The diff stays open and chartable (a note can still be left), never marked out of date by its own chart.
    expect(await panelText(page)).not.toContain('out of date');
    expect(await has(page, 'chart')).toBe(true);
    await page.click('#panel button[data-key="back"]');
    await expect.poll(() => listed(page), { timeout: 10_000 }).toEqual(['aa/two.ts']);
    expect((await readFog(f.dir)).files.some((x) => x.state === 'clear')).toBe(false);
  });
});

test.describe('#79 captain\'s log', () => {
  const beaconsFile = (f: Fixture) => join(f.dir, '.git', 'commet', 'beacons.json');
  const status = (page: Page) => page.$eval('#status', (s) => s.textContent ?? '');
  const chartWith = async (page: Page, note: string) => {
    await page.waitForSelector('#panel input[data-key="note"]');
    await page.fill('#panel input[data-key="note"]', note);
    await page.click('#panel button[data-key="chart"]');
  };

  test('a note typed with the chart becomes a beacon, stored and shown as text, never as HTML', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    const note = '<img src=x onerror="window.__pwned=1">one is the <b>entry</b> point';
    await chartWith(page, `  ${note}  `);
    await expect.poll(() => f.posted.map((a) => a.text), { timeout: 10_000 }).toEqual([note]);
    const fog = await readFog(f.dir);
    expect(f.posted).toEqual([{ fileId: fileIdOf('aa/one.ts'), at: fog.head, text: note }]);
    expect(JSON.parse(readFileSync(beaconsFile(f), 'utf8'))).toEqual({ schemaVersion: 'beacons.1', beacons: [{ fileId: fileIdOf('aa/one.ts'), at: fog.head, text: note }] });
    // Said as text, in the status line and the canvas's text equivalent; nothing it holds became markup or ran.
    await expect.poll(() => status(page), { timeout: 10_000 }).toBe(`charted aa/one.ts and left a beacon: ${note}`);
    await expect.poll(() => page.$eval('#summary', (s) => s.textContent ?? ''), { timeout: 10_000 }).toContain(`beacon notes, newest first: ${note}`);
    expect(await page.$$eval('img, b, script:not([src])', (xs) => xs.length)).toBe(0);
    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
    expect(await listed(page)).toEqual(['aa/two.ts']);
  });

  test('charting with no note (or only spaces) leaves no beacon', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await chartWith(page, '   ');
    await expect.poll(() => listed(page), { timeout: 10_000 }).toEqual(['aa/two.ts']);
    expect(f.posted).toEqual([]);
    expect(existsSync(beaconsFile(f))).toBe(false);
  });

  test('a note the rule refuses stops the chart before anything is written, and keeps what was typed', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel input[data-key="note"]');
    // A text field drops newlines, but a pasted bidi override or a script can still put one in.
    await page.$eval('#panel input[data-key="note"]', (i) => { (i as HTMLInputElement).value = 'safe\u202etxt.exe'; });
    await page.click('#panel button[data-key="chart"]');
    await expect.poll(() => page.$eval('#panel', (p) => p.textContent ?? ''), { timeout: 10_000 }).toContain('Nothing was charted: the note must be one line of plain text, without control characters.');
    expect(await page.$eval('#panel input[data-key="note"]', (i) => (i as HTMLInputElement).value)).toBe('safe\u202etxt.exe');
    expect(await activeInPanel(page)).toBe('INPUT:note');
    expect(f.posted).toEqual([]);
    expect(await chartsOnDisk(f)).toEqual(await openedOnly(f, 'aa/one.ts'));
  });

  test('a note refused on Enter keeps the diff where the reader was, and the field as typed (#170)', async ({ page }) => {
    const f = await fixture();
    await longDiff(f);
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel input[data-key="note"]');
    await scrollDiff(page);
    const note = 'x'.repeat(121);
    await page.fill('#panel input[data-key="note"]', note);
    await page.press('#panel input[data-key="note"]', 'Enter');
    await expect.poll(() => panelText(page), { timeout: 10_000 }).toContain('Nothing was charted: the note is longer than 120 characters.');
    expect(await diffScroll(page)).toEqual([1310, 240]);
    expect(await page.$eval('#panel input[data-key="note"]', (i) => (i as HTMLInputElement).value)).toBe(note);
    expect(await activeInPanel(page)).toBe('INPUT:note');
    expect(f.posted).toEqual([]);
    expect(await chartsOnDisk(f)).toEqual(await openedOnly(f, 'aa/one.ts'));
  });

  test('Enter in the note charts, and what was typed survives the panel redrawing under it', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel input[data-key="note"]');
    await page.focus('#panel input[data-key="note"]');
    await page.keyboard.type('half a no');
    // A smaller window halves the text scale, so the panel rebuilds every control (Panel.scale → render).
    const before = await page.$('#panel input[data-key="note"]');
    await page.setViewportSize({ width: 640, height: 360 });
    await expect.poll(() => page.$eval('#panel canvas', (c) => (c as HTMLCanvasElement).height), { timeout: 10_000 }).toBeLessThan(16);
    expect(await before!.evaluate((i) => i.isConnected)).toBe(true); // the same field, reattached
    expect(await activeInPanel(page)).toBe('INPUT:note');
    await page.keyboard.type('te');
    await page.keyboard.press('Enter');
    await expect.poll(() => f.posted.map((a) => a.text), { timeout: 10_000 }).toEqual(['half a note']);
  });

  test('an Enter that confirms an IME composition never charts; a plain Enter does (Qodo 5d3773a4)', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel input[data-key="note"]');
    // What browsers send when Enter commits a composition: isComposing (Chrome, Firefox), or keyCode 229 (Safari, after compositionend).
    await page.$eval('#panel input[data-key="note"]', (i) => {
      i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
      const safari = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      Object.defineProperty(safari, 'keyCode', { get: () => 229 });
      i.dispatchEvent(safari);
    });
    await page.waitForTimeout(1500);
    // No chart from the Enter: only the one opening the diff wrote (#201), and no note.
    expect(await chartsOnDisk(f)).toEqual(await openedOnly(f, 'aa/one.ts'));
    expect(f.posted).toEqual([]);
    expect(await page.$('#panel pre.diff')).not.toBeNull();
    await page.focus('#panel input[data-key="note"]');
    await page.keyboard.press('Enter');
    await expect.poll(() => listed(page), { timeout: 10_000 }).toEqual(['aa/two.ts']);
  });

  test('a beacon that fails after another diff was opened is said in the status line, not on that diff, and focus stays (Qodo 9a76b01a)', async ({ page }) => {
    const f = await fixture();
    const g = gate();
    f.hooks.beacon = async () => { await g.wait; return { ok: false, error: 'no such file at that head' }; };
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await chartWith(page, 'a note that will fail');
    await expect.poll(() => f.posted.length, { timeout: 10_000 }).toBe(1);
    // While the beacon's answer is out, the user opens the next file and starts typing its note.
    await page.waitForSelector(`#panel button[data-key="file:${fileIdOf('aa/two.ts')}"]`, { timeout: 10_000 });
    await openFile(page, 'aa/two.ts');
    await page.waitForSelector('#panel input[data-key="note"]');
    await page.focus('#panel input[data-key="note"]');
    // #201: opening aa/two.ts charts it; let that write and its announcement land before the beacon's answer.
    await expect.poll(async () => (await readFog(f.dir)).files.find((x) => x.fileId === fileIdOf('aa/two.ts'))!.state, { timeout: 10_000 }).toBe('haze');
    await page.waitForTimeout(500);
    g.open();
    await expect.poll(() => status(page), { timeout: 10_000 }).toContain('Charted, but the beacon was not left: no such file at that head.');
    await page.waitForTimeout(300);
    expect(await page.$eval('#panel', (p) => p.textContent ?? '')).not.toContain('beacon was not left');
    expect(await page.$eval('#panel h3 .sr', (h) => h.textContent)).toBe('aa/two.ts');
    expect(await activeInPanel(page)).toBe('INPUT:note');
  });

  test('a note of 120 emoji is sent whole from the panel, and 121 gets the rule\'s own message (Qodo 68bd470a)', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.waitForSelector('#panel input[data-key="note"]');
    await page.focus('#panel input[data-key="note"]');
    const emoji = '\u{1F6F0}'.repeat(120); // 120 characters, 240 UTF-16 units
    await page.keyboard.type(emoji);
    expect(await page.$eval('#panel input[data-key="note"]', (i) => [...(i as HTMLInputElement).value].length)).toBe(120);
    await page.click('#panel button[data-key="chart"]');
    await expect.poll(() => f.posted.map((a) => a.text), { timeout: 10_000 }).toEqual([emoji]);
    await page.waitForSelector(`#panel button[data-key="file:${fileIdOf('aa/two.ts')}"]`, { timeout: 10_000 });
    await openFile(page, 'aa/two.ts');
    await page.waitForSelector('#panel input[data-key="note"]');
    await page.focus('#panel input[data-key="note"]');
    await page.keyboard.type(`${emoji}x`);
    await page.click('#panel button[data-key="chart"]');
    await expect.poll(() => page.$eval('#panel', (p) => p.textContent ?? ''), { timeout: 10_000 }).toContain('Nothing was charted: the note is longer than 120 characters.');
    expect(f.posted).toHaveLength(1);
  });

  test('in free flight the star\'s note is labelled over the star and read in the summary (Qodo 36a4f942)', async ({ page }) => {
    const f = await fixture();
    await page.goto(f.server.url);
    await openReview(page); // map chrome C: the review panel starts closed; the corner HUD's count opens it
    await page.waitForSelector('#panel:not([hidden]) li button');
    await openMore(page);
    await page.click('#panel button[data-key="dismiss"]');
    await page.emulateMedia({ reducedMotion: 'reduce' }); // reduced motion (the system's, while no choice was made) holds the frame, so the label canvas changes only with the note
    await page.waitForTimeout(500);
    // The region just above the star's corona on the label canvas (device px; 1280x720 at x4, dpr 1).
    const model = systemModel(JSON.parse(readFileSync(join(f.dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1);
    const pose = startPose(model);
    const at = project(pose, [0, 0, 0])!;
    const [sx, sy] = [((at.x + 1) / 2) * 1280, ((1 - at.y) / 2) * 720];
    const top = sy - projectedRadius(model.star.radius * CORONA.reach, at.depth, fovOf(pose)) * 360;
    const box = { x: Math.round(sx - 200), y: Math.max(0, Math.round(top - 140)), w: 400, h: Math.round(Math.min(140, top)) };
    const ink = () => page.$eval('#labels', (c, b) => {
      const d = (c as HTMLCanvasElement).getContext('2d')!.getImageData(b.x, b.y, b.w, b.h).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) n++;
      return n;
    }, box);
    const before = await ink();
    await applyBeacon(f.dir, { fileId: fileIdOf('README.md'), at: (await readFog(f.dir)).head, text: 'the readme explains the setup' });
    await expect.poll(() => page.$eval('#summary', (s) => s.textContent ?? ''), { timeout: 10_000 }).toContain('beacon notes, newest first: the readme explains the setup');
    await expect.poll(ink, { timeout: 5_000 }).toBeGreaterThan(before + 100);
  });
});

test.describe('#169 labels clear of the open panels', () => {
  /** Font px at 1280x720: the view is x4 there, so each font pixel is 2 device px (dpr 1). */
  const PX = fontScale(4);
  /** The device px a line of text inks, without its backing. */
  const inkOf = (text: string) => rasterText(text).bits.reduce((n, b) => n + b, 0) * PX * PX;
  /** Keeps the label canvas's pixels in the page, to diff against later. */
  const keepLabels = (page: Page) => page.$eval('#labels', (c) => {
    const canvas = c as HTMLCanvasElement;
    (window as unknown as { __kept: Uint8ClampedArray }).__kept = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
  });
  /** The label pixels changed since keepLabels: how many lie under `sel` (an open panel) and how many clear of it, with its box in canvas px. */
  const changedLabels = (page: Page, sel: string) => page.$eval('#labels', (c, sel) => {
    const canvas = c as HTMLCanvasElement;
    const now = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    const kept = (window as unknown as { __kept: Uint8ClampedArray }).__kept;
    const cr = canvas.getBoundingClientRect(), pr = document.querySelector(sel)!.getBoundingClientRect();
    const k = canvas.width / cr.width;
    const panel = { x0: (pr.left - cr.left) * k, y0: (pr.top - cr.top) * k, x1: (pr.right - cr.left) * k, y1: (pr.bottom - cr.top) * k };
    let under = 0, clear = 0;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        if (now[i] === kept[i] && now[i + 1] === kept[i + 1] && now[i + 2] === kept[i + 2] && now[i + 3] === kept[i + 3]) continue;
        if (x >= panel.x0 && x < panel.x1 && y >= panel.y0 && y < panel.y1) under++;
        else clear++;
      }
    }
    return { under, clear, panel };
  }, sel);
  /** Waits until the label canvas holds still: reduced motion draws only when something changed. */
  const settled = async (page: Page) => {
    const sum = () => page.$eval('#labels', (c) => {
      const d = (c as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, (c as HTMLCanvasElement).width, (c as HTMLCanvasElement).height).data;
      let h = 0;
      for (let i = 0; i < d.length; i++) h = (Math.imul(h, 31) + d[i]!) | 0;
      return h;
    });
    let last = await sum();
    await expect.poll(async () => { const now = await sum(); const same = now === last; last = now; return same; }, { intervals: [300], timeout: 10_000 }).toBe(true);
  };

  test("a focused planet's 48-character note sits fully clear of the open review panel, none of it under (AC 1, 2)", async ({ page }) => {
    const f = await fixture();
    await page.emulateMedia({ reducedMotion: 'reduce' }); // a still frame: the label canvas changes only with the note
    // The panels redesign's review card is 440 px at 100% text (ui/card.css), so at 1280x720 its left edge (832) is past
    // the note's right end (817): the note would never reach under it. At the reader's 150% text the card is 660 px
    // (its left edge 612); the map's bitmap labels keep their size, so the note centred on the planet runs under it.
    await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [PREFS_KEY, JSON.stringify({ v: 1, textSize: '150' })] as const);
    await open(page, f, 'aa');
    const note = 'the entry point reads its config before each run';
    expect([...note].length).toBe(48);
    await settled(page);
    await keepLabels(page);
    await applyBeacon(f.dir, { fileId: fileIdOf('aa/one.ts'), at: (await readFog(f.dir)).head, text: note });
    await expect.poll(() => page.$eval('#summary', (s) => s.textContent ?? ''), { timeout: 10_000 }).toContain(`beacon notes, newest first: ${note}`);
    const drawn = async () => { const c = await changedLabels(page, '#panel'); return c.under + c.clear; };
    await expect.poll(drawn, { timeout: 5_000 }).toBeGreaterThanOrEqual(inkOf(note)); // drawn, wherever it is
    await settled(page);
    const got = await changedLabels(page, '#panel');
    // The focused planet is framed mid-frame: the note centred on it would run under the panel.
    expect(640 + (textWidth(note) * PX) / 2, 'the note, centred on the planet, reaches under the panel').toBeGreaterThan(got.panel.x0);
    expect(got.under, 'note pixels under the open review panel').toBe(0);
    expect(got.clear, 'note pixels clear of it').toBeGreaterThanOrEqual(inkOf(note));
  });

  /**
   * The label pixels (glyphs and backing) under `sel` (an open panel) since keepLabels: drawn then and gone now
   * (`gone`), drawn now and not then (`drawn`), and drawn in both (`kept`: a planet's label, which #169 leaves where it
   * is), with the pixels changed clear of it and its box in canvas px.
   */
  const labelMoves = (page: Page, sel: string) => page.$eval('#labels', (c, sel) => {
    const canvas = c as HTMLCanvasElement;
    const now = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    const was = (window as unknown as { __kept: Uint8ClampedArray }).__kept;
    const cr = canvas.getBoundingClientRect(), pr = document.querySelector(sel)!.getBoundingClientRect();
    const k = canvas.width / cr.width;
    const panel = { x0: (pr.left - cr.left) * k, y0: (pr.top - cr.top) * k, x1: (pr.right - cr.left) * k, y1: (pr.bottom - cr.top) * k };
    const under = { gone: 0, drawn: 0, kept: 0 };
    let changedClear = 0;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        const same = now[i] === was[i] && now[i + 1] === was[i + 1] && now[i + 2] === was[i + 2] && now[i + 3] === was[i + 3];
        if (!(x >= panel.x0 && x < panel.x1 && y >= panel.y0 && y < panel.y1)) { if (!same) changedClear++; continue; }
        if (now[i + 3]! > 0) { if (same) under.kept++; else under.drawn++; } else if (was[i + 3]! > 0) under.gone++;
      }
    }
    return { under, changedClear, panel };
  }, sel);

  /**
   * #189 docks the drone panel clear of the drone it describes, so it opens away from that drone and its label, and
   * the label check needs a second drone. The selected one: the first seed whose drone at frame 0 sits in front of its
   * home inside the panel's home box in the bottom left, so the panel docks across the window. The other, a generic
   * drone that names its tool beside it: the first seed, on another planet, whose label at frame 0 lies where the panel
   * then docks (its home box mirrored, the panel as drone-panel.spec.ts measured it).
   */
  function twoDrones(model: SystemModel, pose: OrbitPose, W: number, H: number, px: number) {
    const panel = { w: 289, h: 381 };
    const home0 = { x: 8, y: H - 40 - panel.h }, across = { x: W - 8 - panel.w, y: H - 40 - panel.h };
    const inside = (b: { x: number; y: number }, x0: number, y0: number, x1: number, y1: number) => b.x >= x0 && b.x < x1 && b.y >= y0 && b.y < y1;
    const front = (home: string, seed: number) => {
      const d = placeDrone(model, home, seed, 0)!, p = model.planets.find((x) => x.dirId === home)!;
      const at = project(pose, d.centre), h = project(pose, planetCentre(p, 0));
      return at && h && at.depth < h.depth ? { centre: d.centre, x: ((at.x + 1) / 2) * W, y: ((1 - at.y) / 2) * H } : null;
    };
    const w = textWidth('codex') * px;
    let selected: { home: string; seed: number; click: { x: number; y: number } } | null = null, labelled: { home: string; seed: number } | null = null;
    for (let seed = 0; seed < 5000 && !(selected && labelled); seed++) {
      for (const p of model.planets) {
        const at = front(p.dirId, seed);
        if (!at) continue;
        if (!selected && inside(at, home0.x, home0.y, home0.x + panel.w, home0.y + panel.h)) selected = { home: p.dirId, seed, click: { x: at.x, y: at.y } };
        if (labelled || (selected && selected.home === p.dirId)) continue;
        const [l] = placeLabels(pose, [{ centre: at.centre, radius: DRONE_PICK_RADIUS }], [], W, H, 2 * px, 1);
        if (l && inside({ x: l.x - w / 2, y: l.y }, across.x, across.y, across.x + panel.w - w, across.y + panel.h - lineHeight(px))) labelled = { home: p.dirId, seed };
      }
    }
    if (!selected || !labelled) throw new Error('no two drones for the scene');
    return { selected, labelled };
  }

  for (const [W, H] of [[1280, 720], [1920, 1080]] as const) {
    test(`drone labels sit clear of the drone panel where it docks, none of them under, at ${W}x${H} (#169 comment, #189 AC 3)`, async ({ page }) => {
      const px = fontScale(H / 180), ink = (text: string) => rasterText(text).bits.reduce((n, b) => n + b, 0) * px * px;
      const f = await fixture({ drones: true });
      const layout = JSON.parse(readFileSync(join(f.dir, '.git', 'commet', 'layout.json'), 'utf8')) as LayoutV1;
      const model = systemModel(layout);
      const { selected, labelled } = twoDrones(model, startPose(model), W, H, px);
      const s = session(1, selected.home as DirId, { seed: selected.seed });
      const other = session(2, labelled.home as DirId, { seed: labelled.seed, tool: 'codex' });
      f.hooks.drones = async () => droneView(layout.source.head, [s, other]);
      // Its files, so the panel is as tall as a real one: one file edited 3 times, in the last slice.
      f.hooks.droneDetail = async (q) => ({ ok: true, schemaVersion: 'drone-detail.1', head: q.at, key: q.key, startedAt: s.startedAt, endedAt: s.endedAt,
        files: [{ fileId: fileIdOf('bb/three.ts'), path: 'bb/three.ts', edits: 3 }], otherFiles: 0, otherEdits: 0,
        buckets: Array.from({ length: DETAIL_BUCKETS }, (_, i) => (i === DETAIL_BUCKETS - 1 ? 3 : 0)), spanMs: 3_600_000, needsRescan: false });
      await page.setViewportSize({ width: W, height: H });
      await page.emulateMedia({ reducedMotion: 'reduce' }); // frame 0, held: the drones stay where they were placed
      await page.goto(f.server.url);
      await openReview(page); // map chrome C: the review panel starts closed; the corner HUD's count opens it
      await page.waitForSelector('#panel:not([hidden]) li button');
      await openMore(page);
      await page.click('#panel button[data-key="dismiss"]');
      await expect.poll(() => page.$eval('#drones-hud', (e) => e.textContent ?? ''), { timeout: 10_000 }).toContain('2 drones shown');
      await settled(page);
      await keepLabels(page); // the generic drone's label is drawn, where the panel will dock
      await page.mouse.click(selected.click.x, selected.click.y);
      await page.waitForSelector('#drone-panel:not([hidden]) li'); // open, with its file list
      await expect.poll(async () => (await labelMoves(page, '#drone-panel')).changedClear, { timeout: 5_000 }).toBeGreaterThanOrEqual(ink('claude-code'));
      await settled(page); // the panel's list asked for its files: it may grow once more
      const got = await labelMoves(page, '#drone-panel');
      expect(got.panel.x0, `the panel docked across the window, clear of its drone (${JSON.stringify(got.panel)})`).toBeGreaterThan(W / 2);
      expect(got.under.gone, `the generic drone's label was where the panel docked, and went (${JSON.stringify(got.under)})`).toBeGreaterThanOrEqual(ink('codex'));
      expect(got.under.drawn, `drone label pixels drawn under the open drone panel (${JSON.stringify(got.under)})`).toBe(0);
      expect(got.changedClear, 'label pixels drawn clear of it since: the selected drone\'s and the one that moved').toBeGreaterThanOrEqual(ink('claude-code') + ink('codex'));
    });
  }
});
