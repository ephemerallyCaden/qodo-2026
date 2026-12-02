// The supply-chain gate and the mutation run (.github/workflows/supply-chain.yml, mutation.yml): what each
// workflow may run, and when. A line reader like test/ci.test.ts's, not a YAML parser: it reads block-style
// steps at these files' own indentation, and fails when it can't find what it looks for.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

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
