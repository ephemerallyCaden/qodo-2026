// AGENTS.md Rule 12 (#139): a "Checked by:" line names only paths, globs, npm scripts and CI jobs
// that exist. The negative fixture proves the check can fail (adopted rule #135).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkedByProblems, checkedByTargets, classify, expandBraces, globRegex, jobNames, repoFacts } from './fixtures/checked-by.js';

const root = new URL('..', import.meta.url).pathname;
const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const repo = repoFacts(root);

describe('AGENTS.md "Checked by:" lines (Rule 12)', () => {
  it('name only paths, globs, npm scripts and CI jobs that exist', () => {
    const agents = read('AGENTS.md');
    // Not vacuous: the parser finds the lines and the targets on them.
    const named = checkedByTargets(agents);
    expect(agents.split('\n').filter((l) => l.includes('**Checked by:**')).length).toBeGreaterThanOrEqual(12);
    expect(new Set(named.map((n) => n.line)).size).toBeGreaterThanOrEqual(6);
    expect(named.map((n) => n.target.kind)).toEqual(expect.arrayContaining(['path', 'script']));
    expect(named.map((n) => n.token)).toEqual(expect.arrayContaining(['test/classify.test.ts', 'npm run lint', 'src/state/']));
    expect(checkedByProblems(agents, repo)).toEqual([]);
  });

  it('fails on AGENTS.md with one of its test files renamed away', () => {
    const agents = read('AGENTS.md');
    expect(agents).toContain('`test/classify.test.ts`');
    const line = agents.split('\n').findIndex((l) => l.includes('**Checked by:**') && l.includes('`test/classify.test.ts`')) + 1;
    expect(checkedByProblems(agents.replace('`test/classify.test.ts`', '`test/classify-gone.test.ts`'), repo))
      .toEqual([`line ${line}: \`test/classify-gone.test.ts\`: no file or folder test/classify-gone.test.ts`]);
  });

  it('fails on a missing path, glob, script, job or brace alternative, and skips code tokens and review items', () => {
    expect(checkedByProblems(read('test/fixtures/agents-md/checked-by-missing.md'), repo)).toEqual([
      'line 6: `test/no-such-file.test.ts`: no file or folder test/no-such-file.test.ts',
      'line 6: `src/no-such-dir/**/*.ts`: nothing matches src/no-such-dir/**/*.ts',
      'line 6: `npm run no-such-script`: no npm script "no-such-script" in package.json',
      'line 6: `no-such-job`: no job "no-such-job" in .github/workflows/*.yml',
      'line 12: `src/{scan,no-such-folder}/**`: nothing matches src/no-such-folder/**',
    ]);
  });
});

describe('the checker itself', () => {
  it('tells targets from code tokens', () => {
    expect(classify('test/x.test.ts', '', '')).toEqual({ kind: 'path', path: 'test/x.test.ts' });
    expect(classify('src/state/', '', '')).toEqual({ kind: 'path', path: 'src/state' });
    expect(classify('src/scan/repo.ts:12-20', '', '')).toEqual({ kind: 'path', path: 'src/scan/repo.ts' });
    expect(classify('package.json', '', '')).toEqual({ kind: 'path', path: 'package.json' });
    expect(classify('**/*.glsl', '', '')).toEqual({ kind: 'glob', glob: '**/*.glsl' });
    expect(classify('npm run -s factory:build', '', '')).toEqual({ kind: 'script', name: 'factory:build' });
    expect(classify('npm test', '', '')).toEqual({ kind: 'script', name: 'test' });
    expect(classify('goldens', 'the ', ' job, on push')).toEqual({ kind: 'job', name: 'goldens' });
    expect(classify('render', 'CI job ', '')).toEqual({ kind: 'job', name: 'render' });
    for (const code of ['-z', 'fs', 'await', 'sendable()', 'SEND_LIMITS', "'\\x01'", '%x01', '#000000', '0x000000', 'writeFile*', 'npm ci',
      'https://example.com/a', '<git-common-dir>/commet', '/tmp/snap.json', 'node dist/cli.js scan']) expect(classify(code, '', ''), code).toBeNull();
  });

  it('matches globs and braces as the docs write them', () => {
    expect(expandBraces('src/{core,scan,attrib}/**')).toEqual(['src/core/**', 'src/scan/**', 'src/attrib/**']);
    expect(expandBraces('a/{b,{c,d}}.ts')).toEqual(['a/b.ts', 'a/c.ts', 'a/d.ts']);
    expect(globRegex('src/scan/**').test('src/scan/a/b.ts')).toBe(true);
    expect(globRegex('**/*.glsl').test('web/src/x.glsl')).toBe(true);
    expect(globRegex('**/*.glsl').test('x.glsl')).toBe(true);
    expect(globRegex('test/*.test.ts').test('test/a/b.test.ts')).toBe(false);
    expect(globRegex('src/*').test('src/scan/x.ts')).toBe(true); // a folder match counts for its files
    expect(globRegex('src/a.ts').test('src/aXts')).toBe(false);
  });

  it('reads job ids from a workflow, not its steps', () => {
    expect(jobNames('name: CI\non: push\njobs:\n  check:\n    runs-on: x\n    steps:\n      - name: a\n  render:\n    needs: check\n# done\n')).toEqual(['check', 'render']);
    expect([...repo.jobs]).toEqual(expect.arrayContaining(jobNames(read('.github/workflows/ci.yml'))));
    expect(repo.jobs.size).toBeGreaterThan(0);
  });
});
