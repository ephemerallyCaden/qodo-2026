// Probe for #130: after `git commit` returns, does anything still change under `.git/`?
// Every `git commit` starts `git maintenance run --auto --detach`. Since git 2.55 its detached child
// keeps `.git/objects/maintenance.lock` until its background tasks finish (daemonize() hands the lock
// to the child: reassign_tempfile_ownership, setup.c; RelNotes 2.55.0 ps/maintenance-daemonize-lockfix).
// This makes N throwaway repos with git's config isolated the way test/fixtures/hooks.ts does, commits
// once in each exactly as hookRepo() does, walks `.git/` the way tree() does (readdir, then lstat each
// entry) right after the commit returns, and keeps walking for `windowMs`, counting entries that vanish
// between readdir and lstat (tree()'s ENOENT) and paths that appear or disappear.
//
//   node test/probes/maintenance-lock.mjs [runs=200] [windowMs=100] [auto=default|off]
//
// `auto=off` sets maintenance.auto=false in the isolated global config (the suggested fix). Runs outside
// Vitest, so it makes and removes its own temp dir. Measured on 5ef4ddf (Apple git 2.54 vs a git 2.56.1
// built from kernel.org source and put first on PATH): 2.56.1 default 28/100 commits hit ENOENT on
// /objects/maintenance.lock in the first walk; 2.56.1 auto=off 0/100; 2.54 default 0/200 ENOENT.
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import console from 'node:console';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

const runs = Number(process.argv[2] ?? 200);
const windowMs = Number(process.argv[3] ?? 100);
const auto = process.argv[4] ?? 'default';
const root = join(tmpdir(), `dbg-maint-${process.pid}`);

/** Every path under d (relative); an entry gone between readdir and lstat is recorded, as tree() would throw. */
function list(d) {
  const paths = new Set();
  const enoent = [];
  const walk = (p, rel) => {
    for (const e of readdirSync(p, { withFileTypes: true })) {
      const r = `${rel}/${e.name}`;
      try {
        lstatSync(join(p, e.name));
      } catch (err) {
        if (err.code === 'ENOENT') { enoent.push(r); continue; }
        throw err;
      }
      paths.add(r);
      if (e.isDirectory()) walk(join(p, e.name), r);
    }
  };
  walk(d, '');
  return { paths, enoent };
}

const seen = new Map();
const note = (k, ms) => seen.set(k, { n: (seen.get(k)?.n ?? 0) + 1, lastMs: Math.max(seen.get(k)?.lastMs ?? 0, ms) });
let changedRuns = 0;
let enoentRuns = 0;
mkdirSync(root);
try {
  const gitconfig = join(root, 'gitconfig');
  writeFileSync(gitconfig, auto === 'off' ? '[maintenance]\n\tauto = false\n' : '');
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: gitconfig, XDG_CONFIG_HOME: join(root, 'xdg') };
  const git = (cwd, args) => execFileSync('git', args, { cwd, env, encoding: 'utf8' });
  for (let i = 0; i < runs; i++) {
    const dir = join(root, `r${i}`);
    git(root, ['init', '-q', '-b', 'main', dir]);
    for (const [k, v] of [['user.name', 'Probe'], ['user.email', 'probe@example.com'], ['commit.gpgsign', 'false']]) git(dir, ['config', k, v]);
    writeFileSync(join(dir, 'README.md'), '# probe\n');
    git(dir, ['add', 'README.md']);
    git(dir, ['commit', '-q', '-m', 'init']);
    const t0 = process.hrtime.bigint();
    let prev = null;
    let changed = false;
    let hitEnoent = false;
    for (let ms = 0; ms <= windowMs; ms = Number(process.hrtime.bigint() - t0) / 1e6) {
      const now = list(join(dir, '.git'));
      for (const p of now.enoent) { hitEnoent = true; note(`ENOENT (gone between readdir and lstat) ${p}`, ms); }
      if (prev === null) {
        if (now.paths.has('/objects/maintenance.lock')) note('present in the first walk after return: /objects/maintenance.lock', ms);
      } else {
        for (const p of now.paths) if (!prev.has(p)) { changed = true; note(`+ ${p}`, ms); }
        for (const p of prev) if (!now.paths.has(p)) { changed = true; note(`- ${p}`, ms); }
      }
      prev = now.paths;
    }
    if (changed) changedRuns++;
    if (hitEnoent) enoentRuns++;
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log(`git ${execFileSync('git', ['--version'], { encoding: 'utf8' }).trim().replace('git version ', '')}, auto=${auto}: `
  + `${enoentRuns}/${runs} commits hit ENOENT walking .git, ${changedRuns}/${runs} had .git change after git commit returned (window ${windowMs} ms)`);
for (const [k, v] of [...seen].sort()) console.log(`  ${k}: ${v.n} time(s), latest ${v.lastMs.toFixed(1)} ms after return`);
