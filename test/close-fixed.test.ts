// Closing the issues a PR fixes when it merges into a session branch (.github/workflows/close-fixed.yml): what
// the workflow may do, and its script run as Actions runs it, with the real jq and a fake `gh` first on PATH.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempDir } from './fixtures/tmp.js';

const yaml = readFileSync(join(import.meta.dirname, '../.github/workflows/close-fixed.yml'), 'utf8');
/** The workflow without its comment lines, which may name what it must not use. */
const code = yaml.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
/** Open issues 1..n, for the fake gh. */
const open = (n: number): Record<number, Issue> => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, {}]));

/** The job's one `run: |` block, dedented. */
const script = (() => {
  const m = /^( +)run: \|\n((?:\1 {2}.*\n|\n)*)/m.exec(yaml);
  if (!m) throw new Error('no run block in close-fixed.yml');
  return m[2]!.split('\n').map((l) => l.slice(m[1]!.length + 2)).join('\n');
})();

describe('close-fixed.yml', () => {
  it('runs only when a PR merges into a session branch, on pull_request', () => {
    expect(yaml).toMatch(/^on:\n {2}pull_request:\n {4}types: \[closed\]\n/m);
    expect(code).not.toContain('pull_request_target');
    expect(yaml).toMatch(/^ {4}if: github\.event\.pull_request\.merged == true && startsWith\(github\.event\.pull_request\.base\.ref, 'session\/'\)$/m);
    expect(yaml).toMatch(/^ {4}timeout-minutes: 5$/m);
  });

  it('asks for nothing at the top, and for writing issues (and reading PRs) in its job', () => {
    expect(yaml).toMatch(/^permissions: \{\}$/m);
    const job = /^ {4}permissions:\n((?: {6}.*\n)+)/m.exec(yaml)?.[1];
    const keys = job?.split('\n').filter((l) => /^ {6}[a-z-]+:/.test(l)).map((l) => l.trim());
    expect(keys).toEqual(['issues: write', 'pull-requests: read']);
  });

  it('checks nothing out, uses no action, and gets the PR body only through env', () => {
    expect(code).not.toMatch(/actions\/checkout|^\s*(- )?uses:/m);
    expect(script).not.toContain('${{');
    expect(yaml.match(/\$\{\{ github\.event\.pull_request\.body \}\}/g)).toEqual(['${{ github.event.pull_request.body }}']);
    expect(yaml).toMatch(/^ {10}BODY: \$\{\{ github\.event\.pull_request\.body \}\}$/m);
  });
});

type Issue = { state?: string; labels?: string[]; pr?: boolean; readFails?: boolean; closeFails?: boolean; garbled?: boolean };

// The fake gh: answers `gh api repos/<repo>/issues/<n>` from a table and records `gh issue close`.
const FAKE_GH = `
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_GH_LOG, JSON.stringify(args) + '\\n');
const db = JSON.parse(fs.readFileSync(process.env.FAKE_GH_DB, 'utf8'));
if (args[0] === 'api') {
  const n = /^repos\\/o\\/r\\/issues\\/(\\d+)$/.exec(args[1])?.[1];
  const issue = n === undefined ? undefined : db[n];
  if (!issue || issue.readFails) { process.stderr.write('gh: Not Found (HTTP 404)\\n'); process.exit(1); }
  if (issue.garbled) { process.stdout.write('<html>'); process.exit(0); }
  const out = { number: Number(n), state: issue.state ?? 'open', labels: (issue.labels ?? []).map((name) => ({ name })) };
  if (issue.pr) out.pull_request = { url: 'x' };
  process.stdout.write(JSON.stringify(out));
} else if (args[0] === 'issue' && args[1] === 'close') {
  if (db[args[2]]?.closeFails) process.exit(1);
} else process.exit(2);
`;

interface Run { dir: string; status: number | null; log: string; summary: string; read: number[]; closed: string[][] }

/** Runs the job's script on a PR body, against issues in `db` (missing ones answer 404). */
function run(body: string, db: Record<number, Issue> = {}): Run {
  const dir = tempDir('commet-close-fixed-');
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(join(dir, 'fake-gh.cjs'), FAKE_GH);
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${join(dir, 'fake-gh.cjs')}" "$@"\n`);
  chmodSync(join(bin, 'gh'), 0o755);
  writeFileSync(join(dir, 'db.json'), JSON.stringify(db));
  const log = join(dir, 'calls.log');
  const summary = join(dir, 'summary.md');
  writeFileSync(log, '');
  writeFileSync(summary, '');
  const r = spawnSync('bash', ['-e', '-c', script], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      PATH: `${bin}:${process.env['PATH'] ?? ''}`, HOME: dir, RUNNER_TEMP: dir, GITHUB_STEP_SUMMARY: summary, FAKE_GH_DB: join(dir, 'db.json'), FAKE_GH_LOG: log,
      GH_TOKEN: 'x', REPO: 'o/r', PR: '42', BASE_REF: 'session/week1', MERGE_SHA: 'abcdef0123456789abcdef0123456789abcdef01', BODY: body,
    },
  });
  const calls = readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as string[]);
  return {
    dir,
    status: r.status,
    log: r.stdout + r.stderr,
    summary: readFileSync(summary, 'utf8'),
    read: calls.filter((c) => c[0] === 'api').map((c) => Number(c[1]!.split('/').pop())),
    closed: calls.filter((c) => c[0] === 'issue'),
  };
}
const closeCall = (n: number) => ['issue', 'close', String(n), '--repo', 'o/r', '--reason', 'completed', '--comment', 'Fixed by #42, merged into session/week1 at abcdef0'];

describe('close-fixed.yml: its script', () => {
  it('closes each issue named after any of the nine keywords, in any case and with a colon, once, in order', () => {
    const r = run('Fixes #3 and fix #1. CLOSES: #4, closed #5; Close #6\nresolve #7 Resolves #8 RESOLVED #9 fixed #10\nAlso fixes #3 again.', open(10));
    expect(r.status).toBe(0);
    expect(r.read).toEqual([3, 1, 4, 5, 6, 7, 8, 9, 10]);
    expect(r.closed).toEqual([3, 1, 4, 5, 6, 7, 8, 9, 10].map(closeCall));
    expect(r.summary).toContain('- #3 closed.');
  });

  it('ignores another repo\'s issues, #12a, a keyword inside a word, a number past 9 digits, and a keyword on the line before', () => {
    const r = run('Fixes other/repo#2. fixes #12a. prefixes #13. suffixed #14. closes #1234567890. Fixes\n#15. See #16. fixes#17');
    expect(r.status).toBe(0);
    expect(r.read).toEqual([]);
    expect(r.summary).toContain('The body names no issue of this repo after fixes, closes or resolves.');
  });

  it('leaves alone a pull request, an issue already closed, and a rule-proposal', () => {
    const r = run('Fixes #1, fixes #2, fixes #3, fixes #4', { 1: { pr: true }, 2: { state: 'closed' }, 3: { labels: ['bug', 'rule-proposal'] }, 4: { labels: ['bug'] } });
    expect(r.status).toBe(0);
    expect(r.read).toEqual([1, 2, 3, 4]);
    expect(r.closed).toEqual([closeCall(4)]);
    expect(r.summary).toContain('- #1 is a pull request, not an issue: left alone.');
    expect(r.summary).toContain('- #2 was already closed.');
    expect(r.summary).toContain('- #3 is a rule-proposal: left open for the merge lead to close when the rule lands.');
  });

  it('handles at most 30 issues a PR, and says how many it named', () => {
    const r = run(Array.from({ length: 35 }, (_, i) => `Fixes #${i + 1}`).join('\n'), open(35));
    expect(r.status).toBe(0);
    expect(r.read).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(r.log).toContain('::warning::#42 names 35 issues: only the first 30 are handled');
  });

  it('fails when an issue can\'t be read, closed or made sense of, after trying every other one', () => {
    const r = run('Fixes #1, fixes #2, fixes #3, fixes #4, fixes #5', { 1: { readFails: true }, 2: { closeFails: true }, 3: { garbled: true }, 4: { state: 'weird' }, 5: {} });
    expect(r.status).toBe(1);
    expect(r.closed.map((c) => c[2])).toEqual(['2', '5']);
    expect(r.log).toContain('::error::can\'t read #1: gh: Not Found (HTTP 404)');
    expect(r.log).toContain('::error::can\'t close #2');
    expect(r.log).toContain('::error::can\'t tell whether #3 is an open issue from the API\'s answer');
    expect(r.log).toContain('::error::can\'t tell whether #4 is an open issue from the API\'s answer');
  });

  it('reads the body as data: shell syntax in it never runs', () => {
    const r = run('Fixes #1 $(touch pwned) `touch pwned2` "; touch pwned3; echo "', { 1: {} });
    expect(r.status).toBe(0);
    expect(r.closed).toEqual([closeCall(1)]);
    for (const f of ['pwned', 'pwned2', 'pwned3']) expect(existsSync(join(r.dir, f))).toBe(false);
  });
});
