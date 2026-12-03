// #206: a whole incident drill in the built view (dist/web) at 1280×720, against a real `startServer` on a
// temp repo, the drill routes over a fake bridge that plants a checked bug: start it from the review
// panel, miss the planet, take a hint, fly to the right planet, pick the file, point at the line in the
// read-only bugged copy by keyboard, and see the real file with the planted change as a diff and the file
// cleared, the repo never touched.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { WEB_DIST } from '../../src/core/contract/api.js';
import type { AgentStatus } from '../../src/core/contract/agent.js';
import { newToken } from '../../src/server/guard.js';
import { checkDrill } from '../../src/core/agent-check.js';
import type { AgentDrill, DrillInput } from '../../src/core/contract/agent.js';
import { drillRoutes } from '../../src/server/drill.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { applyChart, openFogSource, readFog } from '../../src/state/chart.js';
import { readDiff, readUnseen } from '../../src/state/diff.js';
import { cli } from '../fixtures/cli.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';
import { openReview } from './harness.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const ONE = ['export function one() {', '  const a = 1;', '  const b = 2;', '  return a + b;', '}', '', 'export const two = one() + 1;', 'export const three = two + 1;'];

const servers: CommetServer[] = [];
test.afterEach(async () => {
  for (const s of servers.splice(0)) await s.close();
});
test.afterAll(() => removeTempDirs());

const granted: AgentStatus = { ok: true, consent: 'granted', available: true, capLeft: 40, dailyCap: 40, model: 'haiku', recorded: false };

/** A repo with planets aa (two files) and bb (one) and a README, all fogged; served with drills. */
const MARK = 'drill-render-canary';
/** The fake bridge's bug: the file's first non-blank line, changed, checked like a real one. */
function plant(i: DrillInput): AgentDrill {
  const n = i.lines.findIndex((l) => l.trim() !== '') + 1;
  return checkDrill({ symptom: 'The totals are wrong after every save.', error: `TypeError: ${MARK}`, explanation: 'The changed line breaks the sum.',
    hints: ['Look in the folder with the numbers.', 'The file that adds them up.', 'The line that returns.'],
    patch: { startLine: n, endLine: n, lines: [`${i.lines[n - 1]} // ${MARK}`] }, bug: { startLine: n, endLine: n } }, { lines: i.lines })!;
}

async function fixture(): Promise<{ dir: string; server: CommetServer; asked: DrillInput[] }> {
  const asked: DrillInput[] = [];
  const dir = realTempDir('commet-drill-');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']]) git('config', k!, v!);
  for (const [path, text] of [['aa/one.ts', `${ONE.join('\n')}\n`], ['aa/two.ts', 'two\n'], ['bb/three.ts', 'three\n'], ['README.md', '# r\n']]) {
    mkdirSync(dirname(join(dir, path!)), { recursive: true });
    writeFileSync(join(dir, path!), text!);
  }
  git('add', '-A');
  execFileSync('git', ['commit', '-q', '-m', 'one'], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: '2026-10-10T09:00:00Z', GIT_COMMITTER_DATE: '2026-10-10T09:00:00Z' } });
  expect((await cli(['scan', '--no-ingest', '--no-root'], dir, { ...process.env, CLAUDE_CONFIG_DIR: join(dir, 'no-claude') })).code).toBe(0);
  const readFile = async (path: string) => {
    const lines = execFileSync('git', ['cat-file', 'blob', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).split('\n');
    if (lines.at(-1) === '') lines.pop();
    return { ok: true as const, blobSha: execFileSync('git', ['rev-parse', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).trim(), lines };
  };
  const server = await startServer({
    stateDir: join(dir, '.git', 'commet'), webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => readFog(dir), unseen: (q) => readUnseen(dir, q), diff: (q, s) => readDiff(dir, q, s), chart: (a) => applyChart(dir, a),
    agent: { status: async () => granted, consent: async () => granted },
    drill: drillRoutes({ repoDir: dir, readFile, plan: async (i) => { asked.push(i); return { ok: true, drill: plant(i), cached: false, model: 'haiku' }; } }),
  });
  servers.push(server);
  return { dir, server, asked };
}


const status = (dir: string) => [execFileSync('git', ['status', '--porcelain=v1', '--untracked-files=all'], { cwd: dir, encoding: 'utf8' }), readFileSync(join(dir, '.git', 'index')).toString('base64')];

/** The panels redesign: the review card keeps its baseline, start-here list, drill, connections and chain behind one "details" row. */
const openMore = async (page: Page) => { if (!(await page.$('#panel details.card-more[open]'))) await page.click('#panel details.card-more > summary'); };

test.describe('#206 incident drills', () => {
  test('a whole drill: a wrong planet, a hint, the right planet, the file, the line by keyboard, the diff, the file cleared', async ({ page }) => {
    const f = await fixture();
    const before = status(f.dir);
    await page.goto(f.server.url);
    await openReview(page); // map chrome C: the review panel starts closed; the corner HUD's count opens it
    await page.waitForSelector('#panel:not([hidden]) li button');
    await openMore(page);
    await page.click('#panel button[data-key="dismiss"]');
    await page.click('#panel button[data-key="drill"]');
    await page.waitForSelector('#drill:not([hidden]) .prompt');
    expect(await page.$eval('#drill .prompt', (p) => p.textContent)).toBe('Incident: The totals are wrong after every save.');
    expect(await page.$eval('#drill .error', (p) => p.textContent)).toBe(`TypeError: ${MARK}`);
    const target = f.asked[0]!;
    const home = (await openFogSource(f.dir)).base.home.get(target.fileId) ?? null;
    const layout = JSON.parse(readFileSync(join(f.dir, '.git', 'commet', 'layout.json'), 'utf8')) as { planets: { dirId: string; path: string }[] };
    // The file isn't named anywhere on the page yet.
    expect(await page.$eval('#drill', (d) => d.textContent ?? '')).not.toContain(target.path);
    if (home !== null) {
      // Free flight means the star: the wrong answer for a planet's file.
      await page.click('#drill button[data-key="here"]');
      await expect(page.locator('#drill .verdict')).toHaveText('Not on that planet.');
      await page.click('#drill button[data-key="hint"]');
      await expect(page.locator('#drill')).toContainText('Hint: Look in the folder with the numbers.');
      await expect(page.locator('#drill')).toContainText('hints used: 1');
      const name = layout.planets.find((p) => p.dirId === home)!.path;
      await page.focus('#view');
      for (let i = 0; i < 4 && (await page.$eval('#drill button[data-key="here"]', (b) => b.textContent)) !== `it's on ${name}`; i++) await page.keyboard.press(']');
      await expect(page.locator('#drill button[data-key="here"]')).toHaveText(`it's on ${name}`);
      // Flying kept the keyboard on the map: the panel's redraw never took it.
      expect(await page.evaluate(() => document.activeElement?.id)).toBe('view');
    }
    await page.click('#drill button[data-key="here"]');
    await page.waitForSelector(`#drill button[data-key="file:${target.fileId}"]`);
    await page.click(`#drill button[data-key="file:${target.fileId}"]`);
    // The read-only bugged copy: the planted line is there, and nowhere on disk.
    const n = target.lines.findIndex((l) => l.trim() !== '') + 1;
    await page.waitForSelector(`#drill .line[data-line="${n}"]`);
    expect(await page.$eval(`#drill .line[data-line="${n}"] .text`, (t) => t.textContent)).toContain(MARK);
    await page.focus('#drill .file');
    for (let i = 1; i < n; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator('#drill .win')).toHaveText(`Bug found in ${target.path}. Fog cleared over it.`);
    await expect(page.locator('#drill .diff .del')).toContainText(target.lines[n - 1]!);
    await expect(page.locator('#drill .diff .add')).toContainText(MARK);
    // AC3: afterwards the real file, read-only, every other line as it is, with the bug's line scrolled into view.
    await expect(page.locator('#drill .diff .ctx')).toHaveCount(target.lines.length - 1);
    expect(await page.$eval('#drill .diff', (pre) => {
      const b = pre.querySelector('[data-key="bug"]')!.getBoundingClientRect(), p = pre.getBoundingClientRect();
      return b.height > 0 && b.top >= p.top && b.bottom <= p.bottom;
    })).toBe(true);
    await expect.poll(async () => (await readFog(f.dir)).files.find((x) => x.fileId === target.fileId)?.state).toBe('clear');
    expect(status(f.dir)).toEqual(before);
    expect(readFileSync(join(f.dir, target.path), 'utf8')).not.toContain(MARK);
    // Readable at 1280×720, and closing gives focus back to the button that started it.
    const box = await page.$eval('#drill', (e) => { const r = e.getBoundingClientRect(); return { right: r.right, bottom: r.bottom }; });
    expect(box.right).toBeLessThanOrEqual(1280);
    expect(box.bottom).toBeLessThanOrEqual(720);
    await page.click('#drill button[data-key="done"]');
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-key'))).toBe('drill');
  });

  test('giving up shows the bug and clears nothing', async ({ page }) => {
    const f = await fixture();
    await page.goto(f.server.url);
    await openReview(page); // map chrome C: the review panel starts closed; the corner HUD's count opens it
    await page.waitForSelector('#panel:not([hidden]) li button');
    await openMore(page);
    await page.click('#panel button[data-key="dismiss"]');
    await page.click('#panel button[data-key="drill"]');
    await page.waitForSelector('#drill .prompt');
    await page.click('#drill button[data-key="reveal"]');
    const target = f.asked[0]!;
    await expect(page.locator('#drill')).toContainText(`The bug was in ${target.path}`);
    expect((await readFog(f.dir)).files.find((x) => x.fileId === target.fileId)?.state).not.toBe('clear');
  });
});
