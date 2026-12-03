// POST /api/summary (#208, agent bridge §7): behind the Host, origin and token gates, POST only (it costs the
// user's agent calls, so nothing generates it on a GET or a prefetch), exactly `{person, at}` as JSON, and
// the reader's answer passed through: 200 for a summary or a refusal the view explains, 409 for another
// head, 404 for someone who isn't a teammate, 501 when nothing is wired, 503 past two at once.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AGENT_API, type SummaryBody, type SummaryResult } from '../../src/core/contract/agent.js';
import { TOKEN_HEADER } from '../../src/core/contract/api.js';
import type { PersonId } from '../../src/core/snapshot/types.js';
import { newToken } from '../../src/server/guard.js';
import { startServer } from '../../src/server/server.js';
import { req } from '../fixtures/http.js';
import { realTempDir } from '../fixtures/tmp.js';

const HEAD = 'c'.repeat(40);
const MATE = 'p_000000000002' as PersonId;
const RANGE = { from: 'a'.repeat(40), to: 'b'.repeat(40), commits: 3 };
const DONE: SummaryResult = { ok: true, bullets: ['Added a retry helper in the network layer for failed calls.', 'Changed the menu copy.'], range: RANGE, cached: false };

async function serve(summary?: (b: SummaryBody, signal: AbortSignal) => Promise<SummaryResult>, extra: { summaryTimeoutMs?: number } = {}) {
  const root = realTempDir('commet-summary-route-');
  const state = join(root, 'state');
  mkdirSync(state, { mode: 0o700 });
  writeFileSync(join(state, 'snapshot.json'), JSON.stringify({ schemaVersion: '0.2', repo: { repoId: 'r', head: HEAD } }));
  const token = newToken();
  const server = await startServer({ stateDir: state, webRoot: join(root, 'web'), port: 0, token, pollMs: 100, ...(summary ? { summary } : {}), ...extra });
  const auth = { [TOKEN_HEADER]: token, 'content-type': 'application/json' };
  const post = (body: unknown, headers: Record<string, string> = auth) =>
    req(server.port, { method: 'POST', path: AGENT_API.summary, headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { server, token, auth, post, close: async () => { await server.close(); rmSync(root, { recursive: true, force: true }); } };
}

describe('POST /api/summary', () => {
  const asked: SummaryBody[] = [];
  let on: Awaited<ReturnType<typeof serve>>;
  let off: Awaited<ReturnType<typeof serve>>;
  const answer = async (b: SummaryBody): Promise<SummaryResult> => {
    asked.push(b);
    if (b.at !== HEAD) return { ok: false, error: 'unknown-head', head: HEAD };
    if (b.person !== MATE) return { ok: false, error: 'not-found' };
    return DONE;
  };
  beforeAll(async () => {
    on = await serve(answer);
    off = await serve();
  });
  afterAll(async () => {
    await on.close();
    await off.close();
  });

  it('answers the summary for the person and head the view sent', async () => {
    asked.length = 0;
    const r = await on.post({ person: MATE, at: HEAD });
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body)).toEqual(DONE);
    expect(asked).toEqual([{ person: MATE, at: HEAD }]);
    expect(r.raw).not.toContain(on.token);
    expect(r.raw.toLowerCase()).not.toContain('access-control-');
  });

  it('maps another head to 409, a non-teammate to 404, and an agent refusal to a 200 the view explains', async () => {
    const stale = await on.post({ person: MATE, at: 'e'.repeat(40) });
    expect(stale.status).toBe(409);
    expect(JSON.parse(stale.body)).toEqual({ ok: false, error: 'unknown-head', head: HEAD });
    expect((await on.post({ person: 'p_0123456789ab', at: HEAD })).status).toBe(404);
    for (const refusal of [{ ok: false, error: 'unavailable', reason: 'declined' }, { ok: false, error: 'not-sendable', why: 'secret' }] as const) {
      const s = await serve(async () => refusal);
      const r = await s.post({ person: MATE, at: HEAD });
      expect(r.status).toBe(200);
      expect(JSON.parse(r.body)).toEqual(refusal);
      await s.close();
    }
  });

  it('refuses any body but exactly {person, at} with 400 before asking for anything', async () => {
    asked.length = 0;
    const bad: unknown[] = [
      {}, { person: MATE }, { at: HEAD }, { person: MATE, at: HEAD, extra: 1 }, { person: MATE, at: HEAD, email: 'a@b.test' },
      [MATE, HEAD], 'null', '"x"', { person: 'p_', at: HEAD }, { person: 'ada@crew.test', at: HEAD }, { person: MATE.toUpperCase(), at: HEAD },
      { person: 's_000000000001', at: HEAD }, { person: MATE, at: 'HEAD' }, { person: MATE, at: HEAD.slice(1) }, { person: MATE, at: 7 }, { person: 2, at: HEAD },
      'not json',
    ];
    for (const b of bad) {
      const r = await on.post(b);
      expect(r.status, JSON.stringify(b)).toBe(400);
      expect(r.body).not.toMatch(/@|HEAD\^/);
    }
    expect(asked).toEqual([]);
  });

  it('takes no query, as the agent consent route, before reading the body (e8740aea)', async () => {
    asked.length = 0;
    const body = JSON.stringify({ person: MATE, at: HEAD });
    for (const path of [`${AGENT_API.summary}?person=${MATE}`, `${AGENT_API.summary}?`, `${AGENT_API.summary}#x`]) {
      const r = await req(on.server.port, { method: 'POST', path, headers: on.auth, body });
      expect([r.status, JSON.parse(r.body)], path).toEqual([400, { ok: false, error: 'takes no query' }]);
    }
    expect(asked).toEqual([]);
  });

  it('takes JSON only, at most 4096 bytes, and only POST', async () => {
    const port = on.server.port;
    expect((await on.post({ person: MATE, at: HEAD }, { [TOKEN_HEADER]: on.token, 'content-type': 'text/plain' })).status).toBe(415);
    expect((await on.post(JSON.stringify({ person: MATE, at: HEAD, pad: 'x'.repeat(5000) }))).status).toBe(413);
    for (const method of ['GET', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']) {
      expect((await req(port, { method, path: AGENT_API.summary, headers: on.auth })).status, method).toBe(405);
    }
  });

  it('refuses without the token, a foreign Host and a cross-origin request', async () => {
    const port = on.server.port;
    const body = JSON.stringify({ person: MATE, at: HEAD });
    const noToken = { 'content-type': 'application/json' };
    expect((await req(port, { method: 'POST', path: AGENT_API.summary, headers: noToken, body })).status).toBe(401);
    expect((await req(port, { method: 'POST', path: `${AGENT_API.summary}?t=${on.token}`, headers: noToken, body })).status).toBe(401);
    expect((await req(port, { method: 'POST', path: AGENT_API.summary, host: `rebind.attacker.example:${port}`, headers: on.auth, body })).status).toBe(421);
    const cross = { ...on.auth, origin: 'http://evil.example', 'sec-fetch-site': 'cross-site' };
    expect((await req(port, { method: 'POST', path: AGENT_API.summary, headers: cross, body })).status).toBe(403);
  });

  it('answers 501 when no summary source is wired', async () => {
    expect((await off.post({ person: MATE, at: HEAD })).status).toBe(501);
  });

  it('writes at most two summaries at once; a third waits for neither and gets 503', async () => {
    const release: (() => void)[] = [];
    const s = await serve(() => new Promise((resolve) => release.push(() => resolve(DONE))));
    const first = [s.post({ person: MATE, at: HEAD }), s.post({ person: MATE, at: HEAD })];
    await expect.poll(() => release.length).toBe(2);
    const third = await s.post({ person: MATE, at: HEAD });
    expect(third.status).toBe(503);
    for (const r of release) r();
    expect((await Promise.all(first)).map((r) => r.status)).toEqual([200, 200]);
    // Both finished: the next one runs.
    const again = s.post({ person: MATE, at: HEAD });
    await expect.poll(() => release.length).toBe(3);
    release[2]!();
    expect((await again).status).toBe(200);
    await s.close();
  });
  it('gives each summary a time limit, and frees its slot when that passes or the client goes away (67cb7dcb)', async () => {
    const signals: AbortSignal[] = [];
    let stall = true;
    const s = await serve((_b, signal) => {
      signals.push(signal);
      if (!stall) return Promise.resolve(DONE);
      return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
    }, { summaryTimeoutMs: 100 });
    // Two stalled summaries hold both slots only until their time passes: each is dropped with a 503.
    const stalled = await Promise.all([s.post({ person: MATE, at: HEAD }), s.post({ person: MATE, at: HEAD })]);
    expect(stalled.map((r) => [r.status, JSON.parse(r.body)])).toEqual([
      [503, { ok: false, error: 'the summary took too long; try again' }], [503, { ok: false, error: 'the summary took too long; try again' }],
    ]);
    expect(signals.map((x) => x.aborted)).toEqual([true, true]);
    stall = false;
    expect((await s.post({ person: MATE, at: HEAD })).status).toBe(200);
    await s.close();

    // The client goes away mid-summary: its signal aborts (git stops, the wait on the agent ends) and the slot is freed.
    signals.length = 0;
    stall = true;
    const hang = await serve((_b, signal) => {
      signals.push(signal);
      if (!stall) return Promise.resolve(DONE);
      return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
    }, { summaryTimeoutMs: 60_000 });
    const body = JSON.stringify({ person: MATE, at: HEAD });
    const clients = [0, 1].map(() => {
      const c = request({ host: '127.0.0.1', port: hang.server.port, method: 'POST', path: AGENT_API.summary,
        headers: { host: `127.0.0.1:${hang.server.port}`, ...hang.auth, 'content-length': String(Buffer.byteLength(body)) } });
      c.on('error', () => {});
      c.end(body);
      return c;
    });
    await expect.poll(() => signals.length).toBe(2);
    for (const c of clients) c.destroy();
    await expect.poll(() => signals.every((x) => x.aborted)).toBe(true);
    stall = false;
    await expect.poll(async () => (await hang.post({ person: MATE, at: HEAD })).status).toBe(200);
    await hang.close();
  });
});
