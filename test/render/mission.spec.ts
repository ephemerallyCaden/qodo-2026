// #203: a whole mission in the built view (dist/web, global-setup.ts) at 1280×720, against a real
// `startServer` on a temp repo, the quiz routes over a fake bridge serving a recorded-shape pool
// (test/fixtures/quiz.ts): start it from a planet's panel, answer a choice question, point at a line by
// mouse and by keyboard, pass, and see the file cleared, with the HUD never covered. Not a render check:
// it drives the panel, which only a browser can (Vitest has no DOM).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { WEB_DIST } from '../../src/core/contract/api.js';
import type { AgentStatus } from '../../src/core/contract/agent.js';
import { fileIdOf } from '../../src/core/fog/index.js';
import { newToken } from '../../src/server/guard.js';
import { quizRoutes } from '../../src/server/quiz.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { applyChart, readFog } from '../../src/state/chart.js';
import { readDaily } from '../../src/state/daily.js';
import { readDiff, readUnseen } from '../../src/state/diff.js';
import { cli } from '../fixtures/cli.js';
import { fakeBridge, poolFor, RIGHT_CHOICE } from '../fixtures/quiz.js';
import { realTempDir, removeTempDirs } from '../fixtures/tmp.js';
import { openReview } from './harness.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const STAR = 'the star: root files and unmatched tests';
const ONE = ['export function one() {', '  const a = 1;', '  const b = 2;', '  return a + b;', '}', '', 'export const two = one() + 1;', 'export const three = two + 1;'];

const servers: CommetServer[] = [];
test.afterEach(async () => {
  for (const s of servers.splice(0)) await s.close();
});
test.afterAll(() => removeTempDirs());

const granted: AgentStatus = { ok: true, consent: 'granted', available: true, capLeft: 40, dailyCap: 40, model: 'haiku', recorded: false };

/** A repo with planets aa (two files) and bb (one) and a README, all fogged; served with the quiz. */
async function fixture(): Promise<{ dir: string; server: CommetServer }> {
  const dir = realTempDir('commet-mission-');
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
  const stateDir = join(dir, '.git', 'commet');
  const readFile = async (path: string) => {
    const lines = execFileSync('git', ['cat-file', 'blob', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).split('\n');
    if (lines.at(-1) === '') lines.pop();
    return { ok: true as const, blobSha: execFileSync('git', ['rev-parse', `HEAD:${path}`], { cwd: dir, encoding: 'utf8' }).trim(), lines };
  };
  const server = await startServer({
    stateDir, webRoot: WEB, port: 0, token: newToken(), pollMs: 100,
    fog: () => readFog(dir), unseen: (q) => readUnseen(dir, q), diff: (q, s) => readDiff(dir, q, s), chart: (a) => applyChart(dir, a),
    agent: { status: async () => granted, consent: async () => granted },
    quiz: quizRoutes({ repoDir: dir, stateDir, bridge: fakeBridge(), readFile }),
    daily: () => readDaily(dir, '2026-12-02'),
  });
  servers.push(server);
  return { dir, server };
}

const heading = (page: Page) => page.$eval('#panel h2 .sr', (h) => h.textContent);
/** The panels redesign: the review card keeps its baseline, start-here list, drill, connections and chain behind one "details" row. */
const openMore = async (page: Page) => { if (!(await page.$('#panel details.card-more[open]'))) await page.click('#panel details.card-more > summary'); };
/** The panels redesign: a choice is picked, then sent with the card's ANSWER. */
const answerChoice = async (page: Page, choice: number) => {
  await page.click(`#mission button[data-key="choice:${choice}"]`);
  await page.click('#mission button[data-key="answer"]');
};
const rect = (page: Page, sel: string) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; });

async function focusPlanet(page: Page, url: string, name: string): Promise<void> {
  await page.goto(url);
  await openReview(page); // map chrome C: the review panel starts closed; the corner HUD's count opens it
  await page.waitForSelector('#panel:not([hidden]) li button');
  await openMore(page);
  await page.click('#panel button[data-key="dismiss"]');
  await page.focus('#view');
  for (let i = 0; i < 4 && (await heading(page)) !== name; i++) {
    await page.keyboard.press(']');
    await expect.poll(() => heading(page)).not.toBe(STAR);
  }
  await expect.poll(() => heading(page)).toBe(name);
}

test.describe('#203 missions', () => {
  test('a whole mission: start, a choice, a line by mouse and by keyboard, pass, the file cleared', async ({ page }) => {
    const f = await fixture();
    const pool = poolFor('aa/one.ts', ONE);
    await focusPlanet(page, f.server.url, 'aa');
    await page.click('#panel button[data-key="mission"]');
    await page.waitForSelector('#mission:not([hidden]) .prompt');
    expect(await page.$eval('#mission h2', (h) => h.textContent)).toBe('Mission: chart aa/one.ts');
    // Every question is answered right; point questions alternate mouse and keyboard.
    let byKey = false;
    const seen: string[] = [];
    for (let n = 0; n < 5; n++) {
      const prompt = await page.$eval('#mission .prompt', (p) => p.textContent ?? '');
      seen.push(prompt);
      const q = pool.find((x) => x.prompt === prompt)!;
      expect(q, prompt).toBeTruthy();
      // The answer and the cite are nowhere on the page before it's answered.
      expect(await page.$('#mission .cite')).toBeNull();
      if (q.kind === 'choice') {
        expect(await page.$$eval('#mission .choices button', (bs) => bs.length)).toBe(4);
        await answerChoice(page, RIGHT_CHOICE);
      } else {
        await page.waitForSelector(`#mission .line[data-line="${ONE.length}"]`);
        if (byKey) {
          await page.focus('#mission .file');
          for (let i = 1; i < q.cite.startLine; i++) await page.keyboard.press('ArrowDown');
          expect(await page.$eval('#mission .file', (e) => e.getAttribute('aria-activedescendant'))).toBe(`mission-line-${q.cite.startLine}`);
          await page.keyboard.press('Enter');
        } else {
          await page.click(`#mission .line[data-line="${q.cite.startLine}"]`);
        }
        byKey = !byKey;
      }
      await page.waitForSelector('#mission .verdict');
      expect(await page.$eval('#mission .verdict', (v) => v.textContent)).toBe('Right.');
      // The explanation and the cited lines, from the file at HEAD.
      expect(await page.$eval('#mission .cite .lines', (p) => p.textContent ?? '')).toContain(ONE[q.cite.startLine - 1]!.trim());
      expect(await page.evaluate(() => document.activeElement?.getAttribute('data-key'))).toBe('continue');
      await page.keyboard.press('Enter');
      if (await page.$('#mission .win')) break;
    }
    expect(seen.length).toBeGreaterThanOrEqual(3);
    expect(await page.$eval('#mission .win', (w) => w.textContent)).toBe('Fog cleared over aa/one.ts');
    // Cleared on disk, and the review panel's list no longer has it.
    await expect.poll(async () => (await readFog(f.dir)).files.find((x) => x.fileId === fileIdOf('aa/one.ts'))?.state).toBe('clear');
    // Readable at 1280×720: inside the window, under the HUD, never over a HUD control (#250).
    const m = await rect(page, '#mission');
    const hud = await rect(page, '#hud');
    expect(m.left).toBeGreaterThanOrEqual(0);
    expect(m.right).toBeLessThanOrEqual(1280);
    expect(m.bottom).toBeLessThanOrEqual(720);
    expect(m.top).toBeGreaterThanOrEqual(hud.bottom);
    // Closing gives focus back to the button that started it.
    await page.click('#mission button[data-key="done"]');
    await expect.poll(() => page.$eval('#mission', (e) => (e as HTMLElement).hidden)).toBe(true);
    await expect.poll(() => page.$$eval('#panel li button .sr', (xs) => xs.map((x) => (x.textContent ?? '').split(',')[0]))).toEqual(['aa/two.ts']);
  });

  test('a wrong answer explains itself, a flag replaces the question, and a failed mission clears nothing', async ({ page }) => {
    const f = await fixture();
    const pool = poolFor('aa/one.ts', ONE);
    await focusPlanet(page, f.server.url, 'aa');
    await page.focus('#panel button[data-key="mission"]');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#mission .prompt');
    const first = await page.$eval('#mission .prompt', (p) => p.textContent ?? '');
    await page.click('#mission button[data-key="flag"]');
    await expect.poll(() => page.$eval('#mission .prompt', (p) => p.textContent ?? '')).not.toBe(first);
    // Still nothing counted: every dot is open.
    expect(await page.$$eval('#mission .dot.right, #mission .dot.wrong', (d) => d.length)).toBe(0);
    for (let n = 0; n < 6 && !(await page.$('#mission button[data-key="retry"]')); n++) {
      const prompt = await page.$eval('#mission .prompt', (p) => p.textContent ?? '');
      const q = pool.find((x) => x.prompt === prompt)!;
      if (q.kind === 'choice') await answerChoice(page, (RIGHT_CHOICE + 1) % 4);
      else {
        await page.waitForSelector('#mission .line[data-line="1"]');
        await page.click(`#mission .line[data-line="${q.cite.startLine === 1 ? 2 : 1}"]`);
      }
      await page.waitForSelector('#mission .verdict');
      expect(await page.$eval('#mission .verdict', (v) => v.textContent)).toBe('Not quite.');
      if (q.kind === 'choice') expect(await page.$eval('#mission', (e) => e.textContent ?? '')).toContain(`The answer: ${q.choices![RIGHT_CHOICE]}`);
      expect(await page.$('#mission .cite .lines')).not.toBeNull();
      await page.click('#mission button[data-key="continue"]');
    }
    expect(await page.$eval('#mission', (e) => e.textContent ?? '')).toContain('Not cleared yet');
    expect((await readFog(f.dir)).files.find((x) => x.fileId === fileIdOf('aa/one.ts'))?.state).toBe('fogged');
    // Escape ends it; focus returns to the panel's button.
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-key'))).toBe('mission');
  });

  test('today\'s mission (#205): a HUD chip that starts the quiz, done once passed', async ({ page }) => {
    const f = await fixture();
    const want = (await readDaily(f.dir, '2026-12-02')).mission!;
    const lines = execFileSync('git', ['cat-file', 'blob', `HEAD:${want.path}`], { cwd: f.dir, encoding: 'utf8' }).replace(/\n$/, '').split('\n');
    const pool = poolFor(want.path, lines);
    await page.goto(f.server.url);
    await page.waitForSelector('#daily:not([hidden]) button');
    expect(await page.$eval('#daily button', (b) => b.textContent)).toBe(`Today's mission: chart ${want.path}`);
    // In the HUD's column, inside the window at 1280×720, clear of every HUD control and of the review panel (#250).
    const chip = await rect(page, '#daily');
    expect(chip.right).toBeLessThanOrEqual(1280);
    const apart = (a: typeof chip, b: typeof chip) => a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right;
    // Every control the HUD has (whatever its settings are), and the review panel.
    const controls = await page.$$eval('#hud > :not(#daily):not(#counts)', (es) => es.map((e) => {
      const r = e.getBoundingClientRect();
      return { name: e.id || e.tagName, at: { left: r.left, top: r.top, right: r.right, bottom: r.bottom } };
    }));
    expect(controls.length).toBeGreaterThan(0);
    for (const c of [...controls, { name: '#panel', at: await rect(page, '#panel') }]) expect(apart(c.at, chip), c.name).toBe(true);
    await page.click('#daily button');
    await page.waitForSelector('#mission .prompt');
    expect(await page.$eval('#mission h2', (h) => h.textContent)).toBe(`Mission: chart ${want.path}`);
    for (let n = 0; n < 5 && !(await page.$('#mission .win')); n++) {
      const prompt = await page.$eval('#mission .prompt', (p) => p.textContent ?? '');
      const q = pool.find((x) => x.prompt === prompt)!;
      if (q.kind === 'choice') await answerChoice(page, RIGHT_CHOICE);
      else {
        await page.waitForSelector(`#mission .line[data-line="${q.cite.startLine}"]`);
        await page.click(`#mission .line[data-line="${q.cite.startLine}"]`);
      }
      await page.click('#mission button[data-key="continue"]');
    }
    await page.waitForSelector('#mission .win');
    await expect.poll(() => page.$eval('#daily', (d) => d.textContent ?? ''), { timeout: 10_000 }).toBe(`Today's mission done: ${want.path}`);
  });

  test('no "start mission" on a body with nothing left to understand (Qodo e7e4a5a3)', async ({ page }) => {
    const f = await fixture();
    const pool = poolFor('bb/three.ts', ['three']);
    await focusPlanet(page, f.server.url, 'bb');
    await page.click('#panel button[data-key="mission"]');
    for (let n = 0; n < 5 && !(await page.$('#mission .win')); n++) {
      await page.waitForSelector('#mission .prompt');
      const prompt = await page.$eval('#mission .prompt', (p) => p.textContent ?? '');
      const q = pool.find((x) => x.prompt === prompt)!;
      if (q.kind === 'choice') await answerChoice(page, RIGHT_CHOICE);
      else {
        await page.waitForSelector('#mission .line[data-line="1"]');
        await page.click('#mission .line[data-line="1"]');
      }
      await page.click('#mission button[data-key="continue"]');
    }
    await expect(page.locator('#mission .win')).toHaveText('Fog cleared over bb/three.ts');
    await page.click('#mission button[data-key="done"]');
    // bb's one file is clear: its start list is empty, and so is the button.
    await expect(page.locator('#panel button[data-key="mission"]')).toHaveCount(0);
    await expect(page.locator('#panel button[data-key="close"]')).toHaveCount(1);
  });
});
