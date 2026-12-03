// GET /api/imports (#212, U14): behind the server's Host, origin and token gates, GET only, 501 when
// unwired; and the real state module on a scanned fixture repo: the edges, external counts and unread file
// with the paths and homes of the files they name, a snapshot from before #212 says rescan, and a damaged
// record is a state error, never guessed around.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { API, TOKEN_HEADER } from '../../src/core/contract/api.js';
import type { ImportView } from '../../src/core/contract/imports.js';
import { fileId } from '../../src/core/hash.js';
import { newToken } from '../../src/server/guard.js';
import { startServer, type CommetServer } from '../../src/server/server.js';
import { readImportView } from '../../src/state/imports.js';
import { checkImports } from '../../web/src/connections/check.js';
import { buildImportsRepo, type ImportsRepo } from '../fixtures/build/imports.js';
import { cli } from '../fixtures/cli.js';
import { req } from '../fixtures/http.js';

describe('the imports route on a scanned repo', () => {
  let repo: ImportsRepo;
  let server: CommetServer;
  let without: CommetServer;
  const token = newToken();
  const auth = { [TOKEN_HEADER]: token };
  const snapshotFile = () => join(repo.dir, '.git', 'commet', 'snapshot.json');

  beforeAll(async () => {
    repo = await buildImportsRepo();
    expect((await cli(['scan', '--no-ingest', '--no-root'], repo.dir, { ...process.env, CLAUDE_CONFIG_DIR: join(repo.dir, 'no-claude') })).code).toBe(0);
    const base = { stateDir: join(repo.dir, '.git', 'commet'), webRoot: join(repo.dir, 'no-web'), port: 0, token, pollMs: 100 };
    server = await startServer({ ...base, imports: () => readImportView(repo.dir) });
    without = await startServer(base);
  });
  afterAll(async () => {
    await server.close();
    await without.close();
  });

  const get = async (): Promise<ImportView> => {
    const r = await req(server.port, { path: API.imports, headers: auth });
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toBe('application/json; charset=utf-8');
    expect(r.raw).not.toContain(token);
    return JSON.parse(r.body) as ImportView;
  };

  it('answers the edges, external counts and unread files, naming each file by its repo-relative path and home', async () => {
    const v = await get();
    expect(checkImports(v).ok).toBe(true); // what the view accepts
    expect(v).toMatchObject({ schemaVersion: 'imports.1', head: repo.head, needsRescan: false, unread: [{ fileId: fileId('web/src/big.ts'), why: 'size' }] });
    expect(v.links).toContainEqual({ from: fileId('web/src/main.ts'), to: fileId('web/src/view.ts'), statements: 1 });
    expect(v.external).toContainEqual({ fileId: fileId('web/src/main.ts'), count: 1 });
    expect(v.files.find((f) => f.fileId === fileId('web/src/view.ts'))).toMatchObject({ path: 'web/src/view.ts', home: expect.stringMatching(/^d_/) });
    expect(v.files.find((f) => f.fileId === fileId('web/src/big.ts'))?.path).toBe('web/src/big.ts');
    expect(JSON.stringify(v)).not.toContain(repo.dir); // no absolute path (Rule 2)
    expect(JSON.stringify(v)).not.toMatch(/three|fmt|serde|java\.util/); // no package names
  });

  it('refuses without the token, or with another method; 501 when unwired', async () => {
    for (const headers of [{}, { [TOKEN_HEADER]: 'x' }]) expect((await req(server.port, { path: API.imports, headers })).status).toBe(401);
    expect((await req(server.port, { path: `${API.imports}?t=${token}` })).status).toBe(401);
    expect((await req(server.port, { method: 'POST', path: API.imports, headers: auth, body: '{}' })).status).toBe(405);
    expect((await req(without.port, { path: API.imports, headers: auth })).status).toBe(501);
  });

  it('says rescan for a snapshot from before #212, and refuses a damaged record as a state error', async () => {
    const good = readFileSync(snapshotFile(), 'utf8');
    try {
      const snap = JSON.parse(good) as { imports?: unknown };
      delete snap.imports;
      writeFileSync(snapshotFile(), JSON.stringify(snap));
      expect(await get()).toMatchObject({ needsRescan: true, links: [], files: [] });
      writeFileSync(snapshotFile(), JSON.stringify({ ...snap, imports: { ...(JSON.parse(good) as { imports: object }).imports, edges: [{ from: 'f_ffffffffffff', to: 'f_eeeeeeeeeeee', statements: 1 }] } }));
      const r = await req(server.port, { path: API.imports, headers: auth });
      expect(r.status).toBe(500);
      expect(r.body).toContain('run `commet scan`');
      expect(r.body).not.toContain('f_ffffffffffff');
    } finally {
      writeFileSync(snapshotFile(), good);
    }
  });
});
