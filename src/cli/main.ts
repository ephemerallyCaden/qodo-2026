import { lstatSync, realpathSync, renameSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { CommetError, EXIT } from '../core/errors.js';
import { sha256Hex } from '../core/hash.js';
import { formatLayout } from '../core/layout/index.js';
import { formatSummary } from '../core/summary.js';
import { gitRunner, tryGit } from '../scan/git.js';
import { scan, type ScanResult } from '../scan/index.js';
import { QODO_CACHE_FILE } from '../scan/qodo.js';
import { AGENT_USAGE, agentCommand } from './agent.js';
import { BEACON_USAGE, beaconCommand } from './beacon.js';
import { CHART_USAGE, chartCommand } from './chart.js';
import { loadOrCreateKey, runKey } from '../state/key.js';
import { readBackSync, stateDir, writeAtomic } from '../state/io.js';
import { withLock } from '../state/lock.js';
import { HOOK_USAGE, hookCommand } from './hook.js';
import { runOpen } from './open.js';
import { chooseRoots, type Ask, type RootFlags } from './roots.js';
import { runStart } from './start.js';

export interface Io {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  cwd: string;
  env: NodeJS.ProcessEnv;
  /** Asks the user a question (#71): present only at a terminal (terminalAsk), so nothing else is ever asked. */
  ask?: Ask | undefined;
  /** Standard input, read only by `commet hook event` (Claude Code's hook payload). */
  stdin?: NodeJS.ReadableStream | undefined;
}

/** `commet` with no command: the guided start (onboarding O1), which also takes the scan's options. */
export const START_USAGE = 'usage: commet [--yes] [--port <n>] [--no-open] [scan options]   check, scan, ask once, open the map\n';

const USAGE = START_USAGE
  + '       commet scan [--window <months>] [--no-ingest] [--with-qodo] [--out <file>] [--root <dir>]... [--no-root] [--ask]\n'
  + '       commet open [--port <n>] [--no-open (keeps the token out of process lists)]\n'
  + CHART_USAGE
  + BEACON_USAGE
  + HOOK_USAGE
  + AGENT_USAGE
  + '  --with-qodo  opt in to reading this repo\'s Qodo review findings (read-only, over the network via gh and qodo)\n'
  + '  --root <dir> a main folder whose subfolders become planets (repeatable; saved), --no-root: none (saved),\n'
  + '               --ask: ask again (at a terminal; the first scan there asks too); with --out, no roots are saved\n';

export interface ScanArgs { window: number; ingest: boolean; withQodo: boolean; out?: string; roots: RootFlags }

export function parseScanArgs(args: string[]): ScanArgs | string {
  const o: ScanArgs = { window: 24, ingest: true, withQodo: false, roots: { kind: 'default' } };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--no-ingest') o.ingest = false;
    else if (a === '--root' || a === '--no-root' || a === '--ask') {
      const dir = a === '--root' ? args[++i] : '';
      if (dir === undefined) return '--root takes a folder path from the repo root';
      // --root repeats; otherwise one root flag at most.
      if (a === '--root' && o.roots.kind === 'set') o.roots.roots.push(dir);
      else if (o.roots.kind !== 'default') return '--root, --no-root and --ask can\'t be combined';
      else o.roots = a === '--root' ? { kind: 'set', roots: [dir] } : { kind: a === '--ask' ? 'ask' : 'none' };
    } else if (a === '--with-qodo') o.withQodo = true;
    else if (a === '--window') {
      const n = Number(args[++i]);
      if (!Number.isInteger(n) || n < 1 || n > 240) return '--window takes a whole number of months (1–240)';
      o.window = n;
    } else if (a === '--out') {
      const out = args[++i];
      if (!out) return '--out takes a file path';
      o.out = out;
    } else return `unknown option ${JSON.stringify(a)}`;
  }
  return o;
}

/** Saves the counts-only Qodo cache; a failure is reported, not fatal: the snapshot already has the counts. */
export function saveQodoCache(commonDir: string, text: string): boolean {
  try {
    writeAtomic(join(stateDir(commonDir), QODO_CACHE_FILE), text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Writes one scan's layout and snapshot as a pair (Qodo local r1 #2, r3 #1): both are staged next
 * to their targets first, under names only this process uses (PR51 8e924d0b), so a failed write (a
 * full disk) or another scan changes nothing. If a target then can't be replaced, the targets
 * already replaced get their last contents back (or go, if they were new), so the last pair stays
 * published together. One that existed but couldn't be read is left as it is (PR51 d0357f0b). A
 * killed or overlapping scan can still leave a mixed pair: the layout's `source.head` and
 * `source.repoId` name its snapshot, and readScanPair (src/state/chart.ts), the one reader of both,
 * refuses a pair they don't match (#64), so fog and chart writes wait for the next scan.
 */
function writePair(files: [file: string, text: string][]): void {
  const staged = (file: string) => `${file}.next-${process.pid}`;
  // null: absent; undefined: there, but not read to put back (unreadable, a link, a FIFO, oversized: #91).
  const last = files.map(([file]) => readBackSync(file));
  let replaced = 0;
  try {
    for (const [file, text] of files) writeAtomic(staged(file), text);
    for (const [file] of files) {
      renameSync(staged(file), file);
      replaced++;
    }
  } catch (e) {
    for (let i = 0; i < replaced; i++) {
      const [file] = files[i]!;
      const was = last[i];
      try {
        if (was === null) rmSync(file, { force: true });
        else if (was !== undefined) writeAtomic(file, was);
      } catch {
        // Keep the first error; readScanPair refuses a pair this leaves mixed (#64).
      }
    }
    for (const [file] of files) rmSync(staged(file), { force: true });
    throw e;
  }
}

/** Runs the CLI and returns the exit code (design §8; see EXIT). */
export async function main(argv: string[], io: Io): Promise<number> {
  const [cmd, ...rest] = argv;
  if (cmd === '--help' || cmd === '-h' || cmd === 'help') {
    io.stdout(USAGE);
    return 0;
  }
  // No command, or only options: the guided start (onboarding O1).
  if (cmd === undefined || cmd.startsWith('-')) return runStart(argv, io);
  if (cmd === 'open') return runOpen(rest, io);
  if (cmd === 'chart') return chartCommand(rest, io);
  if (cmd === 'beacon') return beaconCommand(rest, io);
  if (cmd === 'agent') return agentCommand(rest, io);
  if (cmd === 'hook') return hookCommand(rest, io, (quiet) => runScan([], quiet));
  if (cmd !== 'scan') {
    io.stderr(`commet: unknown command ${JSON.stringify(cmd)}\n${USAGE}`);
    return EXIT.usage;
  }
  return runScan(rest, io);
}

/** A published scan: what it found, and where its snapshot and layout went (null: the state dir). */
export interface Published extends ScanResult { out: string | null; layoutOut: string | null }

/**
 * Scans the repo at `io.cwd` and publishes its snapshot and layout as a pair, choosing the content
 * roots on the way (the one thing it prints, through `io.stdout`; `io.ask` answers the question).
 * Failures throw: a CommetError for the user, anything else is internal.
 */
export async function publishScan(args: ScanArgs, io: Io): Promise<Published> {
  const claudeDir = io.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude');
  // A --out scan is an experiment that writes nothing under .git/commet (#154): it reads the state dir in
  // place, never making it, with the saved key or one for this run only, and publishes without its lock.
  const experiment = args.out !== undefined;
  const state = (commonDir: string) => (experiment ? join(commonDir, 'commet') : stateDir(commonDir));
  const out = args.out ? resolve(io.cwd, args.out) : null;
  // Refused before the scan (Rule 14). Outside a repo git names no dirs, and the scan says what's wrong (exit 4).
  const owned = out ? await gitDirs(io.cwd) : null;
  if (out && owned) refuseOut(out, owned);
  const result = await scan({
    repoDir: io.cwd, windowMonths: args.window, ingest: args.ingest,
    claudeProjectsDir: join(claudeDir, 'projects'), keyFor: (dir) => (experiment ? runKey(state(dir)) : loadOrCreateKey(stateDir(dir))),
    qodo: { fetch: args.withQodo, stateDir: state },
    // A --out scan is an experiment: its roots are for that run only, never saved to config.json (#115).
    roots: (head) => chooseRoots(args.roots, head, io.stdout, io.ask, { save: !args.out }),
  });
  const { json, layoutJson, commonDir } = result;
  // A repo the scan read but git named no dirs for: never an unchecked --out (Rule 8).
  if (out && !owned) throw new Error("git didn't name the repository's git dirs");
  // Again right before the write (Rule 10): a folder on the way swapped for a link into .git during the scan.
  if (out && owned) refuseOut(out, owned);
  // With --out, the layout goes beside the snapshot (x.json → x.layout.json), so the state dir keeps one scan's pair.
  const layoutOut = out && out.replace(/(\.json)?$/, '.layout.json');
  // One scan publishes at a time (a git hook's refresh can run beside one typed by hand, or in
  // another worktree), so the pair on disk always comes from a single scan.
  const publish = () => writePair([[layoutOut || join(stateDir(commonDir), 'layout.json'), layoutJson], [out || join(stateDir(commonDir), 'snapshot.json'), json]]);
  const published = out && layoutOut ? { value: publish() } : await withLock(join(stateDir(commonDir), 'publish.lock'), publish);
  if (!published) throw new CommetError('state error: another scan has been writing its results for 5 s; nothing was written, scan again', EXIT.state);
  return { ...result, out, layoutOut };
}

/** The common dir and this worktree's own git dir (a linked one's is `<common>/worktrees/<id>`), or null outside a repo. */
async function gitDirs(cwd: string): Promise<{ commonDir: string; gitDir: string } | null> {
  const named = await tryGit(gitRunner(cwd), ['rev-parse', '--path-format=absolute', '--git-common-dir', '--git-dir']);
  const [commonDir, gitDir] = (named ?? '').split('\n');
  return commonDir && gitDir ? { commonDir, gitDir } : null;
}

/**
 * Throws (exit 2) for an --out that would replace Commet's state or git's own files. Nothing in the state dir
 * is an output: the Qodo cache, chart, key or locks would be overwritten (#318). Nor is anything of git's:
 * the common or this worktree's git dir (`--out .git/config` or `.git/HEAD`), or any path with a `.git`
 * component, compared in any case (APFS folds it): another worktree's or a submodule's `.git` file, or a
 * folder in another repo's git dir. Both the path as named and its real path are checked.
 */
function refuseOut(out: string, { commonDir, gitDir }: { commonDir: string; gitDir: string }): void {
  if (inside(out, join(realpathSync.native(commonDir), 'commet'))) {
    throw new CommetError("--out can't be in .git/commet, where Commet keeps its own state (the snapshot, chart, key and Qodo cache); pick a file outside it", EXIT.usage);
  }
  const dotGit = (path: string) => path.split(sep).some((c) => c.toLowerCase() === '.git');
  if (dotGit(out) || dotGit(realTarget(out)) || inside(out, commonDir) || inside(out, gitDir)) {
    throw new CommetError("--out can't be in a git dir or at a .git file, where git keeps the repository itself (its config, HEAD, refs and objects); pick a file outside it", EXIT.usage);
  }
}

/**
 * The real path `file` would be written at: its own when it is there and not a link (so `.GIT` on a
 * case-folding disk is `.git`); else the nearest folder on the way that exists, by real path, then the rest
 * as named, as a write replaces a link itself, not what it points at (Qodo 04e61ff5: a folder not made yet
 * under .git/commet is still in it); `file` as named when no folder on the way exists.
 */
function realTarget(file: string): string {
  if (lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink() === false) {
    try {
      return realpathSync.native(file);
    } catch {
      // Gone since: from the nearest folder that is there.
    }
  }
  for (let at = dirname(file), rest = basename(file); ; rest = join(basename(at), rest), at = dirname(at)) {
    try {
      return join(realpathSync.native(at), rest);
    } catch {
      if (dirname(at) === at) return file;
    }
  }
}

/**
 * Whether `file` would be written at `dir` or in it: both are compared by real path, so a linked folder
 * on the way counts (Rule 10).
 */
function inside(file: string, dir: string): boolean {
  const target = realTarget(file);
  let real = dir;
  try {
    real = realpathSync.native(dir);
  } catch {
    // Not there (an --out scan never makes it): compared as named.
  }
  const rel = relative(real, target);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

/** A CLI failure on stderr: a CommetError's own message, anything else only with COMMET_DEBUG. Returns its exit code. */
export function failure(e: unknown, io: Io): number {
  if (e instanceof CommetError) {
    io.stderr(`commet: ${e.message}\n`);
    return e.exitCode;
  }
  // Error text can carry absolute paths (git stderr, fs errors), so it's shown only on request.
  io.stderr(`commet: internal error${io.env['COMMET_DEBUG'] ? `\n${(e as Error).stack}` : ' (set COMMET_DEBUG=1 for details)'}\n`);
  return EXIT.internal;
}

/** `commet scan` (also what `commet hook refresh` runs, quietly). */
async function runScan(rest: string[], io: Io): Promise<number> {
  const args = parseScanArgs(rest);
  if (typeof args === 'string') {
    io.stderr(`commet: ${args}\n${USAGE}`);
    return EXIT.usage;
  }
  try {
    const { snapshot, json, layout, layoutJson, layoutNotes, commonDir, logs, qodoCache, out, layoutOut } = await publishScan(args, io);
    io.stdout(formatSummary(snapshot, logs, !args.withQodo) + formatLayout(layout, layoutNotes));
    if (qodoCache !== null && out) io.stdout('qodo findings cache not written: an --out scan writes nothing to .git/commet\n');
    else if (qodoCache !== null && !saveQodoCache(commonDir, qodoCache)) {
      io.stdout('qodo findings cache could not be written; a scan without --with-qodo will not see these counts\n');
    }
    const written = (what: string, where: string, text: string) =>
      io.stdout(`${what} written to ${where} (${Buffer.byteLength(text)} bytes, sha256 ${sha256Hex(text).slice(0, 16)})\n`);
    written('snapshot', out ? 'the --out file' : '<git-common-dir>/commet/snapshot.json', json);
    written('layout', layoutOut ? `${basename(layoutOut)} beside it` : '<git-common-dir>/commet/layout.json', layoutJson);
    return 0;
  } catch (e) {
    return failure(e, io);
  }
}
