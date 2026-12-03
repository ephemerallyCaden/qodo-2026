// The wisdom-check skill's Qodo read wrapper (.claude/skills/wisdom-check/scripts/qread.sh, Qodo PR #404
// ce511573, ebe6587d). The skill used a fixed /tmp/wisdom-check-<N> directory, made only by the wrapper's own
// `mkdir -p` in step 3, so step 1's `gh issue view … > /tmp/wisdom-check-<N>/ticket.json` failed on a first run.
// The wrapper also wrote into whatever directory it was given: on a shared machine another user could make that
// directory first, read the responses, or point the writes elsewhere with a symlink.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { realTempDir } from './fixtures/tmp.js';

const QREAD = resolve(import.meta.dirname, '../.claude/skills/wisdom-check/scripts/qread.sh');

/** A stand-in qodo CLI: logs its argv, prints a JSON answer and a trace line, exits 0. */
function fakeQodo(root: string): { bin: string; log: string } {
  const log = join(root, 'qodo-argv.log');
  const bin = join(root, 'qodo');
  writeFileSync(bin, `#!/bin/sh\nprintf '%s\\n' "$*" >> '${log}'\necho '{"ok":true}'\necho '  trace 0123abcd' >&2\n`);
  chmodSync(bin, 0o755);
  return { bin, log };
}

const run = (env: NodeJS.ProcessEnv, ...args: string[]) =>
  spawnSync(QREAD, args, { encoding: 'utf8', env: { ...process.env, ...env } });

describe('wisdom-check qread.sh', () => {
  it('init makes a new private run directory, so step 1 can write the ticket into it on a first run', () => {
    const tmp = realTempDir('commet-wisdom-');
    const first = run({ TMPDIR: tmp }, 'init', '311');
    expect(first.status, first.stderr).toBe(0);
    const dir = first.stdout.trim();
    expect(dirname(dir)).toBe(tmp);
    expect(basename(dir)).toMatch(/^wisdom-check-311\.[A-Za-z0-9]{6}$/);
    const st = lstatSync(dir);
    expect(st.isDirectory()).toBe(true);
    expect(st.mode & 0o777).toBe(0o700);
    expect(st.uid).toBe(process.getuid?.());
    // step 1's redirect, before any qread.sh call has run
    const redirect = spawnSync('/bin/sh', ['-c', `echo '{"number":311}' > "$1/ticket.json"`, 'sh', dir], { encoding: 'utf8' });
    expect(redirect.status, redirect.stderr).toBe(0);
    const again = run({ TMPDIR: tmp }, 'init', '311').stdout.trim();
    expect(again, 'every run gets its own directory').not.toBe(dir);
  });

  it('init refuses anything but an issue number', () => {
    const tmp = realTempDir('commet-wisdom-');
    for (const bad of [[], ['../x'], ['311', 'extra'], ['3a']]) {
      expect(run({ TMPDIR: tmp }, 'init', ...bad).status).toBe(2);
    }
  });

  it('writes a call into a directory from init and records it', () => {
    const tmp = realTempDir('commet-wisdom-');
    const q = fakeQodo(tmp);
    const dir = run({ TMPDIR: tmp }, 'init', '7').stdout.trim();
    const r = run({ QODO: q.bin }, dir, 'grep-x', 'codebase', 'grep', '--repo', 'o/r', '--pattern', 'x');
    expect(r.status, r.stderr).toBe(0);
    expect(readFileSync(q.log, 'utf8')).toBe('read codebase grep --repo o/r --pattern x --json\n');
    expect(readFileSync(join(dir, 'calls', '01-grep-x.json'), 'utf8')).toBe('{"ok":true}\n');
    expect(readFileSync(join(dir, 'calls.tsv'), 'utf8')).toMatch(/^01\tgrep-x\tcodebase grep .*\texit=0\ttrue\t\t\ttrace=0123abcd\n$/);
  });

  it('refuses a directory another user could reach, a symlink or a missing one, before qodo runs', () => {
    const tmp = realTempDir('commet-wisdom-');
    const q = fakeQodo(tmp);
    const open = join(tmp, 'wisdom-check-9');           // the old fixed name, made first and left open
    mkdirSync(open);
    chmodSync(open, 0o777);
    const target = join(tmp, 'elsewhere');
    mkdirSync(target, { mode: 0o700 });
    const link = join(tmp, 'wisdom-check-10');          // a symlink pointing the writes elsewhere
    symlinkSync(target, link);
    const missing = join(tmp, 'wisdom-check-11');       // the old `mkdir -p` made this silently
    for (const [dir, why] of [[open, 'open to group or others'], [link, 'is a symlink'], [missing, 'does not exist']] as const) {
      const r = run({ QODO: q.bin }, dir, 'grep-x', 'codebase', 'grep', '--pattern', 'x');
      expect(r.status, dir).toBe(2);
      expect(r.stderr).toContain(why);
    }
    expect(existsSync(q.log), 'qodo never ran').toBe(false);
    expect(existsSync(join(open, 'calls')) || existsSync(join(target, 'calls')) || existsSync(missing)).toBe(false);
  });
});
