// The supply-chain gate and the mutation run (.github/workflows/supply-chain.yml, mutation.yml): what each
// workflow may run, and when. A line reader like test/ci.test.ts's, not a YAML parser: it reads block-style
// steps at these files' own indentation, and fails when it can't find what it looks for.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempDir } from './fixtures/tmp.js';

const read = (name: string) => readFileSync(join(import.meta.dirname, '../.github/workflows', name), 'utf8');

/** The `paths:` filter of one trigger in the `on:` block. */
function triggerPaths(yaml: string, event: string): string[] {
  const on = /^on:\n([\s\S]*?)^\S/m.exec(yaml)?.[1];
  const body = on && new RegExp(`^ {2}${event}:\\n((?:(?: {4}.*)?\\n)*)`, 'm').exec(on)?.[1];
  if (!body) throw new Error(`no ${event} trigger`);
  return [...body.matchAll(/^ {6}- '([^']+)'$/gm)].map((m) => m[1]!);
}

/** The job's steps, each as its own lines: from one `      - ` to the next. */
function steps(yaml: string): string[] {
  const body = /^ {4}steps:\n([\s\S]*)$/m.exec(yaml)?.[1];
  if (!body) throw new Error('no steps');
  return body.split(/\n(?= {6}- )/).filter((s) => s.trim() !== '');
}
/** A named step's `run: |` block, dedented. */
function stepRun(yaml: string, name: string): string {
  const step = steps(yaml).find((s) => s.startsWith(`      - name: ${name}\n`));
  const m = step && /^( +)run: \|\n((?:\1 {2}.*\n|\n)*)/m.exec(`${step}\n`);
  if (!m) throw new Error(`no run block in step ${name}`);
  return m[2]!.split('\n').map((l) => l.slice(m[1]!.length + 2)).join('\n');
}

/** A throwaway repo, and a way to commit files to it (null deletes one). */
function repo() {
  const dir = tempDir('commet-ci-checks-');
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args], { cwd: dir, encoding: 'utf8' }).trim();
  git('init', '-q');
  const commit = (files: Record<string, string | null>) => {
    for (const [path, text] of Object.entries(files)) {
      if (text === null) rmSync(join(dir, path));
      else {
        mkdirSync(dirname(join(dir, path)), { recursive: true });
        writeFileSync(join(dir, path), text);
      }
    }
    git('add', '-A');
    git('commit', '-q', '--allow-empty', '-m', 'x');
    return git('rev-parse', 'HEAD');
  };
  return { dir, commit };
}

/** Runs a step's script in `cwd` as Actions would, with bash; returns its status, log and outputs. */
function runStep(script: string, cwd: string, env: Record<string, string>) {
  const temp = tempDir('commet-ci-step-');
  const files = { RUNNER_TEMP: temp, GITHUB_OUTPUT: join(temp, 'output'), GITHUB_STEP_SUMMARY: join(temp, 'summary') };
  writeFileSync(files.GITHUB_OUTPUT, '');
  const r = spawnSync('bash', ['-e', '-c', script], { cwd, encoding: 'utf8', env: { PATH: process.env['PATH'] ?? '', HOME: cwd, ...files, ...env } });
  const outputs = Object.fromEntries(readFileSync(files.GITHUB_OUTPUT, 'utf8').split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
  return { status: r.status, log: r.stdout + r.stderr, outputs };
}

const stepIf = (step: string) => /^ {6}(?:- | {2})if: (.+)$/m.exec(step)?.[1];
const runLines = (step: string) => step.split('\n').filter((l) => /^\s+npm ci\b|^\s*- run: npm ci\b/.test(l));

describe('supply-chain.yml', () => {
  const yaml = read('supply-chain.yml');

  it('gates from the default branch (pull_request_target), with the same filter as the advisory pull_request run (Qodo 2639b668)', () => {
    const gate = triggerPaths(yaml, 'pull_request_target');
    expect(triggerPaths(yaml, 'pull_request')).toEqual(gate);
    // Its own files, so a PR changing the gate runs it, and every npm project: monitoring/checkly too (Qodo 82d27275).
    expect(gate).toEqual(expect.arrayContaining(['package.json', 'package-lock.json', '**/package.json', '**/package-lock.json', '**/.npmrc',
      '.github/workflows/supply-chain.yml', 'scripts/new-deps-age.mjs']));
  });

  it('never checks out or runs the PR\'s files: it reads them from git and runs only the checked-out gate', () => {
    expect(yaml).not.toMatch(/^\s+ref:/m); // every checkout is the event's own: the default branch for the gate
    expect(yaml).not.toMatch(/pull_request\.head\.(ref|repo)/);
    const nodeRuns = yaml.split('\n').filter((l) => /^\s+node\s/.test(l)).map((l) => l.trim());
    expect(nodeRuns).toEqual(['node "$GITHUB_WORKSPACE/scripts/new-deps-age.mjs" --base "$BASE" --head "$HEAD" --lockfile "${lock#./}" \\']);
    expect(yaml).toContain('git show "$HEAD:./$d/package-lock.json" > "$RUNNER_TEMP/pr/$d/package-lock.json"');
  });

  it('installs without scripts, in the temp copy, and only once every check before it passed (Qodo f47aad44)', () => {
    const all = steps(yaml);
    const installs = all.filter((s) => runLines(s).length > 0);
    expect(installs).toHaveLength(1);
    const install = installs[0]!;
    expect(runLines(install).map((l) => l.trim())).toEqual(['npm ci --ignore-scripts --no-audit --no-fund']);
    expect(install).toContain('cd "$RUNNER_TEMP/pr/$d"');
    // No `if:` at all: GitHub's default success() skips it after any failed check. An explicit condition
    // with !cancelled() or always() would let it run after one.
    expect(stepIf(install)).toBeUndefined();
    expect(all.indexOf(install)).toBe(all.length - 1);
  });
});

describe('supply-chain.yml: which npm projects it checks (Qodo 027fa72d)', () => {
  const files = stepRun(read('supply-chain.yml'), "Read the PR's npm projects as data");
  const withDeps = JSON.stringify({ name: 'x', devDependencies: { a: '1.0.0' } });
  const lock = JSON.stringify({ lockfileVersion: 3, packages: {} });
  const run = (dir: string, head: string) => runStep(files, dir, { HEAD: head, GITHUB_EVENT_NAME: 'pull_request' });

  it('checks every folder with a package-lock.json, and lets a package.json that declares nothing go without one', () => {
    const { dir, commit } = repo();
    const head = commit({ 'package.json': withDeps, 'package-lock.json': lock, 'sub/package.json': withDeps, 'sub/package-lock.json': lock,
      'test/fixture/package.json': JSON.stringify({ type: 'module', dependencies: {} }) });
    const r = run(dir, head);
    expect(r.status).toBe(0);
    expect(r.outputs['projects']).toBe('. sub');
  });

  it('fails a package.json that declares dependencies with no package-lock.json beside it, or is unreadable', () => {
    const { dir, commit } = repo();
    commit({ 'package.json': withDeps, 'package-lock.json': lock, 'sub/package.json': withDeps, 'odd/package.json': '{ not json' });
    const r = run(dir, commit({}));
    expect(r.status).toBe(1);
    expect(r.log).toContain('::error::sub/package.json declares dependencies but has no package-lock.json beside it');
    expect(r.log).toContain('::error::odd/package.json declares dependencies but has no package-lock.json beside it');
    // A PR that deletes the root lockfile.
    const gone = run(dir, commit({ 'sub/package.json': null, 'odd/package.json': null, 'package-lock.json': null }));
    expect(gone.status).toBe(1);
    expect(gone.log).toContain('::error::package.json declares dependencies but has no package-lock.json beside it');
  });

  it('fails when the PR head has no package-lock.json at all', () => {
    const { dir, commit } = repo();
    const r = run(dir, commit({ 'README.md': 'x\n' }));
    expect(r.status).toBe(1);
    expect(r.log).toContain('::error::no package-lock.json at the PR head');
  });
});

describe('mutation.yml: which tests a run gets (Qodo e8788b3e)', () => {
  const pick = stepRun(read('mutation.yml'), 'Pick the files to mutate');
  const source = 'export const a = (x: number) => x + 1;\n';

  it('narrows to the test files that import the changed files directly, only when every changed file has one', () => {
    const { dir, commit } = repo();
    const base = commit({ 'src/core/a.ts': source, 'src/core/b.ts': source, 'test/a.test.ts': "import { a } from '../src/core/a.js';\n" });
    const onlyA = commit({ 'src/core/a.ts': `${source}export const c = 2;\n` });
    const r = runStep(pick, dir, { EVENT: 'pull_request', BASE: base, HEAD: onlyA });
    expect(r.status).toBe(0);
    expect(r.outputs).toMatchObject({ mutate: 'src/core/a.ts:2-2', tests: 'test/a.test.ts', untested: '' });
    // b.ts has no test of its own: --testFiles a.test.ts would leave its mutants with no test at all.
    const both = commit({ 'src/core/b.ts': `${source}export const d = 3;\n` });
    const r2 = runStep(pick, dir, { EVENT: 'pull_request', BASE: base, HEAD: both });
    expect(r2.status).toBe(0);
    expect(r2.outputs).toMatchObject({ mutate: 'src/core/a.ts:2-2,src/core/b.ts:2-2', tests: '', untested: 'src/core/b.ts' });
  });
});

describe('mutation.yml', () => {
  const yaml = read('mutation.yml');

  it('installs the repo without dependency install scripts (Qodo 8e43b4d9)', () => {
    const installs = steps(yaml).flatMap(runLines).map((l) => l.trim().replace(/^- run: /, ''));
    expect(installs).toEqual(['npm ci --ignore-scripts']);
  });

  it('installs TypeScript and Vitest beside Stryker at the repo\'s own versions (the first run failed without TypeScript)', () => {
    expect(yaml).toContain('-p "vitest@$vitest" -p "typescript@$typescript"');
    expect(yaml).toContain('typescript=$(version typescript)');
  });
});
