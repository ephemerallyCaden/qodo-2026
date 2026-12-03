// GET /api/notices and POST /api/notices-set (#213 AC 2: "you can turn it off"): whether the view offers to
// debrief a new agent session, kept per repo in .git/commet/notices.json because the view's origin changes on
// every launch, as the tour's seen flag is (test/server/tour.test.ts). Behind the server's Host, origin and token
// gates; a JSON body of exactly `{"debrief": true|false}`, at most NOTICES_BODY_MAX bytes, refused (never
// rewritten) otherwise. The state module is run for real on a temp state dir: mode 0600, symlinks and damaged
// files refused, never reset.
import { lstatSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { API, TOKEN_HEADER } from '../../src/core/contract/api.js';
import { NOTICES_BODY_MAX, type NoticesView } from '../../src/core/contract/notices.js';
import { CommetError } from '../../src/core/errors.js';
import { newToken } from '../../src/server/guard.js';
import { parseNoticesAction } from '../../src/server/routes/notices.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { NOTICES_FILE, readNotices, setNotices } from '../../src/state/notices.js';
import { req } from '../fixtures/http.js';
import { realTempDir } from '../fixtures/tmp.js';

const json = { 'content-type': 'application/json' };
const OFF = '{"debrief":false}';
const view = (debrief: boolean): NoticesView => ({ schemaVersion: 'notices.1', debrief });

describe('parseNoticesAction', () => {
  it('takes exactly {"debrief": true|false} and nothing else', () => {
    expect(parseNoticesAction({ debrief: false })).toEqual({ debrief: false });
    expect(parseNoticesAction({ debrief: true })).toEqual({ debrief: true });
    for (const bad of [null, [], 'debrief', false, {}, { debrief: 'false' }, { debrief: 0 }, { debrief: null }, { debrief: false, at: 'x' },
      { Debrief: false }, JSON.parse('{"debrief":false,"__proto__":{"x":1}}'), { schemaVersion: 'notices.1', debrief: false }]) {
      expect(parseNoticesAction(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe('the notices state file', () => {
  let dir: string;
  beforeEach(() => {
    dir = join(realTempDir('commet-notices-state-'), 'commet');
    mkdirSync(dir, { mode: 0o700 });
  });

  it('reads as offered until switched off, then off, written 0600 as canonical JSON; setting what is stored writes nothing; on again', async () => {
    expect(await readNotices(dir)).toEqual(view(true));
    expect(await setNotices(dir, true)).toEqual(view(true));
    const file = join(dir, NOTICES_FILE);
    expect(() => statSync(file)).toThrow(); // nothing written for the default
    expect(await setNotices(dir, false)).toEqual(view(false));
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(view(false));
    const before = statSync(file).mtimeMs;
    expect(await setNotices(dir, false)).toEqual(view(false));
    expect(statSync(file).mtimeMs).toBe(before);
    expect(await setNotices(dir, true)).toEqual(view(true));
    expect(await readNotices(dir)).toEqual(view(true));
  });

  it('refuses a damaged file on read and on set, and leaves it as it was (never reset)', async () => {
    const file = join(dir, NOTICES_FILE);
    for (const text of ['{nope', '[]', '{"debrief":false}', '{"schemaVersion":"notices.2","debrief":false}', '{"schemaVersion":"notices.1","debrief":"no"}',
      '{"schemaVersion":"notices.1","debrief":true,"path":"/home/me"}', `{"schemaVersion":"notices.1","debrief":true,"pad":"${'x'.repeat(2000)}"}`]) {
      writeFileSync(file, text);
      await expect(readNotices(dir), text).rejects.toBeInstanceOf(CommetError);
      await expect(setNotices(dir, false), text).rejects.toThrow(/notices\.json is unreadable/);
      expect(readFileSync(file, 'utf8')).toBe(text);
    }
  });

  it('refuses a symlink planted at the file, and never writes through it', async () => {
    const target = join(dir, '..', 'elsewhere.json');
    writeFileSync(target, JSON.stringify(view(true)));
    symlinkSync(target, join(dir, NOTICES_FILE));
    await expect(readNotices(dir)).rejects.toThrow(/symlink/);
    await expect(setNotices(dir, false)).rejects.toThrow(/symlink/);
    expect(lstatSync(join(dir, NOTICES_FILE)).isSymbolicLink()).toBe(true);
    expect(JSON.parse(readFileSync(target, 'utf8'))).toEqual(view(true));
  });
});

describe('the notices routes', () => {
  let root: string;
  let state: string;
  let server: CommetServer;
  let without: CommetServer;
  const token = newToken();
  const auth = { [TOKEN_HEADER]: token };

  beforeAll(async () => {
    root = realTempDir('commet-notices-routes-');
    state = join(root, 'state');
    mkdirSync(state, { mode: 0o700 });
    const base = { stateDir: state, webRoot: join(root, 'web'), port: 0, token, pollMs: 100 };
    server = await startServer({ ...base, notices: { read: () => readNotices(state), set: (on) => setNotices(state, on) } });
    without = await startServer(base);
  });
  afterAll(async () => {
    await server.close();
    await without.close();
    rmSync(root, { recursive: true, force: true });
  });
  beforeEach(() => rmSync(join(state, NOTICES_FILE), { force: true }));

  const post = (text: string | Buffer, headers: Record<string, string> = { ...auth, ...json }, port = server.port) =>
    req(port, { method: 'POST', path: API.noticesSet, headers, body: text });
  const stored = () => { try { return readFileSync(join(state, NOTICES_FILE), 'utf8'); } catch { return null; } };

  it('answers offered, then off after the write, across server restarts (the state, not the origin, remembers)', async () => {
    const first = await req(server.port, { path: API.notices, headers: auth });
    expect(first.status).toBe(200);
    expect(JSON.parse(first.body)).toEqual(view(true));
    const w = await post(OFF);
    expect(w.status).toBe(200);
    expect(JSON.parse(w.body)).toEqual({ ok: true, notices: view(false) });
    const nextToken = newToken();
    const next = await startServer({ stateDir: state, webRoot: join(root, 'web'), port: 0, token: nextToken, pollMs: 100, notices: { read: () => readNotices(state), set: (on) => setNotices(state, on) } });
    try {
      expect(JSON.parse((await req(next.port, { path: API.notices, headers: { [TOKEN_HEADER]: nextToken } })).body)).toEqual(view(false));
    } finally {
      await next.close();
    }
    expect(w.raw).not.toContain(token);
  });

  it('refuses without the token, with it in the URL, from another origin or Host, and with a query, before the state is touched', async () => {
    for (const [method, path] of [['GET', API.notices], ['POST', API.noticesSet]] as const) {
      for (const headers of [{}, { [TOKEN_HEADER]: 'x' }, { [TOKEN_HEADER]: `${token}x` }]) {
        expect((await req(server.port, { method, path, headers: { ...headers, ...json }, body: OFF })).status, `${method} ${path}`).toBe(401);
      }
      expect((await req(server.port, { method, path: `${path}?t=${token}`, headers: json, body: OFF })).status).toBe(401);
      for (const h of [{ origin: 'http://evil.example' }, { 'sec-fetch-site': 'cross-site' }]) {
        expect((await req(server.port, { method, path, headers: { ...auth, ...json, ...h }, body: OFF })).status, JSON.stringify(h)).toBe(403);
      }
      expect((await req(server.port, { method, path, host: `rebind.attacker.example:${server.port}`, headers: { ...auth, ...json }, body: OFF })).status).toBe(421);
      const q = await req(server.port, { method, path: `${path}?x=1`, headers: { ...auth, ...json }, body: OFF });
      expect(q.status).toBe(400);
      expect(JSON.parse(q.body)).toEqual({ ok: false, error: 'takes no query' });
    }
    for (const method of ['POST', 'PUT', 'DELETE']) expect((await req(server.port, { method, path: API.notices, headers: auth })).status, method).toBe(405);
    for (const method of ['GET', 'PUT', 'DELETE']) expect((await req(server.port, { method, path: API.noticesSet, headers: auth })).status, method).toBe(405);
    expect(stored()).toBeNull();
  });

  it('refuses a body that isn\'t JSON, is over NOTICES_BODY_MAX bytes or isn\'t exactly {"debrief": true|false}, with fixed text, writing nothing', async () => {
    expect((await post(OFF, { ...auth, 'content-type': 'text/plain' })).status).toBe(415);
    expect((await post('{nope')).status).toBe(400);
    const big = await post(`{"debrief":false${' '.repeat(NOTICES_BODY_MAX)}}`);
    expect(big.status).toBe(413);
    for (const bad of ['{}', '{"debrief":"false"}', '{"debrief":0}', '{"debrief":false,"path":"/etc/passwd"}', '[false]', 'false', 'null', '{"schemaVersion":"notices.1","debrief":false}']) {
      const r = await post(bad);
      expect(r.status, bad).toBe(400);
      expect(JSON.parse(r.body), bad).toEqual({ ok: false, error: 'not a notices action' });
      expect(r.body).not.toMatch(/passwd|schemaVersion/);
    }
    expect(stored()).toBeNull();
  });

  it('answers 501 when unwired (after checking the body), and a damaged file as a state error, left as it was', async () => {
    expect((await req(without.port, { path: API.notices, headers: auth })).status).toBe(501);
    expect((await post('{}', { ...auth, ...json }, without.port)).status).toBe(400);
    expect(JSON.parse((await post(OFF, { ...auth, ...json }, without.port)).body)).toEqual({ ok: false, error: 'notices state not available' });
    writeFileSync(join(state, NOTICES_FILE), '{nope');
    for (const r of [await req(server.port, { path: API.notices, headers: auth }), await post(OFF)]) {
      expect(r.status).toBe(500);
      expect(JSON.parse(r.body).error).toMatch(/^state error: \.git\/commet\/notices\.json is unreadable/);
      expect(r.body).not.toContain(state);
    }
    expect(stored()).toBe('{nope');
  });
});
