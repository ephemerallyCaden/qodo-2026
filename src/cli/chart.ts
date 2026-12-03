// `commet chart` (#33, R5): fog status, the first-run baseline and charting one file. Charting a
// file here stands in for opening its diff until the view (#30) exists.
import { lstatSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, parse as parsePath, posix, relative, sep } from 'node:path';
import { FORBIDDEN } from '../core/beacon-text.js';
import { beaconTextProblem, cleanBeaconText } from '../core/beacons.js';
import { byCodepoint } from '../core/canonical-json.js';
import type { FogView } from '../core/contract/fog.js';
import { CommetError, EXIT } from '../core/errors.js';
import { chartedFileId, fogFrom } from '../core/fog/index.js';
import { masteryPercent } from '../core/mastery.js';
import type { FileEntry, FileId } from '../core/snapshot/types.js';
import { gitRunner, tryGit } from '../scan/git.js';
import { writeBeacon } from '../state/beacons.js';
import { currentFog, openFogSource, writeChart, type FogSource } from '../state/chart.js';
import type { Io } from './main.js';

export const CHART_USAGE = '       commet chart status | commet chart baseline [--undo] | commet chart [--note <text>] [--] <file>\n';

/** `note`: the captain's log line to leave on the file once it's charted (#79), already checked. */
type Job = { kind: 'status' } | { kind: 'baseline'; undo: boolean } | { kind: 'file'; arg: string; note: string | null };

function parse(args: string[]): Job | string {
  if (args[0] === '--note') {
    if (args.length < 2) return '--note takes the note text (quote it)';
    const note = cleanBeaconText(args[1]!);
    const problem = beaconTextProblem(note);
    if (problem) return problem;
    const job = parse(args.slice(2));
    if (typeof job === 'string') return job;
    return job.kind === 'file' ? { ...job, note } : '--note goes with charting one file';
  }
  const [sub, ...more] = args;
  if (sub === undefined) return 'chart needs `status`, `baseline` or a file';
  if (sub === 'status') return more.length === 0 ? { kind: 'status' } : `unknown option ${JSON.stringify(more[0])}`;
  if (sub === 'baseline') {
    if (more.length === 0) return { kind: 'baseline', undo: false };
    return more.length === 1 && more[0] === '--undo' ? { kind: 'baseline', undo: true } : `unknown option ${JSON.stringify(more.at(-1))}`;
  }
  const files = sub === '--' ? more : args;
  if (sub !== '--' && sub.startsWith('-')) return `unknown option ${JSON.stringify(sub)}`;
  if (files.length !== 1 || files[0] === '') return 'chart one file at a time';
  return { kind: 'file', arg: files[0]!, note: null };
}

export const short = (sha: string) => sha.slice(0, 7);
/** A scan replaced the snapshot with one that doesn't know the head the command read: nothing was written. */
const unknownHead = (head: string) => new CommetError(`the snapshot changed while charting (now at ${short(head)}); nothing was written, run the command again`, EXIT.state);
const SHOWN_ESCAPED = new RegExp(FORBIDDEN.source, 'gu');
/**
 * Paths are shown as git has them. One holding a character a note can't (beacon-text's FORBIDDEN: controls,
 * line separators, bidi controls, lone surrogates) is quoted with each of those escaped, so it can't drive
 * the terminal or read as another path (#351).
 */
export const label = (path: string) => (FORBIDDEN.test(path)
  ? JSON.stringify(path).replace(SHOWN_ESCAPED, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`) : path);

/** A row's files by level, and (#210) their weight and the clear files' weight. */
interface Row { name: string; files: number; fogged: number; haze: number; clear: number; weight: number; clearWeight: number }
const row = (name: string): Row => ({ name, files: 0, fogged: 0, haze: 0, clear: 0, weight: 0, clearWeight: 0 });

/** Per-planet, star and total counts by state and weight, and the row each file is counted in. */
function tally(src: FogSource, fog: FogView) {
  const names = new Map(src.base.snapshot.dirs.map((d) => [d.id, d.path]));
  const planets = new Map(fog.planets.map((p) => [p.dirId, row(label(names.get(p.dirId) ?? p.dirId))]));
  const [star, total] = [row('star'), row('total')];
  const rowOf = new Map<FileId, Row>();
  fog.files.forEach((f, i) => {
    const id = src.base.home.get(f.fileId);
    const r = (id && planets.get(id)) || star;
    const weight = fog.mastery.files[i]!.weight;
    for (const x of [r, total]) {
      x.files++;
      x[f.state]++;
      x.weight += weight;
      if (f.state === 'clear') x.clearWeight += weight;
    }
    rowOf.set(f.fileId, r);
  });
  return { planets: [...planets.values()].sort((a, b) => byCodepoint(a.name, b.name)), star, total, rowOf };
}

// The stored `haze` (read, not yet tested) is said "misted" (#224), as the view says it.
const summary = (r: Row) => `${r.fogged} fogged, ${r.haze} misted, ${r.clear} clear (${r.files} files)`;

async function notes(src: FogSource, cwd: string): Promise<string> {
  let out = '';
  const head = (await tryGit(gitRunner(cwd), ['rev-parse', 'HEAD']))?.trim();
  const snapHead = src.base.snapshot.repo.head;
  if (head && head !== snapHead) out += `note: the snapshot is of ${short(snapHead)} but HEAD is ${short(head)}; run \`commet scan\` to chart newer changes\n`;
  if (src.base.degraded && src.base.snapshot.commits.length > 0) {
    out += 'note: rename history for the snapshot could not be read, so every changed file is fogged (lineage-unknown)\n';
  }
  return out;
}

async function status(src: FogSource, io: Io): Promise<number> {
  const fog = await currentFog(src);
  const { planets, star, total } = tally(src, fog);
  const width = Math.max(6, ...[...planets, star].map((r) => r.name.length));
  const cells = (r: Row) => [r.name, r.files, r.fogged, r.haze, r.clear, `${masteryPercent(r.clearWeight, r.weight)}%`];
  const line = ([name, ...rest]: (string | number)[]) => `${String(name).padEnd(width)}  ${rest.map((v) => String(v).padStart(8)).join('')}\n`;
  const unfogged = planets.filter((p) => p.fogged === 0).length;
  io.stdout(`fog at ${short(fog.head)}, baseline ${fog.baseline ? short(fog.baseline) : 'none'}\n`
    + line(['planet', 'files', 'fogged', 'misted', 'clear', 'mastery'])
    + [...planets, star, total].map((r) => line(cells(r))).join('')
    + `${unfogged} of ${planets.length} planets with nothing fogged. Misted is read, clear is understood (a quiz passed); `
    + 'the star holds root files, unmatched tests and test data\n'
    + 'Mastery is understood by weight: a file weighs more for its size, its changes in the window and the files that change with it; '
    + 'config, lockfiles and generated files weigh least\n');
  return 0;
}

/**
 * A relative file argument as a repo path: `prefix` is the cwd's path from the top (`rev-parse
 * --show-prefix`). Windows separators become `/` only on Windows, since a backslash is an ordinary
 * filename byte elsewhere. Null when it leads outside the repository.
 */
export function relativeRepoPath(prefix: string, arg: string, separator = sep): string | null {
  const path = posix.normalize(prefix + (separator === '\\' ? arg.replaceAll('\\', '/') : arg)).replace(/\/+$/, '');
  return path === '..' || path.startsWith('../') ? null : path;
}

/**
 * The real path of `p`. A path that doesn't exist (a file deleted from the working tree) resolves
 * through its folder; anything else that can't be resolved, such as a dangling symlink, gives null.
 */
function realOrMissing(p: string): string | null {
  try {
    return realpathSync.native(p);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') return null;
  }
  try {
    lstatSync(p);
    return null; // it exists, so it's a link that leads nowhere
  } catch {
    // Absent: resolve its folder instead.
  }
  const parent = dirname(p);
  const up = parent === p ? null : realOrMissing(parent);
  return up === null ? null : join(up, basename(p));
}

/**
 * An absolute argument with each `..` taken as the OS takes it: out of where its folder really is,
 * so a `..` after a link leaves the link's target, not the link (Qodo e26caa90). Every other part
 * stays as written. Null when a `..` follows anything but a folder that exists.
 */
function stepOut(arg: string): string | null {
  const { root } = parsePath(arg);
  let at = root;
  for (const part of arg.slice(root.length).split(sep === '\\' ? /[\\/]/ : '/')) {
    if (part === '' || part === '.') continue;
    if (part !== '..') {
      at = join(at, part);
      continue;
    }
    try {
      const real = realpathSync.native(at);
      if (!statSync(real).isDirectory()) return null;
      at = dirname(real);
    } catch {
      return null;
    }
  }
  return at;
}

/**
 * An absolute path as written below the checkout, or null: the path from `abs`'s outermost ancestor
 * whose real path is `root`, so the checkout may be reached through a link (macOS `/var`), but no
 * link inside it is followed.
 */
function belowCheckout(root: string, abs: string): string | null {
  const ancestors: string[] = [];
  for (let d = dirname(abs); ; d = dirname(d)) {
    ancestors.unshift(d);
    if (dirname(d) === d) break;
  }
  const top = ancestors.find((d) => realOrMissing(d) === root);
  return top === undefined ? null : relative(top, abs);
}

/**
 * The repo-relative path for a file argument, or null when it's outside the repository. An absolute
 * path names the same tracked path as its relative form (#96): its last part is never followed, so a
 * tracked symlink is itself, never its target, and a path through a link to a folder (a tracked one,
 * or one leading nowhere) is no tracked path, as git never tracks a path beyond a link. Its `..`
 * parts are the OS's (stepOut), so it never reads as a tracked path while naming another file.
 */
async function repoPath(cwd: string, arg: string): Promise<string | null> {
  const git = gitRunner(cwd);
  if (isAbsolute(arg)) {
    const top = await tryGit(git, ['rev-parse', '--show-toplevel']);
    const [root, abs] = [top === null ? null : realOrMissing(top.replace(/\n$/, '')), stepOut(arg)];
    if (root === null || abs === null) return null;
    const rel = belowCheckout(root, abs);
    // Its folder, real, must be where the written path puts it: no folder on the way is a link.
    const folder = realOrMissing(dirname(abs));
    if (!rel || folder === null || join(folder, basename(abs)) !== join(root, rel)) return null;
    return rel.split(sep).join('/');
  }
  const prefix = await tryGit(git, ['rev-parse', '--show-prefix']);
  return prefix === null ? null : relativeRepoPath(prefix.replace(/\n$/, ''), arg);
}

/**
 * The snapshot's file for a file argument (`commet chart`, `commet beacon`), or null once the reason
 * is said on stderr: outside the repository, a folder, or not in the latest snapshot.
 */
export async function snapshotFile(src: FogSource, io: Io, arg: string, folderHint: string): Promise<FileEntry | null> {
  const path = await repoPath(io.cwd, arg);
  if (path === null) {
    io.stderr(`commet: ${isAbsolute(arg) ? 'that path' : label(arg)} is not a file in this repository\n`);
    return null;
  }
  const files = src.base.snapshot.files;
  const file = files.find((f) => f.path === path);
  if (!file) {
    const folder = path === '.' || files.some((f) => f.path.startsWith(`${path}/`));
    io.stderr(folder ? `commet: ${label(path)} is a folder: ${folderHint}\n`
      : `commet: ${label(path)} isn't in the latest snapshot (excluded, uncommitted or newer than the scan: run \`commet scan\`)\n`);
    return null;
  }
  return file;
}

async function chartFile(src: FogSource, io: Io, arg: string, note: string | null): Promise<number> {
  const file = await snapshotFile(src, io, arg, 'chart its files one at a time, or set a baseline');
  if (!file) return EXIT.usage;
  const path = file.path;
  const at = src.base.snapshot.repo.head;
  const r = await writeChart(src, { kind: 'chart', fileId: file.id, at });
  if (!r.ok && r.head !== undefined) throw unknownHead(r.head);
  if (!r.ok) throw new CommetError(r.error, EXIT.internal);
  // A scan may have landed (and renamed the file) before the write: report the file by its id in the
  // base the write was applied on, and the chart at the head it was recorded at.
  const id = chartedFileId(r.base, { fileId: file.id, at }) ?? file.id;
  const after = fogFrom(r.base, r.chart);
  const was = fogFrom(r.base, r.prev).files.find((f) => f.fileId === id);
  const now = after.files.find((f) => f.fileId === id);
  if (!was || !now) throw new CommetError('charted file is missing from the fog view', EXIT.internal);
  const before = was.state === 'fogged' ? `It was fogged (${was.reasons.join(', ')}) since ${short(was.since!)}.`
    : was.state === 'clear' ? 'It was already clear (understood).' : 'It was already misted (read).';
  // #201: a chart moves fogged to haze, never to clear; only a passed quiz clears.
  const still = now.state === 'fogged' ? ` It is still fogged (${now.reasons.join(', ')}) since ${short(now.since!)}.`
    : was.state === 'fogged' && now.state === 'haze' ? ' It is misted now: read, not yet understood.' : '';
  io.stdout(`Charted ${label(path)} at ${short(at)}. ${before}${still}\n`);
  const where = tally({ ...src, base: r.base }, after).rowOf.get(id)!;
  io.stdout(`${where.name}: ${where.fogged} of ${where.files} files fogged\n`);
  if (note === null) return 0;
  // #79: the note, on the same base and at the same head the chart was recorded at.
  const b = await writeBeacon({ ...src, base: r.base }, { fileId: file.id, at, text: note });
  if (!b.ok) {
    io.stderr(`commet: charted, but the beacon was not left: ${b.head !== undefined ? 'the snapshot changed meanwhile; run `commet beacon` again' : b.error}\n`);
    return EXIT.state;
  }
  io.stdout(`Beacon left on ${label(path)}: ${note}\n`);
  return 0;
}

async function baseline(src: FogSource, io: Io, undo: boolean): Promise<number> {
  // The CLI has no older view: it acts at the head of the snapshot it just read (#58).
  const at = src.base.snapshot.repo.head;
  const r = await writeChart(src, { kind: undo ? 'baseline-undo' : 'baseline', at });
  if (!r.ok && r.head !== undefined) throw unknownHead(r.head);
  if (!r.ok) {
    io.stderr(`commet: ${r.error}\n`);
    return EXIT.state;
  }
  const [before, fog] = [fogFrom(r.base, r.prev), fogFrom(r.base, r.chart)];
  const changed = fog.files.filter((f, i) => (f.state === 'fogged') !== (before.files[i]!.state === 'fogged')).length;
  if (undo) {
    const removed = r.prev.baselines.at(-1)!;
    io.stdout(`Removed the baseline at ${short(removed)}; ${changed} files are fogged again. Baseline now: ${fog.baseline ? short(fog.baseline) : 'none'}.\n`);
  } else {
    io.stdout(`Baseline at ${short(at)}: charting ${changed} fogged files, every change up to this commit. `
      + 'Undo with `commet chart baseline --undo`.\n');
  }
  io.stdout(`Now: ${summary(tally({ ...src, base: r.base }, fog).total)}\n`);
  return 0;
}

/** Runs `commet chart …` and returns the exit code. */
export async function chartCommand(args: string[], io: Io): Promise<number> {
  const job = parse(args);
  if (typeof job === 'string') {
    io.stderr(`commet: ${job}\n${CHART_USAGE.replace(/^ {7}/, 'usage: ')}`);
    return EXIT.usage;
  }
  try {
    const src = await openFogSource(io.cwd);
    const code = job.kind === 'status' ? await status(src, io) : job.kind === 'baseline' ? await baseline(src, io, job.undo) : await chartFile(src, io, job.arg, job.note);
    io.stderr(await notes(src, io.cwd));
    return code;
  } catch (e) {
    if (e instanceof CommetError) {
      io.stderr(`commet: ${e.message}\n`);
      return e.exitCode;
    }
    // Error text can carry absolute paths (git stderr, fs errors), so it's shown only on request.
    io.stderr(`commet: internal error${io.env['COMMET_DEBUG'] ? `\n${(e as Error).stack}` : ' (set COMMET_DEBUG=1 for details)'}\n`);
    return EXIT.internal;
  }
}
