// visual-proof (R2, R5, R7, R11, R12): the conditions that stop a run. A Stop is never an error to
// work around: the run records it, prints `STOP <code>: <message>`, and the user decides.
import { closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { diffPixels, type Box } from './frames.js';
import { readPng } from './png.js';
import type { Hit } from './privacy.js';

export type StopCode =
  | 'bad-input' | 'tool-missing' | 'build-failed' | 'no-view-change' | 'data-change'
  | 'scene-unreachable' | 'takes-differ' | 'privacy';

export class Stop extends Error {
  constructor(readonly code: StopCode, message: string, readonly detail: string[] = []) {
    super(message);
    this.name = 'Stop';
  }
}

/**
 * R12: what the snapshot and layout are made of, and what serves them to each side (each build runs
 * its own state readers, fog model and server: PR #199 56b86205). A diff here means the two builds
 * would see different data, so the same-data guarantee no longer holds: stop and ask.
 */
export const DATA_PATHS = ['src/scan/', 'src/attrib/', 'src/core/layout/', 'src/core/snapshot/', 'src/core/contract/', 'src/state/', 'src/core/fog/', 'src/server/'] as const;

export const dataPathsTouched = (paths: readonly string[]): string[] => paths.filter((p) => DATA_PATHS.some((d) => p.startsWith(d)));

/** dist/web, digested: every file's path and bytes. Its JS name is a content hash too. */
export interface Bundle { digest: string; files: string[] }

/** R11: the same bundle on both sides means no view change, so nothing to film. */
export function noViewChange(base: Bundle, head: Bundle): Stop | null {
  if (base.digest !== head.digest) return null;
  const js = base.files.filter((f) => f.endsWith('.js')).join(', ') || base.files.join(', ');
  return new Stop('no-view-change', `no view change: base and head build the same view bundle (${js}, dist/web sha256 ${base.digest.slice(0, 12)})`);
}

export interface TakeCompare {
  frames: number;
  /** Frames whose pixels differ between the two takes. */
  differing: { k: number; px: number; box: Box | null }[];
  /** Parts of the take logs that differ: frame count, stills, probes, page texts. */
  logDiffers: string[];
}

interface TakeLog { frames: { k: number; probes?: unknown }[]; stills: unknown; texts: unknown }

const framesOf = (dir: string) => readdirSync(join(dir, 'raw')).filter((f) => /^\d{4}\.png$/.test(f)).sort();

/**
 * A file a revision's code could have written (the data clone's state, a take's log and frames), read in the
 * run's own process only if it is a regular file reached through real folders under `root` (#241): every folder
 * from `root` down is checked to be no symlink, before the open and again after it; the file is opened without
 * following a final symlink (O_NOFOLLOW, and O_NONBLOCK so a FIFO can't hold the run), and checked on the fd it
 * is then read from, which must still be the file at `path`. Anything else stops the run as privacy before a
 * byte is read through it: a linked frame would put another file into the GIF. This guards the run's own reads
 * against a process the revision left running; the sandbox is the boundary for what the revision's code reads.
 */
export function readRegular(root: string, path: string, what: string): Buffer {
  const rel = relative(root, path);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw new Error(`readRegular: ${path} is not under ${root}`);
  const refuse = (why: string) => new Stop('privacy', `${what} (${rel}) ${why}: a process the revision left could have swapped it in, so nothing was read through it, and nothing was composed or kept from this run`);
  const folders = () => {
    let d = root;
    for (const part of ['', ...dirname(rel).split(sep).filter((x) => x && x !== '.')]) {
      if (part) d = join(d, part);
      const st = lstatSync(d);
      const name = relative(root, d) || 'its folder';
      if (st.isSymbolicLink()) throw refuse(`is under ${name}, a symlink`);
      if (!st.isDirectory()) throw refuse(`is under ${name}, which is not a folder`);
    }
  };
  folders();
  let fd: number;
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === 'ELOOP' || code === 'EMLINK') throw refuse('is a symlink');
    throw e;
  }
  try {
    const st = fstatSync(fd);
    if (!st.isFile()) throw refuse('is not a regular file');
    // a second name could be a hard link to a file the sandbox denies the revision (bar-raiser on PR #423)
    if (st.nlink !== 1) throw refuse('has another name (a hard link)');
    folders();
    const now = lstatSync(path);
    if (now.dev !== st.dev || now.ino !== st.ino) throw refuse('changed while it was opened');
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}

/** A take's log.json and raw frames, as readRegular reads them under `root` (default: the take's folder). */
export const takeLogOf = <T>(dir: string, root = dir): T => JSON.parse(readRegular(root, join(dir, 'log.json'), `take ${basename(dir)}'s log`).toString('utf8')) as T;
export const takeFrameOf = (dir: string, file: string, root = dir): Buffer => readRegular(root, join(dir, 'raw', file), `take ${basename(dir)}'s frame`);

/** R2: the two takes of one build, frame by frame (pixels) and log by log; each file read as readRegular reads it, under `root`. */
export async function compareTakes(a: string, b: string, root?: string): Promise<TakeCompare> {
  const fa = framesOf(a), fb = framesOf(b);
  const la = takeLogOf<TakeLog>(a, root ?? a);
  const lb = takeLogOf<TakeLog>(b, root ?? b);
  const logDiffers: string[] = [];
  if (fa.length !== fb.length || la.frames.length !== lb.frames.length) logDiffers.push(`frame count (${fa.length} and ${fb.length})`);
  if (JSON.stringify(la.stills) !== JSON.stringify(lb.stills)) logDiffers.push('stills');
  if (JSON.stringify(la.frames.map((f) => f.probes)) !== JSON.stringify(lb.frames.map((f) => f.probes))) logDiffers.push('probes');
  if (JSON.stringify(la.texts) !== JSON.stringify(lb.texts)) logDiffers.push('page texts');
  const differing: TakeCompare['differing'] = [];
  for (let k = 0; k < Math.min(fa.length, fb.length); k++) {
    const x = takeFrameOf(a, fa[k]!, root ?? a), y = takeFrameOf(b, fb[k]!, root ?? b);
    if (x.equals(y)) continue;
    const d = diffPixels(readPng(x), readPng(y));
    if (d.px) differing.push({ k, px: d.px, box: d.box });
  }
  return { frames: Math.max(fa.length, fb.length), differing, logDiffers };
}

const boxText = (b: Box | null) => (b ? `x ${b.x0}-${b.x1}, y ${b.y0}-${b.y1}` : 'nowhere');

/** R2: any difference between two takes of one build stops the run. */
export function takesStop(side: string, c: TakeCompare): Stop | null {
  if (!c.differing.length && !c.logDiffers.length) return null;
  const parts = [
    ...(c.differing.length ? [`${c.differing.length} of ${c.frames} frames differ in pixels (first, frame ${c.differing[0]!.k}: ${c.differing[0]!.px} px, ${boxText(c.differing[0]!.box)})`] : []),
    ...(c.logDiffers.length ? [`the logs differ in ${c.logDiffers.join(', ')}`] : []),
  ];
  return new Stop('takes-differ', `the two ${side} takes differ: ${parts.join('; ')}`,
    c.differing.slice(0, 12).map((d) => `frame ${d.k}: ${d.px} px, ${boxText(d.box)}`));
}

/** R5: any hit stops; the detail names rule and place, with a masked excerpt only. */
export function privacyStop(hits: readonly Hit[]): Stop | null {
  if (!hits.length) return null;
  return new Stop('privacy', `privacy scan: ${hits.length} hit${hits.length === 1 ? '' : 's'}; nothing was composed or kept from this run`,
    hits.map((h) => `${h.rule} in ${h.where}: ${h.excerpt}`));
}

/** R7: a tool the run needs is missing. */
export function missingTools(found: Readonly<Record<string, boolean>>): Stop | null {
  const missing = Object.entries(found).filter(([, ok]) => !ok).map(([name]) => name);
  if (!missing.length) return null;
  return new Stop('tool-missing', `missing: ${missing.join(', ')}`, missing.map((m) => HOW_TO_GET[m] ?? m));
}

const HOW_TO_GET: Record<string, string> = {
  git: 'git: install it, then rerun',
  node: 'node: Node 20.19 or later',
  node_modules: 'node_modules: run `npm ci` in this checkout (the tools load @playwright/test and typescript from it)',
  chromium: "chromium: run `npx playwright install chromium` (the render tests' browser)",
  tar: 'tar: the system tar, to unpack `git archive`',
  sandbox: "sandbox: macOS's /usr/bin/sandbox-exec, which contains the revisions' code (no credentials, no network); the skill runs on macOS only",
};

/**
 * Whether a stopped run keeps its scratch dir: a privacy stop never does (its raw takes hold what was
 * found: PR #199 868113ad), a run with nothing to film only with --keep, any other stop for a look. An
 * internal error (`null`: no stop code) only with --keep: it may have come before the privacy scan read
 * the raw takes (Qodo 2abd3347, #330).
 */
export function keepsScratch(code: StopCode | null, keep: boolean): boolean {
  if (code === 'privacy') return false;
  if (code === 'no-view-change' || code === null) return keep;
  return true;
}

/** The longest each kind of child process may run (ms): past it, it is stopped and the run says so (Qodo 593417e0, #340). */
export const LIMITS = { take: 20 * 60_000, build: 15 * 60_000, scan: 10 * 60_000, step: 5 * 60_000 } as const;

/** How a child process ended, for a stop's words: past its limit (spawnSync's timeout), or its exit status or signal. */
export function ended(r: { status: number | null; signal: NodeJS.Signals | null; error?: Error }, limitMs: number): string {
  if ((r.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT') return `ran over its ${limitMs / 60_000} min limit and was stopped`;
  return `exit ${r.status ?? r.signal}`;
}

/** A take process that failed: its own STOP, or, with none, a crash in the skill, Playwright or the build (exit 1, not the scene's: PR #199 c0e3cb31). */
export function takeFailure(name: string, status: number | null, stdout: string): Stop | Error {
  const m = /^STOP ([a-z-]+): (.*)$/m.exec(stdout);
  if (m) return new Stop(m[1] as StopCode, m[2]!);
  return new Error(`take ${name} crashed (exit ${status ?? 'by signal'}) without a STOP: see its output in the record`);
}
