// #185 probe (opt-in, `npx playwright test -c test/render/probe.config.ts live-head`): what the built
// view does when `commet open`'s scan pair is damaged to a 50-hex head, which the server announces
// (src/server/server.ts `liveEvent`) though every route derived from the snapshot refuses it. Real
// repo, real `runOpen` wiring, the built dist/web. Records the view's API requests (route, query
// keys and `at` length only, never the token), the status line and the error box; prints a summary.
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { runOpen } from '../../src/cli/open.js';
import { WEB_DIST } from '../../src/core/contract/api.js';
import { writeAtomic } from '../../src/state/io.js';
import { cli } from '../fixtures/cli.js';
import { miniRepo } from '../fixtures/mini.js';
import { removeTempDirs } from '../fixtures/tmp.js';

const WEB = join(import.meta.dirname, '../..', WEB_DIST);
const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude') };
const URL_LINE = /^Commet is open at (http:\/\/127\.0\.0\.1:\d+\/#t=[A-Za-z0-9_-]{43})$/m;
const later = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test.afterAll(() => removeTempDirs());

test('the view against a scan pair damaged to a 50-hex head (#185)', async ({ page }) => {
  const repo = miniRepo([{ id: 'c1', at: '2026-10-01T09:00:00Z', path: 'aa/one.ts', lines: ['export const one = 1;'] },
    { id: 'c2', at: '2026-10-01T10:00:00Z', path: 'bb/two.ts', lines: ['export const two = 2;'] }]);
  expect((await cli(['scan', '--no-ingest', '--no-root'], repo.dir, env)).code).toBe(0);
  const state = join(repo.dir, '.git', 'commet');
  const [snap, layout] = [readFileSync(join(state, 'snapshot.json'), 'utf8'), readFileSync(join(state, 'layout.json'), 'utf8')];
  const head = repo.sha['c2']!;
  const bad = head + 'e'.repeat(10);

  let out = '';
  const ac = new AbortController();
  const done = runOpen(['--no-open'], { stdout: (t) => (out += t), stderr: () => {}, cwd: repo.dir, env }, { signal: ac.signal, webRoot: WEB, pollMs: 100, rescan: null });
  await expect.poll(() => URL_LINE.test(out), { timeout: 20_000 }).toBe(true);
  const url = URL_LINE.exec(out)![1]!;

  type Seen = { route: string; keys: string; atLen: number | null; status: number };
  const seen: Seen[] = [];
  page.on('response', (r) => {
    const u = new URL(r.url());
    if (!u.pathname.startsWith('/api/') || u.pathname === '/api/events') return;
    const at = u.searchParams.get('at');
    seen.push({ route: u.pathname, keys: [...u.searchParams.keys()].join(','), atLen: at === null ? null : at.length, status: r.status() });
  });
  const consoleErrors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 160)); });
  const status = () => page.$eval('#status', (s) => s.textContent ?? '');
  const errorBox = () => page.$eval('#error', (e) => ((e as HTMLElement).hidden ? '' : (e.textContent ?? '').slice(0, 300)));
  const summary = (label: string, from: number) => ({ label, requests: seen.slice(from), status: '', error: '' });

  try {
    await page.goto(url);
    await expect.poll(() => seen.some((s) => s.route === '/api/fog' && s.status === 200), { timeout: 30_000 }).toBe(true);
    await later(2000);
    const before = summary('loaded', 0);
    [before.status, before.error] = [await status(), await errorBox()];

    // Damage: the same pair, its head 50 hex in both files (#64's pair check still matches).
    const mark = seen.length;
    writeAtomic(join(state, 'snapshot.json'), snap.replaceAll(head, bad));
    writeAtomic(join(state, 'layout.json'), layout.replaceAll(head, bad));
    await later(4000);
    const damaged = summary('damaged, 4 s', mark);
    [damaged.status, damaged.error] = [await status(), await errorBox()];
    // A loop would keep requesting: count again after another quiet 4 s.
    const quiet = seen.length;
    await later(4000);
    const loop = { label: 'damaged, next 4 s (a loop would request here)', requests: seen.slice(quiet).length };
    // What the review panel offers now, and what a click sends (its head is the fog's).
    const panel = await page.$eval('#panel', (p) => ((p as HTMLElement).hidden ? '(hidden)' : (p.textContent ?? '').replace(/\s+/g, ' ').slice(0, 300)));
    const fileButton = await page.$('#panel li button');
    const clickMark = seen.length;
    if (fileButton) { await fileButton.click(); await later(2000); }
    const click = { label: 'clicked the first file in the panel', clicked: fileButton !== null, requests: seen.slice(clickMark), status: await status() };

    const repairMark = seen.length;
    writeAtomic(join(state, 'snapshot.json'), snap);
    writeAtomic(join(state, 'layout.json'), layout);
    await later(4000);
    const repaired = summary('repaired, 4 s', repairMark);
    [repaired.status, repaired.error] = [await status(), await errorBox()];

    console.log(`LIVE-HEAD-PROBE ${JSON.stringify({ headLen: head.length, badLen: bad.length, before, damaged, loop, panel, click, repaired, consoleErrors }, null, 1)}`);
  } finally {
    ac.abort();
    await done;
  }
});
