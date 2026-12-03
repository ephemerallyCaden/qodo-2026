// visual-proof: the two builds and the one data clone. A commit is exported with `git archive` (no
// worktree, nothing written to the shared .git); the working tree is copied file by file (tracked and
// untracked, not ignored). Each tree gets this checkout's node_modules (same lockfile only) and its own
// `npm run build`. The data is one clone at a pinned commit, scanned once with --no-ingest and an empty
// CLAUDE_CONFIG_DIR (R12): never this repo's own .git/commet.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, writeFileSync, type Stats } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { deniedReads, type Denied } from '../../../../factory/sandbox.js';
import { tokenRuns } from './privacy.js';
import { ended, LIMITS, readRegular, Stop, type Bundle, type StopCode } from './rules.js';
import type { FixtureCommit } from './scene.js';

const byCodepoint = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 });
}

/**
 * Every git call the run makes in a scratch repo (the data clone, a scene's own repo) turns these off, so no
 * command named in that repo's config or hooks dir runs: core.fsmonitor and core.hooksPath (#447). The calls
 * that read the repo after the revision's code ran in it also run under the sandbox (readDataRepo).
 */
export const SCRATCH_GIT = ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null'] as const;

/**
 * Runs `f` with SCRATCH_GIT in the environment too (GIT_CONFIG_COUNT/KEY/VALUE, as `-c` for every git it starts),
 * for a scene's own repo builder, whose git calls aren't the run's (debris, crew's buildCrewRepo).
 */
export async function withScratchGit<T>(f: () => Promise<T>): Promise<T> {
  const keys = ['GIT_CONFIG_COUNT', ...Array.from({ length: 64 }, (_, i) => [`GIT_CONFIG_KEY_${i}`, `GIT_CONFIG_VALUE_${i}`]).flat()];
  const was = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  const n = Number(process.env['GIT_CONFIG_COUNT'] ?? 0) || 0;
  const pairs: [string, string][] = [['core.fsmonitor', 'false'], ['core.hooksPath', '/dev/null']];
  pairs.forEach(([k, v], i) => { process.env[`GIT_CONFIG_KEY_${n + i}`] = k; process.env[`GIT_CONFIG_VALUE_${n + i}`] = v; });
  process.env['GIT_CONFIG_COUNT'] = String(n + pairs.length);
  try {
    return await f();
  } finally {
    for (const k of keys) { if (was[k] === undefined) delete process.env[k]; else process.env[k] = was[k]; }
  }
}

/** git in a scratch repo the run makes, before any revision code runs in it: SCRATCH_GIT first. */
export function scratchGit(cwd: string, ...args: string[]): string {
  return git(cwd, ...SCRATCH_GIT, ...args);
}

/** A side of the comparison: a commit, or the working tree on top of HEAD. */
export interface Rev { sha: string; short: string; subject: string; worktree: boolean; diffHash?: string }

export function resolveRev(cwd: string, ref: string): Rev {
  let sha: string;
  try {
    sha = git(cwd, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`).trim();
  } catch {
    throw new Stop('bad-input', `${ref} is not a commit here`);
  }
  return { sha, short: sha.slice(0, 7), subject: git(cwd, 'log', '-1', '--format=%s', sha).trim(), worktree: false };
}

/** The working tree as the head: HEAD plus its uncommitted changes, named by a hash of them. */
export function worktreeRev(cwd: string): Rev {
  const head = resolveRev(cwd, 'HEAD');
  const status = git(cwd, 'status', '--porcelain=v1', '-z', '--untracked-files=all');
  if (!status) throw new Stop('bad-input', 'the working tree has no uncommitted changes: name a head commit instead');
  const diff = git(cwd, 'diff', '--binary', 'HEAD');
  const untracked = git(cwd, 'ls-files', '-z', '-o', '--exclude-standard').split('\0').filter(Boolean).sort(byCodepoint);
  const h = createHash('sha256').update(diff);
  // A nested repo is listed as `dir/`, and a symlink may dangle: hash what each entry is, never read through it (PR #199 aaa13fc5)
  for (const f of untracked) {
    h.update(`\0${f}\0`);
    const st = lstatSync(join(cwd, f), { throwIfNoEntry: false });
    if (!st) h.update('missing');
    else if (st.isSymbolicLink()) h.update(`symlink\0${readlinkSync(join(cwd, f))}`);
    else if (st.isFile()) h.update(readFileSync(join(cwd, f)));
    else h.update(st.isDirectory() ? 'dir' : 'other');
  }
  const diffHash = h.digest('hex');
  const n = status.split('\0').filter(Boolean).length;
  return { sha: head.sha, short: `wt${diffHash.slice(0, 5)}`, subject: `uncommitted changes on ${head.short} (${n} file${n === 1 ? '' : 's'})`, worktree: true, diffHash };
}

/** Repo paths that differ between `base` and the head (`-z`: any byte but NUL can be in a path). */
export function changedFiles(cwd: string, base: Rev, head: Rev): string[] {
  const z = (s: string) => s.split('\0').filter(Boolean);
  if (!head.worktree) return z(git(cwd, 'diff', '--name-only', '-z', base.sha, head.sha));
  return [...new Set([...z(git(cwd, 'diff', '--name-only', '-z', base.sha)), ...z(git(cwd, 'ls-files', '-z', '-o', '--exclude-standard'))])].sort(byCodepoint);
}

/** Writes the tree of `rev` into `dest` (empty or missing). Returns the commands it ran. */
export function exportTree(cwd: string, rev: Rev, dest: string, tarPath: string): string[] {
  mkdirSync(dest, { recursive: true });
  if (!rev.worktree) {
    git(cwd, 'archive', '--format=tar', '-o', tarPath, rev.sha);
    execFileSync('tar', ['-xf', tarPath, '-C', dest]);
    return [`git archive --format=tar -o ${tarPath} ${rev.sha}`, `tar -xf ${tarPath} -C ${dest}`];
  }
  const files = git(cwd, 'ls-files', '-z', '-c', '-o', '--exclude-standard').split('\0').filter(Boolean);
  let n = 0;
  for (const f of files) {
    const src = join(cwd, f);
    let st;
    try { st = lstatSync(src); } catch { continue; } // tracked but deleted in the working tree: not part of it
    if (st.isDirectory()) continue; // a submodule or nested checkout: not this repo's file
    mkdirSync(dirname(join(dest, f)), { recursive: true });
    cpSync(src, join(dest, f), { verbatimSymlinks: true });
    n++;
  }
  return [`git ls-files -z -c -o --exclude-standard (${files.length} paths), ${n} files copied into ${dest}`];
}

const kindOf = (st: Stats) => (st.isSymbolicLink() ? 'a symlink' : st.isDirectory() ? 'a directory' : st.isFile() ? 'a file' : 'a special file');

/**
 * This checkout's node_modules into `dest`, which must have the same lockfile (else the build could differ)
 * and no node_modules of its own: the copy runs outside the sandbox, so it never goes over one, or
 * through a link wherever that points (Qodo d8fc556d).
 */
export function addNodeModules(top: string, dest: string): string[] {
  const side = relative(dirname(dest), dest);
  const mine = readFileSync(join(top, 'package-lock.json')), theirs = readFileSync(join(dest, 'package-lock.json'));
  if (!mine.equals(theirs)) {
    throw new Stop('build-failed', `the ${side} tree's package-lock.json differs from this checkout's, so this checkout's node_modules isn't its dependencies; it would need its own npm ci, which needs the network`);
  }
  const own = lstatSync(join(dest, 'node_modules'), { throwIfNoEntry: false });
  if (own) {
    throw new Stop('build-failed', `the ${side} tree has its own node_modules (${kindOf(own)}), tracked or in the working tree; the run copies this checkout's node_modules in outside the sandbox, and never over or through one`);
  }
  // APFS clones the tree in seconds (CLAUDE.md); elsewhere a plain copy
  const args = process.platform === 'darwin' ? ['-cR'] : ['-R'];
  execFileSync('cp', [...args, join(top, 'node_modules'), join(dest, 'node_modules')]);
  return [`cp ${args.join(' ')} <this checkout>/node_modules ${dest}/node_modules`];
}

/** `npm run build` in `dest`, its output in `log`. Throws a build-failed Stop with the output's tail. */
export function buildTree(dest: string, log: string, side: string, profile: string): { ms: number } {
  const t0 = Date.now();
  const c = contained('npm', ['run', 'build'], profile);
  const r = spawnSync(c.cmd, c.args, { cwd: dest, encoding: 'utf8', maxBuffer: 1 << 26, timeout: LIMITS.build, env: revisionEnv(process.env, { NO_COLOR: '1' }) });
  writeFileSync(log, `${r.stdout ?? ''}${r.stderr ?? ''}`);
  if (r.status !== 0) {
    const tail = `${r.stdout ?? ''}${r.stderr ?? ''}`.trimEnd().split('\n').slice(-15);
    throw new Stop('build-failed', `the ${side} build failed (npm run build, ${ended(r, LIMITS.build)})`, tail);
  }
  return { ms: Date.now() - t0 };
}

/**
 * What one build wrote into dist/web: the digest and file list, and each file's sha256 (the served-bytes check) and
 * its bytes in base64, which the privacy scan decodes and hashes itself (a pinned binary, readable-fonts R8).
 */
export interface BuiltBundle extends Bundle { contents: { path: string; sha256: string; base64: string }[] }

/**
 * dist/web, every file's path and bytes digested in codepoint order of path, each file read once. Files
 * and folders only, under a dist and a dist/web that are folders themselves (Qodo 70a17b28), so nothing
 * outside the tree is read. The run calls it under the sandbox (sandboxedBundle), never in its own process.
 */
export function bundleOf(dest: string): BuiltBundle {
  const root = join(dest, 'dist', 'web');
  for (const [dir, what] of [[join(dest, 'dist'), 'dist'], [root, 'dist/web']] as const) {
    const st = lstatSync(dir, { throwIfNoEntry: false });
    if (!st) throw new Stop('build-failed', `the build wrote no ${what}`);
    if (!st.isDirectory()) throw new Stop('build-failed', `the build's ${what} is ${kindOf(st)}, not a folder`);
  }
  const files: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) files.push(relative(root, p).split('\\').join('/'));
      else throw new Stop('build-failed', `the build wrote ${e.isSymbolicLink() ? 'a symlink' : 'a special file'} into dist/web; it may hold files and folders only`);
    }
  };
  walk(root);
  files.sort(byCodepoint);
  const h = createHash('sha256');
  const contents = files.map((path) => {
    const bytes = readFileSync(join(root, path));
    h.update(`${path}\0`).update(bytes).update('\0');
    return { path, sha256: createHash('sha256').update(bytes).digest('hex'), base64: bytes.toString('base64') };
  });
  return { digest: h.digest('hex'), files, contents };
}

/**
 * bundleOf, run as `main.js bundle <dest>` under `profile` (Qodo af83b6b5): a process the build left
 * behind can still change dist/web, so it is read where the build ran, under the same denies. A link
 * swapped in mid-read reaches only what the build itself could read, and a credential store fails the
 * read. Its stop comes through as it is; any other failure is a build-failed stop that names no path.
 */
export function sandboxedBundle(self: string, dest: string, side: string, profile: string): BuiltBundle {
  const c = contained(process.execPath, [self, 'bundle', dest], profile);
  const r = spawnSync(c.cmd, c.args, { encoding: 'utf8', maxBuffer: 1 << 30, timeout: LIMITS.step, env: revisionEnv(process.env, { NO_COLOR: '1' }) });
  if (r.status === 0) return JSON.parse(r.stdout) as BuiltBundle;
  const stop = /^STOP ([a-z-]+): (.*)$/m.exec(r.stdout ?? '');
  if (stop) throw new Stop(stop[1] as StopCode, stop[2]!);
  throw new Stop('build-failed', `the ${side} build's dist/web couldn't be read under the sandbox (${ended(r, LIMITS.step)}): a file in it is one the sandbox denies, or it changed while it was read`);
}

/**
 * The token-like runs in this checkout's own three.js build: library text, not secrets. The view bundles
 * three, whose WebGL names (`COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR`) have a token's shape, and both sides
 * build from this checkout's node_modules (the same lockfile), which no revision can write. The bundle
 * scan skips these runs, and nothing else (Qodo 648df95e).
 */
export function libraryRuns(top: string): Set<string> {
  const dir = join(top, 'node_modules', 'three', 'build');
  const out = new Set<string>();
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js')).sort(byCodepoint)) for (const r of tokenRuns(readFileSync(join(dir, f), 'utf8'))) out.add(r);
  return out;
}

/** One clone of the main checkout at `sha` (objects shared read-only, so it takes a second). Its git dir is its own. */
export function makeClone(main: string, sha: string, dest: string): string[] {
  execFileSync('git', [...SCRATCH_GIT, 'clone', '--quiet', '--shared', '--no-checkout', main, dest]);
  scratchGit(dest, 'checkout', '--quiet', '--detach', sha);
  const common = realpathSync(join(dest, scratchGit(dest, 'rev-parse', '--git-common-dir').trim()));
  if (common !== realpathSync(join(dest, '.git'))) throw new Error(`the clone's git dir is ${common}, not its own .git`);
  return [`git clone --quiet --shared --no-checkout <main checkout> ${dest}`, `git -C ${dest} checkout --quiet --detach ${sha}`];
}

/**
 * Code points HFS+ leaves out when it compares names (git's own is_hfs_dotgit list): `.g\u200cit` is `.git` there.
 */
const HFS_IGNORED = /[\u200c-\u200f\u202a-\u202e\u206a-\u206f\ufeff]/gu;

/**
 * Whether a path part names the repo's git dir on some file system: `.git` in any case (APFS and HFS+ are
 * case-insensitive by default, so `.GIT/config` is `.git/config`: Qodo 47404715), with the marks HFS+ ignores
 * left out, in either Unicode form, and NTFS's short name `git~1`. `.gitignore` and `.github` are files like any other.
 */
function isDotGit(part: string): boolean {
  const name = part.normalize('NFC').replace(HFS_IGNORED, '').toLowerCase();
  return name === '.git' || name === 'git~1';
}

/**
 * A fixture file's key as a path inside its repo: plain relative parts only. A `..`, `.`, empty or `.git` part,
 * a leading `/` or a backslash is refused (bad-input): joined to the repo it could write outside it, or into
 * its git dir, where a hook would run at the commit (Qodo ae6469e5, #336).
 */
function fixturePath(key: string): string {
  const parts = key.split('/');
  if (!key || key.includes('\\') || parts.some((p) => p === '' || p === '.' || p === '..' || isDotGit(p))) {
    throw new Stop('bad-input', `a scene fixture's file ${JSON.stringify(key)} isn't a plain relative path inside its repo: no "..", ".", empty or ".git" part (in any case), no leading "/" or backslash`);
  }
  return key;
}

/**
 * A scene's own repo: the `earlier` commits, oldest first, then these files in one commit at `at`, each
 * commit by a fixed author at its own date, so the same files always give the same SHA. Its git dir is
 * its own, like the clone's.
 */
export function makeFixtureRepo(files: Readonly<Record<string, string>>, at: string, dest: string, earlier: readonly FixtureCommit[] = []): string[] {
  // Every key, of every commit, before anything is written: this runs in the run's own process, unsandboxed (Qodo ae6469e5, #336)
  for (const c of [...earlier, { files }]) for (const path of Object.keys(c.files)) fixturePath(path);
  mkdirSync(dest, { recursive: true });
  scratchGit(dest, 'init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Mate'], ['user.email', 'mate@example.com'], ['commit.gpgsign', 'false']] as const) scratchGit(dest, 'config', k, v);
  const commits = [...earlier, { files, at }];
  for (const c of commits) {
    for (const path of Object.keys(c.files).sort(byCodepoint)) {
      mkdirSync(dirname(join(dest, path)), { recursive: true });
      writeFileSync(join(dest, path), c.files[path]!);
    }
    scratchGit(dest, 'add', '-A');
    execFileSync('git', [...SCRATCH_GIT, 'commit', '-q', '-m', c.at], { cwd: dest, env: { ...process.env, GIT_AUTHOR_DATE: c.at, GIT_COMMITTER_DATE: c.at } });
  }
  const each = commits.map((c) => `${Object.keys(c.files).length} files at ${c.at} (${Object.keys(c.files).sort(byCodepoint).join(', ')})`);
  return [`git init in ${dest}; ${commits.length === 1 ? `one commit: ${each[0]}` : `${commits.length} commits, oldest first: ${each.join('; ')}`}; by Mate <mate@example.com>`];
}

/** `commet scan --no-ingest` in the clone with the base build's CLI and an empty CLAUDE_CONFIG_DIR. */
export function scanClone(cli: string, clone: string, roots: readonly string[], claudeDir: string, profile: string): string[] {
  const args = [cli, 'scan', '--no-ingest', ...(roots.length ? roots.flatMap((r) => ['--root', r]) : ['--no-root'])];
  const c = contained(process.execPath, args, profile);
  const r = spawnSync(c.cmd, c.args, { cwd: clone, encoding: 'utf8', timeout: LIMITS.scan, env: revisionEnv(process.env, { CLAUDE_CONFIG_DIR: claudeDir }) });
  if (r.status !== 0) throw new Stop('build-failed', `commet scan in the data clone failed (${ended(r, LIMITS.scan)})`, `${r.stdout}${r.stderr}`.trimEnd().split('\n').slice(-10));
  return [`CLAUDE_CONFIG_DIR=${claudeDir} sandbox-exec node ${args.join(' ')}`, ...`${r.stdout}`.trimEnd().split('\n').map((l) => `  ${l}`)];
}

/**
 * The state folder every take starts from: a copy of `state`, which the revision's scan and CLI steps wrote.
 * Folders are made again and each file is read as readRegular reads it under `root` (the scratch dir), so a
 * link or other special file there stops the run before anything is read through it (#241's sibling).
 */
export function copyState(state: string, dest: string, root: string): void {
  mkdirSync(dest, { mode: 0o700 });
  for (const e of readdirSync(state).sort(byCodepoint)) {
    const from = join(state, e), to = join(dest, e);
    if (lstatSync(from).isDirectory()) copyState(from, to, root);
    else writeFileSync(to, readRegular(root, from, 'the state file'), { mode: 0o600 });
  }
}

/** sha256 of a scratch repo's .git/config, read as readRegular reads it under `root`. */
export function configDigest(repo: string, root: string): string {
  return createHash('sha256').update(readRegular(root, join(repo, '.git', 'config'), "the data clone's git config")).digest('hex');
}

/**
 * The data repo's HEAD and its files (#447). The revision's scan and a scene's CLI steps run in it under the
 * sandbox, which lets them write anywhere in scratch, so its .git/config could name a command (core.fsmonitor,
 * a hook) that the run's own git would then run with the user's full rights. So the repo is refused when its
 * config isn't the one the run recorded when it made the repo (`config`, configDigest), and its git runs under
 * the sandbox with core.fsmonitor and hooks off, so a planted command never runs at all.
 */
export function readDataRepo(clone: string, profile: string, config: string, root: string): { repoAt: Rev; files: string[] } {
  if (configDigest(clone, root) !== config) {
    throw new Stop('privacy', "the data clone's git config changed after the run made it (the revision's scan or a scene's CLI step could have written it), so no git command runs in it; nothing was composed or kept from this run");
  }
  const g = (...args: string[]) => {
    const c = contained('git', [...SCRATCH_GIT, ...args], profile);
    const r = spawnSync(c.cmd, c.args, { cwd: clone, encoding: 'utf8', maxBuffer: 1 << 28, timeout: LIMITS.step, env: revisionEnv(process.env) });
    if (r.status !== 0) throw new Stop('build-failed', `git ${args[0]} in the data clone failed under the sandbox (${ended(r, LIMITS.step)})`, `${r.stderr ?? ''}`.trimEnd().split('\n').slice(-5));
    return r.stdout;
  };
  const sha = g('rev-parse', '--verify', '--quiet', 'HEAD^{commit}').trim();
  return { repoAt: { sha, short: sha.slice(0, 7), subject: g('log', '-1', '--format=%s', sha).trim(), worktree: false }, files: g('ls-files', '-z').split('\0').filter(Boolean) };
}

/** The snapshot's session count: 0 after --no-ingest, else agent logs were read (R12). Read as readRegular reads it, under `root` (#241). */
export function snapshotSessions(state: string, root = state): number {
  const s = JSON.parse(readRegular(root, join(state, 'snapshot.json'), "the data clone's snapshot").toString('utf8')) as { sessions?: unknown[] };
  return s.sessions?.length ?? 0;
}

/**
 * sha256 of each file in a state dir, for the record (which state every take started from). Folders are left
 * out; anything else that isn't a regular file (a link the revision's scan or CLI left) stops the run (#241).
 */
export function stateDigest(state: string): string[] {
  return readdirSync(state).filter((f) => !lstatSync(join(state, f)).isDirectory()).sort(byCodepoint)
    .map((f) => `${createHash('sha256').update(readRegular(state, join(state, f), 'the state file')).digest('hex').slice(0, 16)}  ${f}`);
}

/** The run's scratch dir, readable by this user only (0700): its raw takes hold page text and API bodies (PR #199 868113ad). */
export function makeScratch(dir: string): void {
  // Not recursive: a dir already there is never this run's, so it throws (EEXIST) and is left as it was;
  // and the one it made goes again when its mode can't be set (Qodo aa13036f, PR #423)
  mkdirSync(dir, { mode: 0o700 });
  try {
    chmodSync(dir, 0o700);
  } catch (e) {
    rmSync(dir, { recursive: true, force: true });
    throw e;
  }
}

/** The environment a revision's code gets: these names only, so no token or key reaches a build, a scan or a take (PR #199 6683b8a2). */
const ENV_ALLOW = ['PATH', 'HOME', 'TMPDIR', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TZ', 'USER', 'LOGNAME', 'SHELL', 'TERM', 'NO_COLOR', 'PLAYWRIGHT_BROWSERS_PATH'];

export function revisionEnv(env: NodeJS.ProcessEnv, extra: Readonly<Record<string, string>> = {}): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = {};
  for (const k of ENV_ALLOW) if (env[k] !== undefined) out[k] = env[k];
  return { ...out, ...extra };
}

/** sandbox-exec, which contains every process that runs a revision's code (macOS; elsewhere the run stops: tool-missing). */
export const SANDBOX_EXEC = '/usr/bin/sandbox-exec';

const real = (p: string) => { try { return realpathSync(p); } catch { return p; } };
const sbString = (s: string) => `"${s.replace(/[\\"]/g, '\\$&')}"`;
const sbFilter = (d: Denied) => (d.kind === 'dir' ? `(subpath ${sbString(real(d.path))})` : d.kind === 'file' ? `(literal ${sbString(real(d.path))})`
  : `(regex #"^${(real(dirname(d.path)) + d.path.slice(dirname(d.path).length)).replace(/[.*+?^${}()|[\]\\"]/g, '\\$&')}")`);

/**
 * The Seatbelt profile for a revision's code (PR #199 6683b8a2): the credential stores the factory's runner
 * denies (factory/sandbox.ts deniedReads) can't be read, nothing outside `writable` (and /dev) written,
 * and nothing reached but localhost. A build, the data scan, the scene's CLI steps and each take run under it.
 */
export function sandboxProfile(o: { home: string; env: NodeJS.ProcessEnv; writable: readonly string[] }): string {
  const writable = [...o.writable, '/dev'].map((w) => `(subpath ${sbString(real(w))})`).join(' ');
  return [
    '(version 1)',
    '(allow default)',
    `(deny file-read* ${deniedReads({ home: o.home, env: o.env, stateDir: join(o.home, '.visual-proof-none') }).map(sbFilter).join(' ')})`,
    `(deny file-write* (require-not (require-any ${writable})))`,
    '(deny network-outbound (require-not (remote ip "localhost:*")))',
    '',
  ].join('\n');
}

/** `cmd args`, run under `profile`. */
export const contained = (cmd: string, args: readonly string[], profile: string): { cmd: string; args: string[] } => ({ cmd: SANDBOX_EXEC, args: ['-p', profile, cmd, ...args] });

/** Seatbelt can't nest: inside another sandbox (the agent runner's checks, Claude Code's sandboxed Bash) sandbox_apply is refused and nothing runs. */
export const NESTED_SANDBOX = "sandbox-exec can't nest: already sandboxed";

/** Whether a sandbox can start here: `nested` only on the refusal a sandboxed process gets, anything else that fails is `unavailable`. */
export function sandboxState(r: { status: number | null; stderr?: string | null }): 'ok' | 'nested' | 'unavailable' {
  if (r.status === 0) return 'ok';
  return /sandbox_apply: Operation not permitted/.test(r.stderr ?? '') ? 'nested' : 'unavailable';
}

/** Starts the smallest sandbox (it allows everything) and says whether it could. */
export function probeSandbox(): 'ok' | 'nested' | 'unavailable' {
  return sandboxState(spawnSync(SANDBOX_EXEC, ['-p', '(version 1)(allow default)', '/usr/bin/true'], { encoding: 'utf8' }));
}
