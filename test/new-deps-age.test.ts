// The supply-chain age check (scripts/new-deps-age.mjs, .github/workflows/supply-chain.yml), run as the workflow
// runs it, against a fake `npm` first on PATH: a test never reaches the registry.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { check, MIN_AGE_DAYS } from '../scripts/new-deps-age.mjs';
import { tempDir } from './fixtures/tmp.js';

const SCRIPT = join(import.meta.dirname, '../scripts/new-deps-age.mjs');
const DAY = 24 * 60 * 60 * 1000;
/** An ISO time `days` before now. The script reads its clock later, so its age is never less than `days`. */
const daysAgo = (days: number) => new Date(Date.now() - days * DAY).toISOString();

type Entry = string | Record<string, unknown>;
/** A v3 lockfile: each key is a package installed at node_modules/<key>, each value its version or whole entry. */
function lockfile(packages: Record<string, Entry>): string {
  const entries = Object.fromEntries(Object.entries(packages).map(([name, e]) => {
    const entry = typeof e === 'string'
      ? { version: e, resolved: `https://registry.npmjs.org/${name}/-/${name}-${e}.tgz`, integrity: 'sha512-AAAA' }
      : e;
    return [`node_modules/${name}`, entry];
  }));
  return JSON.stringify({ name: 'x', lockfileVersion: 3, requires: true, packages: { '': { name: 'x' }, ...entries } });
}

// The fake npm: answers `npm view … -- <spec> time` from a table, logs its argv, and fails like npm does for
// a spec it doesn't hold ('fail') or prints nothing ('empty').
const FAKE_NPM = `
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_NPM_LOG, JSON.stringify(args) + '\\n');
const spec = args[args.indexOf('--') + 1];
const hit = JSON.parse(fs.readFileSync(process.env.FAKE_NPM_DB, 'utf8'))[spec];
if (hit === undefined || hit === 'fail') {
  process.stderr.write("npm error code E404\\nnpm error 404 '" + spec + "' is not in this registry.\\n");
  process.exit(1);
}
if (hit !== 'empty') process.stdout.write(JSON.stringify({ created: '2001-01-01T00:00:00.000Z', [spec.slice(spec.lastIndexOf('@') + 1)]: hit }));
`;

interface Run { status: number | null; stdout: string; calls: string[][] }

/** Runs the script with the fake npm on PATH; `published` maps `name@version` to its publish time. */
function run(args: (dir: string) => string[], published: Record<string, string>, cwd?: string): Run {
  const dir = tempDir('commet-deps-age-');
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(join(dir, 'fake-npm.cjs'), FAKE_NPM);
  writeFileSync(join(bin, 'npm'), `#!/bin/sh\nexec "${process.execPath}" "${join(dir, 'fake-npm.cjs')}" "$@"\n`);
  chmodSync(join(bin, 'npm'), 0o755);
  writeFileSync(join(dir, 'db.json'), JSON.stringify(published));
  const log = join(dir, 'calls.log');
  writeFileSync(log, '');
  const r = spawnSync(process.execPath, [SCRIPT, ...args(dir)], {
    cwd: cwd ?? dir,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}:${process.env['PATH'] ?? ''}`, FAKE_NPM_DB: join(dir, 'db.json'), FAKE_NPM_LOG: log },
  });
  const calls = readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as string[]);
  return { status: r.status, stdout: r.stdout, calls };
}

/** Runs the script on a before/after lockfile pair. */
function compare(before: string, after: string, published: Record<string, string>): Run {
  return run((dir) => {
    writeFileSync(join(dir, 'before.json'), before);
    writeFileSync(join(dir, 'after.json'), after);
    return ['--base-lockfile', join(dir, 'before.json'), '--lockfile', join(dir, 'after.json')];
  }, published);
}

const row = (stdout: string, name: string) => stdout.split('\n').find((l) => l.startsWith(`| ${name} |`));
const looked = (r: Run) => r.calls.map((c) => c[c.indexOf('--') + 1]);

describe('new-deps-age: every package version a PR adds or moves to is at least 7 days old', () => {
  it('checks an added package on the public registry, outside any project .npmrc, and passes one 30 days old', () => {
    const r = compare(lockfile({ a: '1.0.0' }), lockfile({ a: '1.0.0', b: '2.0.0' }), { 'b@2.0.0': daysAgo(30) });
    expect(r.status).toBe(0);
    expect(r.calls).toEqual([['view', '--registry=https://registry.npmjs.org/', '--json', '--', 'b@2.0.0', 'time']]);
    expect(row(r.stdout, 'b')).toMatch(/^\| b \| 2\.0\.0 \| new package \| \S+ \| 30\.0 days \| ok \|$/);
    expect(r.stdout).toContain('Passed: 1 new package version(s), all at least 7 days old.');
  });

  it('checks a version bump, and leaves an unchanged package alone', () => {
    const r = compare(lockfile({ a: '1.0.0', c: '3.0.0' }), lockfile({ a: '1.1.0', c: '3.0.0' }), { 'a@1.1.0': daysAgo(10) });
    expect(r.status).toBe(0);
    expect(looked(r)).toEqual(['a@1.1.0']);
    expect(row(r.stdout, 'a')).toMatch(/\| a \| 1\.1\.0 \| base had 1\.0\.0 \|.*\| ok \|$/);
  });

  it('lists a removed package without looking it up', () => {
    const r = compare(lockfile({ a: '1.0.0', gone: '0.1.0' }), lockfile({ a: '1.0.0' }), {});
    expect(r.status).toBe(0);
    expect(r.calls).toEqual([]);
    expect(r.stdout).toMatch(/^No new or changed package versions in \S+after\.json\.$/m);
    expect(r.stdout).toContain('Removed (not checked): gone@0.1.0');
  });

  it('passes a version published exactly 7 days ago', () => {
    const r = compare(lockfile({}), lockfile({ a: '1.0.0' }), { 'a@1.0.0': daysAgo(7) });
    expect(r.status).toBe(0);
    expect(row(r.stdout, 'a')).toMatch(/\| 7\.0 days \| ok \|$/);
  });

  it('draws the line at exactly 7 days: 7 days to the millisecond passes, a millisecond less fails and reads 6.9', () => {
    const now = Date.parse('2026-12-02T00:00:00.000Z');
    const at = (ms: number) => () => ({ published: new Date(ms).toISOString(), ms });
    expect(MIN_AGE_DAYS).toBe(7);
    expect(check(lockfile({}), lockfile({ a: '1.0.0' }), now, at(now - 7 * DAY)).ok).toBe(true);
    const under = check(lockfile({}), lockfile({ a: '1.0.0' }), now, at(now - 7 * DAY + 1));
    expect(under.ok).toBe(false);
    expect(row(under.report, 'a')).toMatch(/\| 6\.9 days \| \*\*fail\*\*: under 7 days old \|$/);
  });

  it('fails a version published 6 days ago, and still lists every other new version', () => {
    const r = compare(lockfile({}), lockfile({ a: '1.0.0', b: '1.0.0' }), { 'a@1.0.0': daysAgo(6), 'b@1.0.0': daysAgo(400) });
    expect(r.status).toBe(1);
    expect(row(r.stdout, 'a')).toMatch(/\| 6\.0 days \| \*\*fail\*\*: under 7 days old \|$/);
    expect(row(r.stdout, 'b')).toMatch(/\| 400\.0 days \| ok \|$/);
    expect(r.stdout).toContain('**Failed:** 1 of 2 new package version(s)');
  });

  it('fails closed when npm view fails, prints nothing, or has no time for the version (Rule 1)', () => {
    const r = compare(lockfile({}), lockfile({ made: '1.0.0', blank: '1.0.0', odd: '1.0.0' }), {
      'made@1.0.0': 'fail', 'blank@1.0.0': 'empty', 'odd@1.0.0': 'not a date',
    });
    expect(r.status).toBe(1);
    expect(row(r.stdout, 'made')).toContain("**fail**: npm view failed: 404 'made@1.0.0' is not in this registry.");
    expect(row(r.stdout, 'blank')).toContain('**fail**: npm view printed no publish times');
    expect(row(r.stdout, 'odd')).toContain('**fail**: no publish time for 1.0.0');
    expect(r.stdout).toContain('**Failed:** 3 of 3');
  });

  it('refuses a name or version that could pass for an npm option, without running npm', () => {
    const r = compare(lockfile({}), lockfile({ '--registry=https:/evil.example': '1.0.0', ok: { version: '--json' } }), {});
    expect(r.status).toBe(1);
    expect(r.calls).toEqual([]);
    expect(r.stdout.match(/\*\*fail\*\*: not a valid package name and version/g)).toHaveLength(2);
  });

  it('checks an alias under its real name, and skips the root project and local links', () => {
    const r = compare(lockfile({}), lockfile({
      'str': { name: 'string-width', version: '4.2.3', resolved: 'https://registry.npmjs.org/string-width/-/string-width-4.2.3.tgz' },
      'local': { resolved: 'packages/local', link: true },
    }), { 'string-width@4.2.3': daysAgo(900) });
    expect(r.status).toBe(0);
    expect(looked(r)).toEqual(['string-width@4.2.3']);
  });

  it('fails when a lockfile can\'t be read, and on a usage error', () => {
    const bad = compare('{"lockfileVersion": 1, "dependencies": {}}', lockfile({}), {});
    expect(bad.status).toBe(1);
    expect(bad.stdout).toContain('**Failed:** the base lockfile is not an npm v2 or v3 lockfile');
    for (const args of [['--lockfile', 'x.json'], ['--head', 'HEAD'], ['--base-lockfile', 'a.json', '--head', 'HEAD'], ['--base']]) {
      expect(run(() => args, {}).status).toBe(2);
    }
  });

  it('reads the base from a git revision, where a missing lockfile makes every package new', () => {
    const repo = tempDir('commet-deps-age-repo-');
    const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args], { cwd: repo, encoding: 'utf8' });
    git('init', '-q');
    writeFileSync(join(repo, 'README.md'), 'x\n');
    git('add', 'README.md');
    git('commit', '-q', '-m', 'no lockfile');
    writeFileSync(join(repo, 'package-lock.json'), lockfile({ a: '1.0.0' }));
    const none = run(() => ['--base', 'HEAD'], { 'a@1.0.0': daysAgo(8) }, repo);
    expect(none.status).toBe(0);
    expect(looked(none)).toEqual(['a@1.0.0']);
    git('add', 'package-lock.json');
    git('commit', '-q', '-m', 'lockfile');
    writeFileSync(join(repo, 'package-lock.json'), lockfile({ a: '1.0.0', b: '1.0.0' }));
    const bumped = run(() => ['--base', 'HEAD'], { 'b@1.0.0': daysAgo(2) }, repo);
    expect(bumped.status).toBe(1);
    expect(looked(bumped)).toEqual(['b@1.0.0']);
    expect(run(() => ['--base', 'no-such-rev'], {}, repo).stdout).toContain("**Failed:** can't read the base revision no-such-rev");
  });

  it('with --head, reads both lockfiles from git, never the work tree, for a project in a subfolder too', () => {
    const repo = tempDir('commet-deps-age-repo-');
    const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args], { cwd: repo, encoding: 'utf8' });
    const lock = join(repo, 'sub/package-lock.json');
    git('init', '-q');
    mkdirSync(join(repo, 'sub'));
    writeFileSync(lock, lockfile({ a: '1.0.0' }));
    git('add', 'sub/package-lock.json');
    git('commit', '-q', '-m', 'base');
    writeFileSync(lock, lockfile({ a: '1.0.0', b: '1.0.0' }));
    git('commit', '-q', '-am', 'head');
    // The work tree says something else again: only the head commit counts.
    writeFileSync(lock, lockfile({ a: '1.0.0', w: '1.0.0' }));
    const r = run(() => ['--base', 'HEAD~1', '--head', 'HEAD', '--lockfile', 'sub/package-lock.json'], { 'b@1.0.0': daysAgo(9) }, repo);
    expect(r.status).toBe(0);
    expect(looked(r)).toEqual(['b@1.0.0']);
    expect(r.stdout).toContain('### New package versions: sub/package-lock.json');
    const gone = run(() => ['--base', 'HEAD', '--head', 'HEAD', '--lockfile', 'other/package-lock.json'], {}, repo);
    expect(gone.status).toBe(1);
    expect(gone.stdout).toContain("**Failed:** other/package-lock.json isn't in the head revision HEAD");
    expect(run(() => ['--base', 'HEAD', '--head', 'nope', '--lockfile', 'sub/package-lock.json'], {}, repo).stdout)
      .toContain("**Failed:** can't read the head revision nope");
  });
});
