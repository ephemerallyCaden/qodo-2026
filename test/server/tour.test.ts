// GET /api/tour and POST /api/tour-seen (onboarding O5): the first-run tour's "seen" flag, kept per repo in
// .git/commet/tour.json because the view's origin changes on every launch. Behind the server's Host, origin
// and token gates; a JSON body of exactly `{"seen":true}`, at most TOUR_BODY_MAX bytes, refused (never
// rewritten) otherwise. The state module is run for real on a temp state dir: mode 0600, symlinks and
// damaged files refused, never reset.
import { lstatSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { API, TOKEN_HEADER } from '../../src/core/contract/api.js';
import { TOUR_BODY_MAX, type TourView } from '../../src/core/contract/tour.js';
import { CommetError } from '../../src/core/errors.js';
import { newToken } from '../../src/server/guard.js';
import { parseTourSeenAction } from '../../src/server/routes/tour.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { markTourSeen, readTour, TOUR_FILE } from '../../src/state/tour.js';
import { req } from '../fixtures/http.js';
import { realTempDir } from '../fixtures/tmp.js';

const AT = 'a'.repeat(40);
const json = { 'content-type': 'application/json' };
const SEEN = '{"seen":true}';
const view = (seen: boolean): TourView => ({ schemaVersion: 'tour.1', seen });

describe('parseTourSeenAction', () => {
  it('takes exactly {"seen": true} and nothing else', () => {
    expect(parseTourSeenAction({ seen: true })).toEqual({ seen: true });
    expect(parseTourSeenAction(JSON.parse('{"seen":true,"seen":true}'))).toEqual({ seen: true });
    for (const bad of [null, [], 'seen', true, {}, { seen: false }, { seen: 'true' }, { seen: 1 }, { seen: [true] }, { seen: null },
      { seen: true, at: AT }, { Seen: true }, JSON.parse('{"seen":true,"__proto__":{"x":1}}'), { schemaVersion: 'tour.1', seen: true }]) {
      expect(parseTourSeenAction(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe('the tour state file', () => {
  let dir: string;
  beforeEach(() => {
    dir = join(realTempDir('commet-tour-state-'), 'commet');
    mkdirSync(dir, { mode: 0o700 });
  });

  it('reads as not seen until marked, then as seen, written 0600 as canonical JSON; a second mark writes nothing', async () => {
    expect(await readTour(dir)).toEqual(view(false));
    expect(await markTourSeen(dir)).toEqual(view(true));
    const file = join(dir, TOUR_FILE);
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(view(true));
    expect(await readTour(dir)).toEqual(view(true));
    const before = statSync(file).mtimeMs;
    expect(await markTourSeen(dir)).toEqual(view(true));
    expect(statSync(file).mtimeMs).toBe(before);
  });

  it('refuses a damaged file on read and on mark, and leaves it as it was (never reset)', async () => {
    const file = join(dir, TOUR_FILE);
    for (const text of ['{nope', '[]', '{"seen":true}', '{"schemaVersion":"tour.2","seen":true}', '{"schemaVersion":"tour.1","seen":"yes"}',
      '{"schemaVersion":"tour.1","seen":false,"path":"/home/me"}', `{"schemaVersion":"tour.1","seen":false,"pad":"${'x'.repeat(2000)}"}`]) {
      writeFileSync(file, text);
      await expect(readTour(dir), text).rejects.toBeInstanceOf(CommetError);
      await expect(markTourSeen(dir), text).rejects.toThrow(/tour\.json is unreadable/);
      expect(readFileSync(file, 'utf8')).toBe(text);
    }
  });

  it('refuses a symlink planted at the file, and never writes through it', async () => {
    const target = join(dir, '..', 'elsewhere.json');
    writeFileSync(target, JSON.stringify(view(false)));
    symlinkSync(target, join(dir, TOUR_FILE));
    await expect(readTour(dir)).rejects.toThrow(/symlink/);
    await expect(markTourSeen(dir)).rejects.toThrow(/symlink/);
    expect(lstatSync(join(dir, TOUR_FILE)).isSymbolicLink()).toBe(true);
    expect(JSON.parse(readFileSync(target, 'utf8'))).toEqual(view(false));
  });
});

describe('the tour routes', () => {
  let root: string;
  let state: string;
  let server: CommetServer;
  let without: CommetServer;
  const token = newToken();
  const auth = { [TOKEN_HEADER]: token };

  beforeAll(async () => {
    root = realTempDir('commet-tour-routes-');
    state = join(root, 'state');
    mkdirSync(state, { mode: 0o700 });
    const base = { stateDir: state, webRoot: join(root, 'web'), port: 0, token, pollMs: 100 };
    server = await startServer({ ...base, tour: () => readTour(state), tourSeen: () => markTourSeen(state) });
    without = await startServer(base);
  });
  afterAll(async () => {
    await server.close();
    await without.close();
    rmSync(root, { recursive: true, force: true });
  });
  beforeEach(() => rmSync(join(state, TOUR_FILE), { force: true }));

  const post = (text: string | Buffer, headers: Record<string, string> = { ...auth, ...json }, port = server.port) =>
    req(port, { method: 'POST', path: API.tourSeen, headers, body: text });
  const stored = () => { try { return readFileSync(join(state, TOUR_FILE), 'utf8'); } catch { return null; } };

  it('answers not seen, then seen after the write, across server restarts (the state, not the origin, remembers)', async () => {
    const first = await req(server.port, { path: API.tour, headers: auth });
    expect(first.status).toBe(200);
    expect(first.headers['content-type']).toBe('application/json; charset=utf-8');
    expect(JSON.parse(first.body)).toEqual(view(false));
    const w = await post(SEEN);
    expect(w.status).toBe(200);
    expect(JSON.parse(w.body)).toEqual({ ok: true, tour: view(true) });
    // a new launch is a new port and token: it still answers seen
    const nextToken = newToken();
    const next = await startServer({ stateDir: state, webRoot: join(root, 'web'), port: 0, token: nextToken, pollMs: 100, tour: () => readTour(state) });
    try {
      expect(next.port).not.toBe(server.port);
      expect(JSON.parse((await req(next.port, { path: API.tour, headers: { [TOKEN_HEADER]: nextToken } })).body)).toEqual(view(true));
    } finally {
      await next.close();
    }
    expect(w.raw).not.toContain(token);
  });

  it('refuses without the token, with a wrong one, or with it in the URL, on both routes, before the state is touched', async () => {
    for (const [method, path] of [['GET', API.tour], ['POST', API.tourSeen]] as const) {
      for (const headers of [{}, { [TOKEN_HEADER]: 'x' }, { [TOKEN_HEADER]: '' }, { [TOKEN_HEADER]: `${token}x` }]) {
        const r = await req(server.port, { method, path, headers: { ...headers, ...json }, body: SEEN });
        expect(r.status, `${method} ${path}`).toBe(401);
        expect(r.raw).not.toContain(token);
      }
      expect((await req(server.port, { method, path: `${path}?t=${token}`, headers: json, body: SEEN })).status).toBe(401);
    }
    expect(stored()).toBeNull();
  });

  it('refuses a foreign Host, other origins and cross-site fetches, even with the token', async () => {
    expect((await req(server.port, { method: 'POST', path: API.tourSeen, host: `rebind.attacker.example:${server.port}`, headers: { ...auth, ...json }, body: SEEN })).status).toBe(421);
    expect((await req(server.port, { path: API.tour, host: `localhost:${server.port + 1}`, headers: auth })).status).toBe(421);
    for (const h of [{ origin: 'http://evil.example' }, { origin: 'null' }, { origin: `http://127.0.0.1:${server.port + 1}` }, { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }]) {
      expect((await post(SEEN, { ...auth, ...json, ...h })).status, JSON.stringify(h)).toBe(403);
      expect((await req(server.port, { path: API.tour, headers: { ...auth, ...h } })).status, JSON.stringify(h)).toBe(403);
    }
    expect(stored()).toBeNull();
    // the view's own origin gets through
    expect((await post(SEEN, { ...auth, ...json, origin: `http://127.0.0.1:${server.port}`, 'sec-fetch-site': 'same-origin' })).status).toBe(200);
  });

  it('GET /api/tour refuses a query string, as the agent routes do', async () => {
    await markTourSeen(state);
    for (const path of [`${API.tour}?x=1`, `${API.tour}?`, `${API.tour}?seen=false`]) {
      const r = await req(server.port, { path, headers: auth });
      expect(r.status, path).toBe(400);
      expect(JSON.parse(r.body), path).toEqual({ ok: false, error: 'takes no query' });
    }
  });

  it('POST /api/tour-seen refuses a query string, as the agent routes do, before the state is touched', async () => {
    for (const path of [`${API.tourSeen}?x=1`, `${API.tourSeen}?`, `${API.tourSeen}?seen=true`]) {
      const r = await req(server.port, { method: 'POST', path, headers: { ...auth, ...json }, body: SEEN });
      expect(r.status, path).toBe(400);
      expect(JSON.parse(r.body), path).toEqual({ ok: false, error: 'takes no query' });
    }
    expect(stored()).toBeNull();
  });

  it('takes GET only on /api/tour and POST only on /api/tour-seen, and sends no CORS headers', async () => {
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']) expect((await req(server.port, { method, path: API.tour, headers: auth })).status, method).toBe(405);
    for (const method of ['GET', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']) expect((await req(server.port, { method, path: API.tourSeen, headers: auth })).status, method).toBe(405);
    for (const path of [`${API.tour}/`, `${API.tour}/seen`, '/api/tour-unseen']) expect((await req(server.port, { path, headers: auth })).status, path).toBe(404);
    const pre = await req(server.port, { method: 'OPTIONS', path: API.tourSeen, headers: { origin: 'http://evil.example', 'access-control-request-method': 'POST' } });
    expect(Object.keys(pre.headers).filter((h) => h.startsWith('access-control-'))).toEqual([]);
    expect(stored()).toBeNull();
  });

  it('refuses a body that isn\'t JSON, isn\'t UTF-8, is over TOUR_BODY_MAX bytes or isn\'t exactly {"seen":true}, with fixed text, writing nothing', async () => {
    expect((await post(SEEN, { ...auth, 'content-type': 'text/plain' })).status).toBe(415);
    expect((await post(SEEN, auth)).status).toBe(415);
    expect((await post('{nope')).status).toBe(400);
    expect(JSON.parse((await post(Buffer.from([0x7b, 0xff, 0x7d]))).body)).toEqual({ ok: false, error: 'body is not UTF-8' });
    const big = await post(`{"seen":true${' '.repeat(TOUR_BODY_MAX)}}`);
    expect(big.status).toBe(413);
    expect(JSON.parse(big.body)).toEqual({ ok: false, error: `tour actions are at most ${TOUR_BODY_MAX} bytes` });
    for (const bad of ['{}', '{"seen":false}', '{"seen":"true"}', '{"seen":1}', '{"seen":true,"path":"/etc/passwd"}', '[true]', 'true', 'null',
      '{"schemaVersion":"tour.1","seen":true}', '{"seen":true,"__proto__":{"seen":true}}']) {
      const r = await post(bad);
      expect(r.status, bad).toBe(400);
      expect(JSON.parse(r.body), bad).toEqual({ ok: false, error: 'not a tour action' });
      expect(r.body).not.toMatch(/passwd|proto|schemaVersion/);
    }
    expect(stored()).toBeNull();
  });

  it('answers 501 when unwired (after checking the body), and a damaged file as a state error, left as it was', async () => {
    expect((await req(without.port, { path: API.tour, headers: auth })).status).toBe(501);
    expect((await post('{}', { ...auth, ...json }, without.port)).status).toBe(400);
    expect(JSON.parse((await post(SEEN, { ...auth, ...json }, without.port)).body)).toEqual({ ok: false, error: 'tour state not available' });
    writeFileSync(join(state, TOUR_FILE), '{nope');
    for (const r of [await req(server.port, { path: API.tour, headers: auth }), await post(SEEN)]) {
      expect(r.status).toBe(500);
      expect(JSON.parse(r.body).error).toMatch(/^state error: \.git\/commet\/tour\.json is unreadable/);
      expect(r.body).not.toContain(state);
    }
    expect(stored()).toBe('{nope');
  });
});
