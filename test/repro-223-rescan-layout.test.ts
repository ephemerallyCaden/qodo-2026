// #223 reproduction: rescan.test.ts 'a failed rescan is said on stderr and to the view, … and the next good
// one says so' ends by connecting a new view after the recovery and asserting it hears nothing in 100 ms.
// The test waits for the good scan's `snapshot` event (and the `rescan` recovery) but never for its
// `layout` event. The server announces the pair as two events: one watcher check (src/server/watch.ts
// scanOnce, names in STATE_FILES order: snapshot.json, then layout.json) broadcasts `snapshot`, then
// awaits lstat + realpath + open + stat + read of layout.json before it broadcasts `layout`. Measured
// locally, 12 runs: layout lands 0.4–1.3 ms after snapshot, and the recovery `rescan` event usually comes
// first (10 of 12 runs, up to 58 ms before the snapshot). So when the test's 20 ms waitFor tick lands
// between the two broadcasts, the new view connects before the layout check finishes and receives
// `{ type: 'layout', head: <new head> }`: CI failed this way twice in 826 check-job attempts (11-17 and
// 11-25). The event is accurate news (the layout changed and the view refetches it); the test's
// "nothing more" assertion is wrong, so it is a test bug, not a product race.
//
// Forced interleaving: a mock of node:fs/promises holds the watcher's lstat of layout.json once the
// new snapshot.json is on disk, and lets it go only after the new view has connected. The `repro` is the
// failing test's own last step and FAILS ON CURRENT CODE (it.fails keeps the suite green). The plain `it`
// is the fix's shape under the same hold: wait for the layout event with the new head too before
// connecting, and the new view hears nothing. `REPRO_SHOW=1 npx vitest run test/repro-223-rescan-layout.test.ts`.
import { createRequire } from 'node:module';
import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { runOpen } from '../src/cli/open.js';
import type { RescanCommand } from '../src/cli/rescan.js';
import { API, TOKEN_HEADER } from '../src/core/contract/api.js';
import { cli } from './fixtures/cli.js';
import { git, hookRepo, mkdirp, tempDir } from './fixtures/hooks.js';
import { liveEvents, openStream, waitFor } from './fixtures/http.js';

/** Holds the first lstat of layout.json seen after snapshot.json was replaced (its inode changed). */
const hold = vi.hoisted(() => {
  const h = { snapshotIno: -1, held: 0, release: () => {}, gate: Promise.resolve() };
  return Object.assign(h, {
    arm(snapshotIno: number) {
      h.snapshotIno = snapshotIno;
      h.held = 0;
      h.gate = new Promise<void>((r) => {
        h.release = r;
        setTimeout(r, 20_000).unref(); // never hang the run
      });
    },
  });
});
vi.mock('node:fs/promises', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:fs/promises')>();
  const { lstatSync: lstatNow } = await import('node:fs');
  const lstat = (async (file: Parameters<typeof real.lstat>[0], ...rest: unknown[]) => {
    const p = String(file);
    if (hold.snapshotIno >= 0 && basename(p) === 'layout.json' && basename(dirname(p)) === 'commet') {
      const snap = lstatNow(join(dirname(p), 'snapshot.json'), { throwIfNoEntry: false });
      if (snap && snap.ino !== hold.snapshotIno) {
        hold.snapshotIno = -1;
        hold.held++;
        await hold.gate;
      }
    }
    return (real.lstat as (...a: unknown[]) => ReturnType<typeof real.lstat>)(file, ...rest);
  }) as typeof real.lstat;
  return { ...real, lstat, default: { ...real, lstat } };
});

const repro = process.env['REPRO_SHOW'] === '1' ? it : it.fails;
const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude') };
const URL_LINE = /^Commet is open at http:\/\/127\.0\.0\.1:(\d+)\/#t=([A-Za-z0-9_-]{43})$/m;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const VITE_NODE = join(createRequire(createRequire(import.meta.url).resolve('vitest/package.json')).resolve('vite-node/package.json'), '..', 'vite-node.mjs');
const REAL_SCAN: RescanCommand = { node: process.execPath, argv: [VITE_NODE, join(import.meta.dirname, '..', 'src', 'cli.ts')] };
let n = 0;
const commit = (dir: string, file: string) => {
  n++;
  mkdirp(join(dir, 'src'));
  writeFileSync(join(dir, file), `export const v = ${n};\n`);
  git(dir, ['add', '--', file]);
  git(dir, ['commit', '-q', '-m', `change ${n}`], { GIT_AUTHOR_DATE: '2026-10-02T09:00:00Z', GIT_COMMITTER_DATE: '2026-10-02T09:00:00Z' });
  return git(dir, ['rev-parse', 'HEAD']);
};

/** rescan.test.ts's scenario up to the good rescan's commit: a failed rescan, then config.json restored. */
async function failedThenGood() {
  const dir = hookRepo();
  commit(dir, 'src/a.ts');
  expect((await cli(['scan', '--no-ingest', '--no-root'], dir, env)).code).toBe(0);
  const configFile = join(dir, '.git', 'commet', 'config.json');
  const saved = readFileSync(configFile);
  writeFileSync(configFile, '{ damaged');
  let out = '';
  const ac = new AbortController();
  const web = tempDir('commet-repro223-web-');
  writeFileSync(join(web, 'index.html'), '<!doctype html><title>commet view</title>');
  const done = runOpen(['--no-open'], { stdout: (t) => (out += t), stderr: () => {}, cwd: dir, env },
    { signal: ac.signal, webRoot: web, pollMs: 100, settleMs: 100, rescan: REAL_SCAN });
  await waitFor(() => URL_LINE.test(out), 20_000, 'the URL');
  const m = URL_LINE.exec(out)!;
  const port = Number(m[1]);
  const auth = { [TOKEN_HEADER]: m[2]! };
  const stream = openStream(port, API.events, auth);
  await waitFor(() => stream.text().includes(': commet live updates'), 10_000, 'the event stream');
  const events = () => liveEvents(stream.text()) as { type: string; head?: string; ok?: boolean }[];
  commit(dir, 'src/b.ts');
  await waitFor(() => events().some((e) => e.type === 'rescan'), 60_000, 'the failed rescan');
  writeFileSync(configFile, saved);
  hold.arm(lstatSync(join(dir, '.git', 'commet', 'snapshot.json')).ino);
  const head = commit(dir, 'src/c.ts');
  await waitFor(() => events().some((e) => e.type === 'snapshot' && e.head === head), 60_000, 'the good rescan');
  await waitFor(() => events().filter((e) => e.type === 'rescan').length === 2, 10_000, 'the recovery event');
  return { port, auth, head, events, stop: async () => (stream.close(), ac.abort(), hold.release(), done) };
}

repro('a view that connects after the recovery hears nothing (rescan.test.ts:473-476), with the layout check still in flight', async () => {
  const s = await failedThenGood();
  try {
    expect(hold.held).toBe(1);
    const after = openStream(s.port, API.events, s.auth);
    await waitFor(() => after.text().includes(': commet live updates'), 10_000, 'a view after the recovery');
    hold.release(); // the layout check finishes now, as a slow one does on a loaded runner
    await sleep(100);
    // Current test: receives [{ type: 'layout', head: <the good scan's head> }].
    expect(liveEvents(after.text())).toEqual([]);
    after.close();
  } finally {
    expect(await s.stop()).toBe(0);
  }
}, 240_000);

it('the fix\'s shape: once the layout event with the new head is in too, a view that connects after hears nothing', async () => {
  const s = await failedThenGood();
  try {
    expect(hold.held).toBe(1);
    setTimeout(() => hold.release(), 300); // the same slow layout check, released before anyone connects
    await waitFor(() => s.events().some((e) => e.type === 'layout' && e.head === s.head), 10_000, 'the good scan\'s layout');
    const after = openStream(s.port, API.events, s.auth);
    await waitFor(() => after.text().includes(': commet live updates'), 10_000, 'a view after the recovery');
    await sleep(100);
    expect(liveEvents(after.text())).toEqual([]);
    after.close();
  } finally {
    expect(await s.stop()).toBe(0);
  }
}, 240_000);
