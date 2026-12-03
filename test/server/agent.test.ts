// GET /api/agent and POST /api/agent/consent (#202, docs/contracts/agent-bridge.md §7): behind the R14
// gates (Host, Origin, token, no CORS), exact bodies, and a status that never carries a path. Real
// 127.0.0.1 round trips over a real bridge with a fake exec (nothing is ever spawned).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createBridge } from '../../src/agent/bridge.js';
import { TOKEN_HEADER } from '../../src/core/contract/api.js';
import { AGENT_API, type AgentStatus } from '../../src/core/contract/agent.js';
import { parseAgentConsent } from '../../src/server/routes/agent.js';
import { startServer } from '../../src/server/server.js';
import { writeAgentConfig } from '../../src/state/agent.js';
import { agentHome, fakeExec } from '../fixtures/agent.js';
import { req } from '../fixtures/http.js';

const HEAD = 'c'.repeat(40);

async function serve(withAgent = true) {
  const { dir: root, home, cli } = agentHome();
  const state = join(root, 'state');
  mkdirSync(state, { mode: 0o700 });
  writeFileSync(join(state, 'snapshot.json'), JSON.stringify({ schemaVersion: '0.2', repo: { repoId: 'r', head: HEAD } }));
  // Configured through the CLI's own setting, so the status would have a path to leak if it served one.
  const fake = fakeExec([]);
  const bridge = createBridge({ exec: fake.exec, env: { PATH: '/nonexistent' }, home, today: () => '2026-12-02' });
  const token = 'T'.repeat(43);
  const server = await startServer({
    stateDir: state, webRoot: join(root, 'web'), port: 0, token, pollMs: 100,
    ...(withAgent ? { agent: { status: () => bridge.agentStatus(state), consent: (c: 'granted' | 'declined') => bridge.setAgentConsent(state, c) } } : {}),
  });
  const auth = { [TOKEN_HEADER]: token };
  const api = (path: string, o: { method?: string; headers?: Record<string, string>; body?: string } = {}) =>
    req(server.port, { method: o.method ?? 'GET', path, headers: { ...auth, ...o.headers }, ...(o.body !== undefined ? { body: o.body } : {}) });
  const post = (body: string, headers: Record<string, string> = {}) => api(AGENT_API.agentConsent, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body });
  return { state, home, cli, server, token, api, post, fake, close: async () => { await server.close(); rmSync(root, { recursive: true, force: true }); } };
}

describe('the agent routes', () => {
  let s: Awaited<ReturnType<typeof serve>>;
  let off: Awaited<ReturnType<typeof serve>>;
  beforeAll(async () => {
    s = await serve();
    off = await serve(false);
  });
  afterAll(async () => {
    await s.close();
    await off.close();
  });

  it('parseAgentConsent takes exactly the contract body', () => {
    expect(parseAgentConsent({ consent: 'granted' })).toBe('granted');
    expect(parseAgentConsent({ consent: 'declined' })).toBe('declined');
    for (const v of [null, [], 'granted', {}, { consent: 'yes' }, { consent: true }, { consent: 'granted', cli: '/bin/sh' }, { consent: 'granted', dailyCap: 500 }]) {
      expect(parseAgentConsent(v), JSON.stringify(v)).toBeNull();
    }
  });

  it('GET /api/agent: the status, unasked at first, with no path in it', async () => {
    const r = await s.api(AGENT_API.agent);
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body)).toEqual({ ok: true, consent: 'unasked', available: false, reason: 'unasked', capLeft: 40, dailyCap: 40, model: 'haiku', recorded: false } satisfies AgentStatus);
    await writeAgentConfig(s.state, 'granted', { cli: s.cli });
    const on = await s.api(AGENT_API.agent);
    expect(JSON.parse(on.body)).toMatchObject({ consent: 'granted', available: true });
    expect(on.raw).not.toContain(s.home);
    expect(on.raw).not.toContain('claude');
    expect((await s.api(`${AGENT_API.agent}?x=1`)).status).toBe(400);
  });

  it('POST /api/agent/consent records the answer and keeps the CLI-only settings', async () => {
    const r = await s.post(JSON.stringify({ consent: 'declined' }));
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body)).toMatchObject({ consent: 'declined', available: false, reason: 'declined' });
    const stored = JSON.parse(readFileSync(join(s.state, 'agent.json'), 'utf8')) as Record<string, unknown>;
    expect(stored).toMatchObject({ consent: 'declined', cli: s.cli });
    expect(JSON.parse((await s.post('{"consent":"granted"}')).body)).toMatchObject({ consent: 'granted', available: true });
    expect(s.fake.calls).toHaveLength(0);
  });

  it('refuses anything but an exact JSON body', async () => {
    for (const body of ['{"consent":"yes"}', '{"consent":"granted","cli":"/bin/sh"}', '{"consent":"granted","model":"opus"}', '[]', 'null', '{}']) {
      expect((await s.post(body)).status, body).toBe(400);
    }
    expect((await s.post('{nope')).status).toBe(400);
    expect((await s.post('{"consent":"granted"}', { 'content-type': 'text/plain' })).status).toBe(415);
    expect((await s.post('{"consent":"granted"}', { 'content-type': 'application/x-www-form-urlencoded' })).status).toBe(415);
    expect((await s.post(JSON.stringify({ consent: 'granted', pad: 'x'.repeat(5000) }))).status).toBe(413);
    expect((await s.api(`${AGENT_API.agentConsent}?consent=granted`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"consent":"granted"}' })).status).toBe(400);
  });

  it('every gate holds: token, Host, Origin, method; no CORS', async () => {
    for (const [path, method] of [[AGENT_API.agent, 'GET'], [AGENT_API.agentConsent, 'POST']] as const) {
      for (const headers of [{}, { [TOKEN_HEADER]: 'wrong' }, { [TOKEN_HEADER]: '' }]) {
        const r = await req(s.server.port, { method, path, headers: { 'content-type': 'application/json', ...headers }, body: '{"consent":"granted"}' });
        expect(r.status, `${method} ${path}`).toBe(401);
      }
      expect((await req(s.server.port, { method, path: `${path}?t=${s.token}` })).status).toBe(401);
      expect((await req(s.server.port, { method, path, host: 'evil.example', headers: { [TOKEN_HEADER]: s.token } })).status).toBe(421);
      for (const h of [{ origin: 'http://evil.example' }, { origin: 'null' }, { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }]) {
        const r = await s.api(path, { method, headers: { 'content-type': 'application/json', ...h }, body: '{"consent":"granted"}' });
        expect(r.status, JSON.stringify(h)).toBe(403);
      }
      const pre = await req(s.server.port, { method: 'OPTIONS', path, headers: { origin: 'http://evil.example', 'access-control-request-method': 'POST' } });
      expect(pre.status).toBeGreaterThanOrEqual(400);
      expect(Object.keys(pre.headers).filter((k) => k.startsWith('access-control-'))).toEqual([]);
    }
    for (const [method, path] of [['POST', AGENT_API.agent], ['PUT', AGENT_API.agent], ['GET', AGENT_API.agentConsent], ['DELETE', AGENT_API.agentConsent]] as const) {
      expect((await s.api(path, { method })).status, `${method} ${path}`).toBe(405);
    }
    expect((await s.api(`${AGENT_API.agent}/`)).status).toBe(404);
    // A cross-origin attempt changed nothing.
    expect(JSON.parse(readFileSync(join(s.state, 'agent.json'), 'utf8'))).toMatchObject({ consent: 'granted' });
  });

  it('a damaged agent.json is a 500 with the state message, never reset', async () => {
    writeFileSync(join(s.state, 'agent.json'), '{damaged');
    const r = await s.api(AGENT_API.agent);
    expect(r.status).toBe(500);
    expect(JSON.parse(r.body).error).toMatch(/agent\.json is unreadable/);
    expect(r.raw).not.toContain(s.home);
    expect((await s.post('{"consent":"granted"}')).status).toBe(500);
    expect(readFileSync(join(s.state, 'agent.json'), 'utf8')).toBe('{damaged');
  });

  it('501 without the bridge', async () => {
    expect((await off.api(AGENT_API.agent)).status).toBe(501);
    expect((await off.post('{"consent":"granted"}')).status).toBe(501);
  });
});
