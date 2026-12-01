// Probe for #162: test/roots.test.ts '#115 … AC1, AC3: --root and --no-root apply to that run only…'
// does bounded work (6 miniRepo() builds + 6 in-process scans = 210 git processes) inside one test body,
// under Vitest's 30 s per-test timeout. A loaded machine makes each git process slower; this probe
// emulates that deterministically with a `git` shim on PATH that sleeps `delayMs` before running the
// real git, then runs the test alone and reports pass/fail, its duration and the git calls it made.
//
//   node test/probes/roots-timeout.mjs [delayMs=0] [testName]
//
// Measured on 5ef4ddf at load ~10-12 (14 cores): 0 ms PASS 18.6 s, 50 ms PASS 24.9 s, 100 ms PASS 29.2 s,
// 150 ms FAIL 'Test timed out in 30000ms', 200 ms FAIL. (The scan's own git calls run partly in
// parallel, so the test grows by less than 210 × delay.) A fix that bounds each test's share of the
// work (one test per (config, flags) case: 35 git calls each) is expected to pass at 200 ms (not yet run).
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import console from 'node:console';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const delayMs = Number(process.argv[2] ?? 0);
const name = process.argv[3] ?? 'AC1, AC3: --root and --no-root apply to that run only';
const realGit = execFileSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
// Runs outside Vitest, so it makes and removes its own temp dir.
const shimDir = join(tmpdir(), `dbg-gitshim-${process.pid}`);
mkdirSync(shimDir);
const log = join(shimDir, 'calls.log');
writeFileSync(join(shimDir, 'git'), `#!/bin/sh\nprintf '%s\\n' "$1" >> '${log}'\n${delayMs > 0 ? `sleep ${(delayMs / 1000).toFixed(3)}\n` : ''}exec '${realGit}' "$@"\n`);
chmodSync(join(shimDir, 'git'), 0o755);
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const vitest = join(dirname(createRequire(join(root, 'package.json')).resolve('vitest/package.json')), 'vitest.mjs');
const t0 = Date.now();
let r;
let calls = 0;
try {
  r = spawnSync(process.execPath, [vitest, 'run', 'test/roots.test.ts', '-t', name, '--no-color'], {
    cwd: root, encoding: 'utf8', env: { ...process.env, PATH: `${shimDir}:${process.env.PATH}` },
  });
  try { calls = readFileSync(log, 'utf8').split('\n').filter(Boolean).length; } catch { /* no git call */ }
} finally {
  rmSync(shimDir, { recursive: true, force: true });
}
const wall = Date.now() - t0;
const out = `${r.stdout}\n${r.stderr}`;
const line = out.split('\n').find((l) => l.includes(name)) ?? '';
const timedOut = /Test timed out in (\d+)ms/.exec(out);
console.log(`delay ${delayMs} ms/git call: ${r.status === 0 ? 'PASS' : 'FAIL'}${timedOut ? ` (timed out at ${timedOut[1]} ms)` : ''}; `
  + `${calls} git calls; test line: ${line.trim().slice(0, 40)}… ${(/(\d+)ms\s*$/.exec(line) ?? [])[1] ?? '?'} ms; wall ${wall} ms`);
process.exitCode = r.status === 0 ? 0 : 1;
