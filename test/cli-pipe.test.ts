// src/cli.ts: a reader that closes the pipe early (`commet scan | head`) ends commet's output, never
// its run. Without a handler, the next write's EPIPE is an unhandled 'error' event: a stack trace and exit 1.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { miniRepo } from './fixtures/mini.js';

/** The real entry from source, through vite-node (vitest's own runner), as test/server/rescan.test.ts runs it. */
const VITE_NODE = join(createRequire(createRequire(import.meta.url).resolve('vitest/package.json')).resolve('vite-node/package.json'), '..', 'vite-node.mjs');
const CLI = join(import.meta.dirname, '..', 'src', 'cli.ts');
const env = { ...process.env, CLAUDE_CONFIG_DIR: join(tmpdir(), 'commet-no-claude') };

describe('src/cli.ts and a closed pipe', () => {
  it('a reader that stops early (`commet scan | head`) gets no stack trace, and the scan still publishes', async () => {
    const { dir } = miniRepo([{ id: 'c1', at: '2026-10-01T09:00:00Z', path: 'src/a.ts', lines: ['export const a = 1;'] }]);
    const child = spawn(process.execPath, [VITE_NODE, CLI, 'scan', '--no-ingest'], { cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    child.stderr.setEncoding('utf8').on('data', (d: string) => (err += d));
    // Like `head -1`: the first chunk (the roots line, printed mid-scan), then the pipe closes while the summary is still to come.
    let first = '';
    child.stdout.setEncoding('utf8').once('data', (d: string) => {
      first = d;
      child.stdout.destroy();
    });
    const code = await new Promise<number | null>((resolve) => child.on('close', (c) => resolve(c)));
    expect(first).toMatch(/^roots: /);
    expect({ code, err }).toEqual({ code: 0, err: '' });
    expect(existsSync(join(dir, '.git', 'commet', 'snapshot.json'))).toBe(true);
  }, 60_000);
});
