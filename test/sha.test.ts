// #185: one full-commit-id check (src/core/sha.ts) for every head Commet takes. The live event
// stream (server.ts `liveEvent`), the API's `at` (guard.ts) and the snapshot and layout readers
// (state/chart.ts) must agree on every row, so the view is never told of a head it can't ask about.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { API, TOKEN_HEADER } from '../src/core/contract/api.js';
import { isSha } from '../src/core/sha.js';
import { newToken } from '../src/server/guard.js';
import { parseChartAction } from '../src/server/routes/chart.js';
import { parseUnseenQuery } from '../src/server/routes/diff.js';
import { startServer } from '../src/server/server.js';
import { readScanPair, readSnapshot } from '../src/state/chart.js';
import { writeAtomic } from '../src/state/io.js';
import { miniFog } from './fixtures/contract/mini.js';
import { liveEvents, openStream, waitFor } from './fixtures/http.js';
import { realTempDir } from './fixtures/tmp.js';

/** Every value is distinct, so each event the stream sends names its row. */
const ROWS: { label: string; head: string; ok: boolean }[] = [
  { label: '39 hex', head: '1'.repeat(39), ok: false },
  { label: '40 hex (SHA-1)', head: '2'.repeat(40), ok: true },
  { label: '41 hex', head: '3'.repeat(41), ok: false },
  { label: '63 hex', head: '4'.repeat(63), ok: false },
  { label: '64 hex (SHA-256)', head: '5'.repeat(64), ok: true },
  { label: '65 hex', head: '6'.repeat(65), ok: false },
  { label: '40 uppercase hex', head: 'A'.repeat(40), ok: false },
  { label: '64 uppercase hex', head: 'B'.repeat(64), ok: false },
  { label: '40 hex and a trailing newline', head: `${'7'.repeat(40)}\n`, ok: false },
  { label: '64 hex and a trailing newline', head: `${'8'.repeat(64)}\n`, ok: false },
];
/** A head no row uses: the readers' paired snapshot, and the fog sentinel's. */
const OTHER = 'e'.repeat(40);

const snapshotJson = (head: string) => JSON.stringify({ schemaVersion: '0.2', repo: { head, repoId: 'r', selfPersonIds: [] }, files: [], dirs: [], commits: [] });
const layoutJson = (head: string) => JSON.stringify({ schemaVersion: 'layout.1', source: { head, repoId: 'r', roots: [] } });

/** Whether the state readers take `head`: a snapshot of it, and a layout of it beside another snapshot. */
async function readersTake(head: string): Promise<{ snapshot: boolean; layout: boolean }> {
  const dir = realTempDir('commet-sha-');
  writeFileSync(join(dir, 'snapshot.json'), snapshotJson(head));
  const snapshot = await readSnapshot(dir).then(() => true, () => false);
  writeFileSync(join(dir, 'snapshot.json'), snapshotJson(OTHER));
  writeFileSync(join(dir, 'layout.json'), layoutJson(head));
  // A layout head the reader takes is at worst another scan's (#64); one it refuses is damaged.
  const layout = await readScanPair(dir).then(() => true, (e: Error) => !e.message.includes('layout.json is damaged'));
  return { snapshot, layout };
}

// #270, Rule 9: src/** checks a full commit or blob id only through isSha. A hex class (any spelling
// of a-f) quantified at exactly 40 or 64, or from 40 or 64 upwards, is a local copy of its pattern.
// Abbreviated ids (`{7,64}`) and the f_/d_/s_/p_ ids (`{12,64}`) start lower, so they don't match.
const LOCAL_SHA = /\[[^\]]*(?:a-f|A-F)[^\]]*\]\{(?:40|64)(?:,\d*)?\}/;
/** Sites that match on purpose: not a commit id, so isSha is the wrong check. */
const NOT_A_COMMIT_ID = new Map([
  // The agent cache's file name is a sha256Hex digest of the request (bridge.ts `keyFor`), always 64.
  ['src/state/agent.ts', 'const KEY = /^[0-9a-f]{64}$/;'],
]);
const SRC = join(import.meta.dirname, '../src');
const tsFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? tsFiles(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []));

describe('no local copy of the commit-id pattern under src/ (#270)', () => {
  it('the detector catches every spelling a copy takes, and not the id patterns that aren\'t commit ids', () => {
    for (const copy of ['/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/', '/^[0-9a-f]{40}$/', '/^[0-9a-f]{64}$/', '/^[a-f0-9]{40}$/', String.raw`/^[\da-f]{64}$/`,
      '/^[0-9a-fA-F]{40}$/', '/^[0-9A-F]{40}$/', '/^[0-9a-f]{40,64}$/', '/^[0-9a-f]{40,}$/', '/ ([0-9a-f]{40}|[0-9a-f]{64}) +/']) {
      expect(LOCAL_SHA.test(copy), copy).toBe(true);
    }
    for (const other of ['/^f_[0-9a-f]{12,64}$/', '/^[0-9a-f]{7,64}$/', '/ ([0-9a-f]{7,40})\\]/', '/^[0-9a-f]{16}$/', '/^[A-Za-z]{1,40}$/', '/^[0-9a-f]+$/']) {
      expect(LOCAL_SHA.test(other), other).toBe(false);
    }
  });

  it('src/** checks a full commit id only through src/core/sha.ts isSha (Rule 9)', () => {
    const files = tsFiles(SRC);
    expect(files.length).toBeGreaterThan(50); // not vacuous
    const hits = files.flatMap((f) => {
      const rel = relative(join(SRC, '..'), f);
      return readFileSync(f, 'utf8').split('\n').flatMap((line, i) => (LOCAL_SHA.test(line) ? [{ rel, line: line.trim(), at: `${rel}:${i + 1}: ${line.trim()}` }] : []));
    });
    // isSha's own pattern is found, so the scan reads the real sources.
    expect(hits.filter((h) => h.rel === 'src/core/sha.ts')).toHaveLength(1);
    expect(hits.filter((h) => h.rel !== 'src/core/sha.ts' && NOT_A_COMMIT_ID.get(h.rel) !== h.line).map((h) => h.at)).toEqual([]);
    // Each exemption is still in place, so a stale entry can't hide a new copy in its file.
    for (const [rel, line] of NOT_A_COMMIT_ID) expect(hits.some((h) => h.rel === rel && h.line === line), rel).toBe(true);
  });
});

describe('one full-commit-id check (#185)', () => {
  it('isSha, the API\'s `at` and the snapshot and layout readers agree on every row', async () => {
    const seen = [];
    for (const { label, head } of ROWS) {
      seen.push({
        label,
        isSha: isSha(head),
        unseenAt: parseUnseenQuery(`${API.unseen}?home=star&at=${encodeURIComponent(head)}`) !== null,
        chartAt: parseChartAction({ kind: 'baseline', at: head }) !== null,
        ...await readersTake(head),
      });
    }
    expect(seen).toEqual(ROWS.map(({ label, ok }) => ({ label, isSha: ok, unseenAt: ok, chartAt: ok, snapshot: ok, layout: ok })));
  });

  it('the live stream announces a snapshot or layout head on exactly the rows isSha takes', async () => {
    const root = realTempDir('commet-sha-live-');
    const state = join(root, 'state');
    mkdirSync(state, { mode: 0o700 });
    writeFileSync(join(state, 'snapshot.json'), snapshotJson(OTHER));
    writeFileSync(join(state, 'layout.json'), layoutJson(OTHER));
    const token = newToken();
    const server = await startServer({ stateDir: state, webRoot: join(root, 'no-web'), port: 0, token, pollMs: 100, fog: async () => ({ ...miniFog, head: OTHER }) });
    const stream = openStream(server.port, API.events, { [TOKEN_HEADER]: token });
    try {
      expect(await stream.status).toBe(200);
      await waitFor(() => stream.text().includes(': commet live updates'), 10_000, 'stream open');
      const events = () => liveEvents(stream.text()) as { type: string; head: string }[];
      const sentinels = () => events().filter((e) => e.type === 'fog' && e.head === OTHER).length;
      // chart.json is checked after both, and its change announces the fog at OTHER. One more sentinel
      // at the end lets a row's event that missed its own check arrive before the stream is read.
      let n = 0;
      for (const head of [...ROWS.map((r) => r.head), null]) {
        if (head !== null) {
          writeAtomic(join(state, 'snapshot.json'), snapshotJson(head));
          writeAtomic(join(state, 'layout.json'), layoutJson(head));
        }
        writeAtomic(join(state, 'chart.json'), JSON.stringify({ n: ++n }));
        await waitFor(() => sentinels() >= n, 10_000, `sentinel ${n}`);
      }
      const announced = (type: string, head: string) => events().some((e) => e.type === type && e.head === head);
      expect(ROWS.map(({ label, head }) => ({ label, snapshot: announced('snapshot', head), layout: announced('layout', head) })))
        .toEqual(ROWS.map(({ label, ok }) => ({ label, snapshot: ok, layout: ok })));
    } finally {
      stream.close();
      await server.close();
    }
  });
});
