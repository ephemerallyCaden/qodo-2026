// debug/fog-rescan: #120, #128 (AC1) and #166 reproduced in the built view (dist/web) against a real
// `startServer` on a temp repo, as review.spec.ts drives the review panel. Every scan here is the real CLI on
// the temp repo (`--no-ingest`, so no agent logs are read); nothing touches this repo's .git/commet.
//
// What the page shows is recorded as a timeline of the HUD status line (#status, every announcement) and the
// screen-reader summary (#summary, the info lines: "uncharted: the fog couldn't be read, so every file is drawn uncharted" is
// what the canvas draws when the view holds no usable fog: every file under cloud, the charted look gone).
//
// - #120: the panel's fog paths (a chart's own answer, panel.ts:226; the 409 retry's refetch, panel.ts:145-156)
//   hand the view a fog of the server's new head while the drawn layout is still the old one. The view drops
//   the fog it drew and draws every file fogged until the reload (and its follow-up fog event) lands.
// - #128 AC1: a reload whose fog fetch failed forgets the fog it replaced, so the rescan's refog, once its fog
//   arrives, snaps in and is never announced ("N files refogged").
// - #166: a captain's log note typed but not sent is lost whenever the same file's diff is rebuilt: Reload diff
//   builds a new field (panel.ts:190, 494), a 409 chart refusal closes the diff (panel.ts:301), and a fog
//   outage closes it (panel.ts:100-101).
//
// Fails on session/week1 cc80abd (each test names the expectation it misses); the controls pass.
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { DIFF_LIMITS, WEB_DIST, type ChartResult } from '../../src/core/contract/api.js';
import type { ChartAction, FogView } from '../../src/core/contract/fog.js';
import { fileIdOf } from '../../src/core/fog/index.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { applyBeacon, readBeacons } from '../../src/state/beacons.js';
import { applyChart, readFog } from '../../src/state/chart.js';
import { readCoChange } from '../../src/state/cochange.js';
import { readDiff, readUnseen } from '../../src/state/diff.js';
import { cli } from '../fixtures/cli.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';
import { openReview } from './harness.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const STAR = 'the star: root files and unmatched tests';
const UNKNOWN = 'uncharted: the fog couldn\'t be read, so every file is drawn uncharted';

interface Hooks { fog?: () => Promise<FogView>; chart?: (a: ChartAction) => Promise<ChartResult> }
interface Fixture {
  dir: string; server: CommetServer; hooks: Hooks;
  git(...args: string[]): string;
  commit(at: string, change: () => void, amend?: boolean): void;
  scan(): Promise<void>;
  /** Every GET /api/fog fails (500) while set. */
  fogDown: boolean;
}

const servers: CommetServer[] = [];
test.afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
test.afterAll(() => removeTempDirs());

/** review.spec.ts's repo: planets aa (one.ts, two.ts) and bb (three.ts), README.md on the star; every commit unknown, so all fogged. */
async function fixture(): Promise<Fixture> {
  const dir = realTempDir('commet-fogrescan-');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']]) git('config', k!, v!);
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  const commit = (at: string, change: () => void, amend = false) => {
    change();
    git('add', '-A');
    execFileSync('git', ['commit', '-q', ...(amend ? ['--amend'] : []), '-m', at], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at } });
  };
  const scan = async () => {
    expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
  };
  commit('2026-10-10T09:00:00Z', () => {
    for (const [path, text] of [['aa/one.ts', 'one\n'], ['aa/two.ts', 'two\n'], ['bb/three.ts', 'three\n'], ['README.md', '# r\n']]) write(path!, text!);
  });
  await scan();
  const hooks: Hooks = {};
  const f: Fixture = { dir, hooks, git, commit, scan, fogDown: false, server: null as unknown as CommetServer };
  hooks.fog = async () => {
    if (f.fogDown) throw new Error('fog down');
    return readFog(dir);
  };
  f.server = await startServer({
    stateDir: join(dir, '.git', 'commet'), webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => hooks.fog!(), unseen: (q) => readUnseen(dir, q), diff: (q, s) => readDiff(dir, q, s),
    chart: (a) => (hooks.chart ?? ((x) => applyChart(dir, x)))(a),
    beacons: () => readBeacons(dir), beacon: (a) => applyBeacon(dir, a), cochange: () => readCoChange(dir),
  });
  servers.push(f.server);
  return f;
}

/**
 * Holds the page's next GET /api/fog (the rescan's reload, or the fog event's refresh it queues behind) until
 * `open()`, then lets the server answer it as the fog is then; later requests (the panel's 409 refetch) pass.
 * The page keeps drawing the old layout and fog meanwhile, as it does while a slow reload fetches or compiles.
 */
async function holdPageFog(page: Page): Promise<{ held: () => boolean; open: () => void }> {
  let open = () => {};
  const wait = new Promise<void>((r) => { open = r; });
  let held = false;
  await page.route('**/api/fog', async (route) => {
    if (held) return route.continue();
    held = true;
    await wait;
    await route.continue();
  });
  return { held: () => held, open };
}

const touchLayout = (f: Fixture) => appendFileSync(join(f.dir, '.git', 'commet', 'layout.json'), '\n');
const heading = (page: Page) => page.$eval('#panel h2 .sr', (h) => h.textContent);
const panelText = (page: Page) => page.$eval('#panel', (p) => p.textContent ?? '');
const summary = (page: Page) => page.$eval('#summary', (s) => s.textContent ?? '');
const note = (page: Page) => page.$eval('#panel input[data-key="note"]', (i) => (i as HTMLInputElement).value);

type Entry = { t: number; id: string; text: string };
/** Records every change to #status and #summary from page load, with its time in ms. */
async function record(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __timeline: { t: number; id: string; text: string }[] };
    w.__timeline = [];
    const t0 = performance.now();
    const last = new Map<string, string>();
    const snap = () => {
      for (const id of ['status', 'summary']) {
        const text = document.getElementById(id)?.textContent ?? '';
        if (last.get(id) !== text) { last.set(id, text); w.__timeline.push({ t: Math.round(performance.now() - t0), id, text }); }
      }
    };
    new MutationObserver(snap).observe(document, { subtree: true, childList: true, characterData: true });
  });
}
const timeline = (page: Page) => page.evaluate(() => (window as unknown as { __timeline: Entry[] }).__timeline);
const since = async (page: Page, from: number) => (await timeline(page)).filter((e) => e.t >= from);
const now = (page: Page) => page.evaluate(() => Math.round(performance.now()));
const show = (entries: Entry[]) => entries.map((e) => `  +${e.t}ms #${e.id}: ${e.id === 'summary' ? e.text.split('. ').filter((s) => s.startsWith('uncharted') || s.startsWith('mastery')).join('. ') : e.text}`).join('\n');

/** Opens the view, turns down the baseline offer, and focuses planet `name` with the bracket keys. */
async function open(page: Page, f: Fixture, name: string): Promise<void> {
  await record(page);
  await page.goto(f.server.url);
  await openReview(page); // map chrome C: the review panel starts closed; the corner HUD's count opens it
  await page.waitForSelector('#panel:not([hidden]) li button');
  if (await page.$('#panel button[data-key="dismiss"]')) {
    // behind the review card's one "details" row (the panels redesign)
    if (!(await page.$('#panel details.card-more[open]'))) await page.click('#panel details.card-more > summary');
    await page.click('#panel button[data-key="dismiss"]');
  }
  await page.focus('#view');
  for (let i = 0; i < 4 && (await heading(page)) !== name; i++) {
    await page.keyboard.press(']');
    await expect.poll(() => heading(page)).not.toBe(STAR);
  }
  await expect.poll(() => heading(page)).toBe(name);
}
const openFile = async (page: Page, path: string) => {
  await page.click(`#panel button[data-key="file:${fileIdOf(path)}"]`);
  await page.waitForSelector('#panel pre.diff');
};

test.describe('#120 a chart answered after a rescan never blanks the fog', () => {
  for (const move of ['a new commit (the chart is accepted)', 'an amend (the chart is refused: 409, then refetched)'] as const) {
    test(`after ${move}, the planet keeps its charted look until the new layout is drawn`, async ({ page }) => {
      const f = await fixture();
      await open(page, f, 'aa');
      await openFile(page, 'aa/one.ts'); // a whole diff: opening it charts aa/one.ts (#201)
      await expect.poll(() => summary(page), { timeout: 10_000 }).toContain('uncharted: 1 of 2 files; 1 misted (read)');
      // A rescan lands; the view's reload is held at its fog fetch, so it still draws the old layout and fog.
      const reload = await holdPageFog(page);
      if (move.startsWith('a new')) f.commit('2026-10-10T10:00:00Z', () => appendFileSync(join(f.dir, 'bb/three.ts'), '// next\n'));
      else f.commit('2026-10-10T10:00:00Z', () => appendFileSync(join(f.dir, 'bb/three.ts'), '// amended\n'), true);
      await f.scan();
      await expect.poll(() => reload.held(), { timeout: 10_000 }).toBe(true);
      const t0 = await now(page);
      await page.click('#panel button[data-key="chart"]'); // at the head the view shows
      await page.waitForTimeout(1500);
      const during = await since(page, t0);
      reload.open();
      await page.waitForTimeout(1000);
      await expect.poll(() => summary(page), { timeout: 15_000 }).not.toContain(UNKNOWN); // the new layout and its fog are drawn
      await page.waitForTimeout(500);
      const all = await since(page, t0);
      console.log(`#120 after ${move}: page timeline from the Chart click\n${show(all)}`);
      expect(during.filter((e) => e.id === 'summary').map((e) => e.text).join(' | '), 'the fog drawn while the reload is out').not.toContain(UNKNOWN);
      expect(await panelText(page)).not.toContain("isn't available");
    });
  }
});

test.describe('#128 AC1 a refog that arrives with a rescan is announced (and rolls in)', () => {
  /** aa/one.ts charted (misted) at the first head, then changed by an unknown author: the rescan refogs it. */
  async function refogged(page: Page, failFirst: boolean): Promise<Entry[]> {
    const f = await fixture();
    await applyChart(f.dir, { kind: 'chart', fileId: fileIdOf('aa/one.ts'), at: (await readFog(f.dir)).head });
    await open(page, f, 'aa');
    await expect.poll(() => summary(page), { timeout: 10_000 }).toContain('uncharted: 1 of 2 files; 1 misted (read)');
    const t0 = await now(page);
    f.fogDown = failFirst; // a transient fog failure while the rescan's layout loads (a #64 500, a fetch error)
    f.commit('2026-10-10T10:00:00Z', () => appendFileSync(join(f.dir, 'aa/one.ts'), '// changed\n'));
    await f.scan();
    if (failFirst) {
      await expect.poll(() => summary(page), { timeout: 10_000 }).toContain(UNKNOWN); // the new layout is drawn with no fog
      await page.waitForTimeout(500);
      f.fogDown = false;
      touchLayout(f); // the next update (a reconnect, any reload) brings the rescan's fog
    }
    await expect.poll(() => summary(page), { timeout: 15_000 }).toContain('uncharted: 2 of 2 files; 0 misted (read)');
    await page.waitForTimeout(500);
    return since(page, t0);
  }

  test('control: a rescan whose fog arrives with its layout says "1 file refogged" (passes today)', async ({ page }) => {
    const entries = await refogged(page, false);
    console.log(`#128 control timeline\n${show(entries)}`);
    expect(entries.filter((e) => e.id === 'status').map((e) => e.text)).toContain('1 file refogged');
  });

  test('a rescan whose first fog fetch failed still says "1 file refogged" once its fog arrives', async ({ page }) => {
    const entries = await refogged(page, true);
    console.log(`#128 after a failed fog fetch, timeline\n${show(entries)}`);
    expect(entries.filter((e) => e.id === 'status').map((e) => e.text)).toContain('1 file refogged');
  });
});

test.describe('#166 a draft captain\'s log note survives a rebuild of the same file\'s diff', () => {
  const DRAFT = 'half a no';

  test('Reload diff (the file changed under the open diff) keeps the draft', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.fill('#panel input[data-key="note"]', DRAFT);
    f.commit('2026-10-10T10:00:00Z', () => appendFileSync(join(f.dir, 'aa/one.ts'), '// changed\n'));
    await f.scan();
    await page.waitForSelector('#panel button[data-key="reload"]', { timeout: 15_000 });
    expect(await note(page), 'not vacuous: the draft is still there while the stale diff is shown').toBe(DRAFT);
    await page.click('#panel button[data-key="reload"]');
    await expect.poll(() => page.$('#panel button[data-key="reload"]'), { timeout: 10_000 }).toBeNull();
    await page.waitForSelector('#panel input[data-key="note"]');
    const kept = await note(page);
    console.log(`#166 after Reload diff: the note field holds ${JSON.stringify(kept)}`);
    expect(kept).toBe(DRAFT);
  });

  /** aa/one.ts grows past the diff limit, so opening it charts nothing (#201) and it stays listed after the diff closes. */
  const tooLong = async (f: Fixture) => {
    f.commit('2026-10-10T09:30:00Z', () => writeFileSync(join(f.dir, 'aa/one.ts'), 'x\n'.repeat(DIFF_LIMITS.lines + 1)));
    await f.scan();
  };

  test('a chart refused with 409, then the same file reopened, keeps the draft', async ({ page }) => {
    const f = await fixture();
    await tooLong(f);
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    const head = (await readFog(f.dir)).head;
    // The server refuses the chart as it does when the repo moved past `at` (here without moving, so the refetch
    // gets the same head and #120's blank stays out of it: only the panel's own close is under test).
    f.hooks.chart = async () => ({ ok: false, error: 'unknown-head', head });
    await page.fill('#panel input[data-key="note"]', DRAFT);
    await page.click('#panel button[data-key="chart"]');
    await expect.poll(() => panelText(page), { timeout: 10_000 }).toContain('Nothing was charted: the repository moved past the head you were looking at.');
    delete f.hooks.chart;
    const closed = (await page.$('#panel pre.diff')) === null;
    await openFile(page, 'aa/one.ts');
    const kept = await note(page);
    console.log(`#166 after a 409: the diff ${closed ? 'was closed' : 'stayed open'}; reopened, the note field holds ${JSON.stringify(kept)}`);
    expect(kept).toBe(DRAFT);
  });

  test('a fog outage during a rescan (the panel closes the diff), then the same file reopened, keeps the draft', async ({ page }) => {
    const f = await fixture();
    await tooLong(f);
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.fill('#panel input[data-key="note"]', DRAFT);
    // A rescan lands while the fog can't be read: no fog of the new layout, so the panel has none (#64, Rule 1).
    f.fogDown = true;
    f.commit('2026-10-10T10:00:00Z', () => appendFileSync(join(f.dir, 'bb/three.ts'), '// next\n'));
    await f.scan();
    await expect.poll(() => panelText(page), { timeout: 10_000 }).toContain("isn't available");
    f.fogDown = false;
    touchLayout(f);
    await page.waitForSelector('#panel li button', { timeout: 10_000 });
    await openFile(page, 'aa/one.ts');
    const kept = await note(page);
    console.log(`#166 after a fog outage: reopened, the note field holds ${JSON.stringify(kept)}`);
    expect(kept).toBe(DRAFT);
  });

  test('a note typed on while the chart\'s beacon write is out is kept: only the text written is dropped (Qodo 09654b78)', async ({ page }) => {
    const f = await fixture();
    await tooLong(f);
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    // The chart is accepted but leaves the file fogged (newer work, as "anything newer stays fogged"), so it stays listed.
    f.hooks.chart = async () => ({ ok: true, fog: await readFog(f.dir) });
    let release = () => {};
    const out = new Promise<void>((r) => { release = r; });
    let held = false;
    await page.route('**/api/beacon', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      held = true;
      await out;
      await route.continue();
    });
    await page.fill('#panel input[data-key="note"]', 'first');
    await page.click('#panel button[data-key="chart"]');
    await expect.poll(() => held, { timeout: 10_000 }).toBe(true);
    await page.waitForSelector(`#panel button[data-key="file:${fileIdOf('aa/one.ts')}"]`);
    await openFile(page, 'aa/one.ts');
    expect(await note(page), 'not vacuous: the draft is still there while its beacon is out').toBe('first');
    await page.fill('#panel input[data-key="note"]', 'first, then more');
    release();
    await expect.poll(() => page.$eval('#status', (s) => s.textContent ?? ''), { timeout: 10_000 }).toContain('left a beacon: first');
    await page.click('#panel button[data-key="back"]');
    await openFile(page, 'aa/one.ts');
    const kept = await note(page);
    console.log(`09654b78: after the beacon of "first" was left, the rebuilt field holds ${JSON.stringify(kept)}`);
    expect(kept).toBe('first, then more');
  });

  test('closing the panel, then a same-scan reload that reselects the same planet, keeps the draft (Qodo bd3c4661)', async ({ page }) => {
    const f = await fixture();
    await tooLong(f);
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.fill('#panel input[data-key="note"]', DRAFT);
    await page.click('#panel button[data-key="close"]');
    await expect.poll(() => page.$eval('#panel', (p) => (p as HTMLElement).hidden)).toBe(true);
    touchLayout(f); // a reconnect or any reload of the same scan: the still-focused planet is selected again
    await page.waitForSelector('#panel:not([hidden]) li button', { timeout: 10_000 });
    await openFile(page, 'aa/one.ts');
    const kept = await note(page);
    console.log(`bd3c4661: after a close and a same-scan reload, the note field holds ${JSON.stringify(kept)}`);
    expect(kept).toBe(DRAFT);
  });

  test('a rescan keeps the draft of a file still there, and drops the draft of a file it removed', async ({ page }) => {
    const f = await fixture();
    await tooLong(f);
    await open(page, f, 'aa');
    await openFile(page, 'aa/two.ts');
    await page.fill('#panel input[data-key="note"]', 'about two');
    await page.click('#panel button[data-key="back"]');
    await openFile(page, 'aa/one.ts');
    await page.fill('#panel input[data-key="note"]', DRAFT);
    await page.click('#panel button[data-key="back"]');
    f.commit('2026-10-10T10:00:00Z', () => rmSync(join(f.dir, 'aa/two.ts')));
    await f.scan();
    await expect.poll(() => summary(page), { timeout: 15_000 }).toContain('uncharted: 1 of 1 file');
    await openFile(page, 'aa/one.ts');
    expect(await note(page), 'a file still there keeps its draft').toBe(DRAFT);
    await page.click('#panel button[data-key="back"]');
    // The removed file comes back (the same path, so the same id): its old draft must not come back with it.
    f.commit('2026-10-10T11:00:00Z', () => writeFileSync(join(f.dir, 'aa/two.ts'), 'two\n'));
    await f.scan();
    await expect.poll(() => summary(page), { timeout: 15_000 }).toContain('uncharted: 2 of 2 files');
    await openFile(page, 'aa/two.ts');
    const back = await note(page);
    console.log(`after aa/two.ts was removed and restored, its note field holds ${JSON.stringify(back)}`);
    expect(back).toBe('');
  });

  test('guard (passes today): another file\'s diff never gets the draft', async ({ page }) => {
    const f = await fixture();
    await open(page, f, 'aa');
    await openFile(page, 'aa/one.ts');
    await page.fill('#panel input[data-key="note"]', DRAFT);
    await page.click('#panel button[data-key="back"]');
    await openFile(page, 'aa/two.ts');
    expect(await note(page)).toBe('');
  });
});
