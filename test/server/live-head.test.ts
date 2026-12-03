// #185: the event stream must name only heads the API's own SHA check accepts. `liveEvent`
// (src/server/server.ts) tests a head with /^[0-9a-f]{40,64}$/, while every route's `at` check
// (src/server/guard.ts) and every reader of the snapshot (src/state/chart.ts) take exactly 40 or 64
// hex digits. So a damaged snapshot or layout whose head is 41–63 hex is announced to the view, which
// then refetches routes that answer it a 500 (state error), and an `at=` with that head is a 400.
// Every case is a real round trip on a 127.0.0.1 socket.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runOpen } from '../../src/cli/open.js';
import { API, TOKEN_HEADER } from '../../src/core/contract/api.js';
import type { BeaconView } from '../../src/core/contract/beacons.js';
import type { FogView } from '../../src/core/contract/fog.js';
import { newToken } from '../../src/server/guard.js';
import { startServer } from '../../src/server/server.js';
import { writeAtomic } from '../../src/state/io.js';
import { cli } from '../fixtures/cli.js';
import { miniFog } from '../fixtures/contract/mini.js';
import { liveEvents, openStream, req, waitFor } from '../fixtures/http.js';
import { miniRepo } from '../fixtures/mini.js';
import { realTempDir } from '../fixtures/tmp.js';

const HEAD_A = 'a'.repeat(40);
const HEAD_B = 'b'.repeat(40);
const HEAD_256 = 'c'.repeat(64);
/** Hex, but neither SHA-1 (40) nor SHA-256 (64) long: guard.ts refuses every one as an `at`. */
const MALFORMED = [41, 50, 63].map((n) => 'd'.repeat(n));
const snapshotJson = (head: string) => JSON.stringify({ schemaVersion: '0.2', repo: { repoId: 'r', head } });
const layoutJson = (head: string, roots: string[] = []) => JSON.stringify({ schemaVersion: 'layout.1', source: { repoId: 'r', head, roots } });

async function served(snapshotHead: string, o: { fog?: () => Promise<FogView>; beacons?: () => Promise<BeaconView> } = {}) {
  const root = realTempDir('commet-livehead-');
  const state = join(root, 'state');
  mkdirSync(state, { mode: 0o700 });
  writeFileSync(join(state, 'snapshot.json'), snapshotJson(snapshotHead));
  writeFileSync(join(state, 'layout.json'), layoutJson(snapshotHead));
  const token = newToken();
  const server = await startServer({ stateDir: state, webRoot: join(root, 'no-web'), port: 0, token, pollMs: 100, ...o });
  const stream = openStream(server.port, API.events, { [TOKEN_HEADER]: token });
  expect(await stream.status).toBe(200);
  await waitFor(() => stream.text().includes(': commet live updates'), 10_000, 'stream open');
  const events = () => liveEvents(stream.text());
  return { state, token, server, events, close: async () => (stream.close(), server.close()) };
}

describe('live events name only a head the API accepts (#185)', () => {
  it('the API refuses each malformed head as an `at`, and takes a 40- or 64-hex one', async () => {
    const s = await served(HEAD_A);
    try {
      const at = async (head: string) => (await req(s.server.port, { path: `${API.unseen}?home=star&at=${head}`, headers: { [TOKEN_HEADER]: s.token } })).status;
      // 501: the query passed guard.ts, and this server has no unseen route wired.
      expect([await at(HEAD_A), await at(HEAD_256)]).toEqual([501, 501]);
      for (const head of MALFORMED) expect([head.length, await at(head)]).toEqual([head.length, 400]);
    } finally {
      await s.close();
    }
  });

  it('a snapshot with a malformed head announces nothing (no snapshot event, no fog event)', async () => {
    const s = await served(HEAD_A, { fog: async () => ({ ...miniFog, head: HEAD_B }) });
    try {
      let sentinels = 0;
      for (const head of MALFORMED) {
        writeAtomic(join(s.state, 'snapshot.json'), snapshotJson(head));
        // The watcher reads snapshot.json before layout.json on every check, so an event for the bad
        // snapshot would arrive before this layout's.
        writeAtomic(join(s.state, 'layout.json'), layoutJson(HEAD_B, [`r${++sentinels}`]));
        await waitFor(() => s.events().filter((x) => (x as { type: string }).type === 'layout').length >= sentinels, 10_000, `sentinel ${sentinels}`);
      }
      expect(s.events()).toEqual(MALFORMED.map(() => ({ type: 'layout', head: HEAD_B })));
    } finally {
      await s.close();
    }
  });

  it('a layout with a malformed head announces nothing', async () => {
    const s = await served(HEAD_A, { fog: async () => ({ ...miniFog, head: HEAD_A }) });
    try {
      let sentinels = 0;
      for (const head of MALFORMED) {
        writeAtomic(join(s.state, 'layout.json'), layoutJson(head));
        // chart.json is checked after layout.json, and its change announces the fog.
        writeAtomic(join(s.state, 'chart.json'), JSON.stringify({ n: ++sentinels }));
        await waitFor(() => s.events().filter((x) => (x as { type: string }).type === 'fog').length >= sentinels, 10_000, `sentinel ${sentinels}`);
      }
      expect(s.events()).toEqual(MALFORMED.map(() => ({ type: 'fog', head: HEAD_A })));
    } finally {
      await s.close();
    }
  });

  it('a malformed head at startup is never the fallback head of a fog or beacons event', async () => {
    // The fog can't be read (the damaged snapshot), so a chart.json change falls back to the last head.
    const s = await served(MALFORMED[1]!, { fog: async () => { throw new Error('damaged'); }, beacons: async () => ({ head: HEAD_B }) as BeaconView });
    try {
      writeAtomic(join(s.state, 'chart.json'), '{}');
      // beacons.json is checked after chart.json, so the fog fallback would come first.
      writeAtomic(join(s.state, 'beacons.json'), '{}');
      await waitFor(() => s.events().length >= 1 && s.events().some((e) => (e as { type: string }).type === 'beacons'), 10_000, 'beacons sentinel');
      expect(s.events()).toEqual([{ type: 'beacons', head: HEAD_B }]);
    } finally {
      await s.close();
    }
  });

  it('a 40- and a 64-hex head are still announced', async () => {
    const s = await served(HEAD_A);
    try {
      writeAtomic(join(s.state, 'snapshot.json'), snapshotJson(HEAD_256));
      await waitFor(() => s.events().length >= 1, 10_000, 'snapshot 256');
      writeAtomic(join(s.state, 'layout.json'), layoutJson(HEAD_256));
      await waitFor(() => s.events().length >= 2, 10_000, 'layout 256');
      writeAtomic(join(s.state, 'snapshot.json'), snapshotJson(HEAD_B));
      await waitFor(() => s.events().length >= 3, 10_000, 'snapshot B');
      expect(s.events()).toEqual([{ type: 'snapshot', head: HEAD_256 }, { type: 'layout', head: HEAD_256 }, { type: 'snapshot', head: HEAD_B }]);
    } finally {
      await s.close();
    }
  });
});

describe('`commet open` on a real repo whose scan pair is damaged to a 50-hex head (#185, end to end)', () => {
  const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude') };
  const URL_LINE = /^Commet is open at http:\/\/127\.0\.0\.1:(\d+)\/#t=([A-Za-z0-9_-]{43})$/m;

  it('announces no head its own routes refuse, and the routes keep refusing it', async () => {
    const repo = miniRepo([{ id: 'c1', at: '2026-10-01T09:00:00Z', path: 'src/a.ts', lines: ['export const a = 1;'] }]);
    expect((await cli(['scan', '--no-ingest', '--no-root'], repo.dir, env)).code).toBe(0);
    const state = join(repo.dir, '.git', 'commet');
    const [snap, layout] = [readFileSync(join(state, 'snapshot.json'), 'utf8'), readFileSync(join(state, 'layout.json'), 'utf8')];
    const head = repo.sha['c1']!;
    const bad = head + 'e'.repeat(10); // 50 hex: what a hand edit or a damaged file can hold, never git
    expect(snap).toContain(head);

    let out = '';
    const ac = new AbortController();
    const done = runOpen(['--no-open'], { stdout: (t) => (out += t), stderr: () => {}, cwd: repo.dir, env }, { signal: ac.signal, webRoot: join(repo.dir, 'no-web'), pollMs: 100, rescan: null });
    await waitFor(() => URL_LINE.test(out), 20_000, 'the URL');
    const [, port, token] = URL_LINE.exec(out)!;
    const get = (path: string) => req(Number(port), { path, headers: { [TOKEN_HEADER]: token! } });
    const stream = openStream(Number(port), API.events, { [TOKEN_HEADER]: token! });
    try {
      expect(await stream.status).toBe(200);
      await waitFor(() => stream.text().includes(': commet live updates'), 10_000, 'stream open');
      const events = () => liveEvents(stream.text());

      // The same scan pair, with its head damaged to 50 hex in both files (so #64's pair check matches).
      writeAtomic(join(state, 'snapshot.json'), snap.replaceAll(head, bad));
      writeAtomic(join(state, 'layout.json'), layout.replaceAll(head, bad));
      // Sentinels: with the fog unreadable, a chart.json change is announced at the last snapshot head the
      // server took. The watcher reads its files one at a time, so the check that sees the first chart may
      // have read snapshot.json before the damage (#185's flake: the damaged snapshot is never seen, and
      // its repair is no change). Checks run one at a time, so the one that sees the second chart, written
      // after the first one's event, began after that check ended: it reads the damaged pair.
      const chart = { schemaVersion: 'chart.2', charts: [], clears: [], baselines: [] };
      const fogs = () => events().filter((e) => (e as { type: string }).type === 'fog').length;
      writeAtomic(join(state, 'chart.json'), JSON.stringify(chart));
      await waitFor(() => fogs() >= 1, 10_000, 'the first chart sentinel');
      writeAtomic(join(state, 'chart.json'), JSON.stringify(chart, null, 1));
      await waitFor(() => fogs() >= 2, 10_000, 'the second chart sentinel');
      // What the view would fetch next: the raw layout is served, everything derived refuses it.
      expect((JSON.parse((await get(API.layout)).body) as { source: { head: string } }).source.head).toBe(bad);
      const fog = await get(API.fog);
      expect([fog.status, (JSON.parse(fog.body) as { error: string }).error]).toEqual([500,
        'state error: .git/commet/snapshot.json is damaged or from another commet version; run `commet scan`']);
      expect((await get(API.drones)).status).toBe(500);
      expect((await get(`${API.unseen}?home=star&at=${bad}`)).status).toBe(400);
      expect((await get(`${API.droneDetail}?key=s_0123456789abcd&at=${bad}`)).status).toBe(400);

      // Then the scan is repaired: only the good head is ever announced. One file at a time, for the same
      // reason: a check can read snapshot.json before its repair and layout.json after it.
      const announced = (e: unknown) => () => events().some((x) => JSON.stringify(x) === JSON.stringify(e));
      writeAtomic(join(state, 'snapshot.json'), snap);
      await waitFor(announced({ type: 'snapshot', head }), 10_000, 'the repaired snapshot');
      writeAtomic(join(state, 'layout.json'), layout);
      await waitFor(announced({ type: 'layout', head }), 10_000, 'the repaired layout');
      expect(events()).toEqual([{ type: 'fog', head }, { type: 'fog', head }, { type: 'snapshot', head }, { type: 'fog', head }, { type: 'layout', head }]);
    } finally {
      stream.close();
      ac.abort();
      expect(await done).toBe(0);
    }
  });
});
