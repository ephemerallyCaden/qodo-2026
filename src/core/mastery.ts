// Mastery (#201 U3, #210 U12): how much of a body is understood, by weight, and where to start. Each
// file weighs what git alone says about it (no AI): its size, how often it changed in the scan's
// window and how many files usually change with it (#211), with config, lockfiles and generated files
// nearly weightless. A body's mastery is its clear files' weight over all its files' weight, and its
// "start here" order is its heaviest files not yet clear. Integers only and codepoint order (Rule 3), so
// the same snapshot gives the same weights and order on every platform. It imports only the
// codepoint order and a contract type, so the CLI, the server, the view and the render stand-ins share
// this one rule.
import { byCodepoint } from './canonical-json.js';
import type { FogLevel } from './contract/fog.js';

/**
 * Every constant of the weighting, in one place (#210 AC1: documented, deterministic, configurable):
 *   weight = trivial(path) ? trivial
 *          : base + isqrt(loc) + changePoints × min(changes, changeCap) + linkPoints × min(links, linkCap)
 * `changes` counts the window's commits whose row changed the file's content under its path at HEAD (from
 * the snapshot alone, so the weight never depends on reading rename history; a pure rename or mode change
 * isn't one); `links` its co-change partners at HEAD (snapshot.cochange pairs, 0 when the snapshot predates #211). The square root keeps one huge file from outweighing a planet; the caps keep
 * churn and connections to a bounded share. `start` is how many files a body's "start here" list holds.
 */
export const MASTERY = { trivial: 1, base: 1, changePoints: 3, changeCap: 10, linkPoints: 4, linkCap: 5, start: 5 } as const;
export type MasterySettings = { readonly [K in keyof typeof MASTERY]: number };

/** Whole percent, rounded down, so it never says 100% while anything isn't clear (Rule 1). 0 for nothing at all. */
export const masteryPercent = (clear: number, total: number): number => (total <= 0 ? 0 : Math.floor((clear * 100) / total));

/** Why a file carries next to no weight: nothing to learn in it that its neighbours don't say. */
export type TrivialKind = 'lockfile' | 'config' | 'generated';

/** Lockfiles by name (the scan already excludes its own list, src/scan/exclusions.ts; these catch the rest). */
const LOCKFILE = /(\.lockb?|-lock\.(json|ya?ml)|^go\.sum|^npm-shrinkwrap\.json|^packages\.lock\.json|^gradle\.lockfile)$/;
/** Package manifests and tool config by name: a dotfile, `*.config.*` or `*.conf`, a `tsconfig`/`jsconfig`, a manifest. */
const CONFIG = /^(\..*|.*\.config\.[^.]+|.*\.conf|[jt]sconfig(\..+)?\.json|package\.json|composer\.json|Cargo\.toml|pyproject\.toml|go\.mod|Gemfile|Pipfile|setup\.cfg|requirements.*\.txt)$/;
/** Editor settings folders. */
const CONFIG_DIRS = new Set(['.vscode', '.idea']);
/** Generated output by name: source maps, test snapshots, minified code, protobuf and codegen outputs. */
const GENERATED = /(\.(map|snap)|\.min\.[^.]+|\.(generated|gen)\.[^.]+|\.g\.dart|\.pb\.(go|cc|h)|_pb2(_grpc)?\.py)$/;
/** Generated output by folder. */
const GENERATED_DIRS = new Set(['generated', '__generated__', '__snapshots__']);

/**
 * Whether a repo-relative path is trivial for learning (#210 AC4), and why, from its name alone
 * (deterministic, no file content). Files the scan excludes (lockfiles it knows, `node_modules`, `dist`,
 * `vendor`, minified code, binaries) never reach the fog at all, so they weigh nothing. Null: not trivial.
 */
export function trivialKind(path: string): TrivialKind | null {
  const segs = path.split('/');
  const name = segs[segs.length - 1] ?? '';
  const dirs = segs.slice(0, -1);
  if (LOCKFILE.test(name)) return 'lockfile';
  if (GENERATED.test(name) || dirs.some((d) => GENERATED_DIRS.has(d))) return 'generated';
  if (CONFIG.test(name) || dirs.some((d) => CONFIG_DIRS.has(d))) return 'config';
  return null;
}

/** ⌊√n⌋ exactly, for any non-negative safe integer. */
export function isqrt(n: number): number {
  if (!(n > 0)) return 0;
  let r = Math.floor(Math.sqrt(n));
  while (r * r > n) r--;
  while ((r + 1) * (r + 1) <= n) r++;
  return r;
}

/** What one file's weight is made of, all from git: its path, its lines at HEAD, its content changes in the window, its co-change partners. */
export interface WeightInputs { path: string; loc: number; changes: number; links: number }

/** One file's weight (MASTERY): a positive integer, 1 for a trivial file. */
export function fileWeight(f: WeightInputs, m: MasterySettings = MASTERY): number {
  if (trivialKind(f.path) !== null) return m.trivial;
  const n = (x: number) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
  return m.base + isqrt(n(f.loc)) + m.changePoints * Math.min(n(f.changes), m.changeCap) + m.linkPoints * Math.min(n(f.links), m.linkCap);
}

/** A file to rank: its id, its repo-relative path, its fog level and its weight. */
export interface Learnable { fileId: string; path: string; state: FogLevel; weight: number }

/**
 * The learning order (#210 AC2, the one ranking "start here", the daily mission #205 and the quiz's
 * Start mission #203 share): every file not yet clear and not trivial, heaviest first, ties by path,
 * then id, in codepoint order (Rule 3: never locale order). A clear file is understood already, and a
 * trivial one has nothing to learn, so neither is suggested. Give it only files a user can be sent to:
 * fogFrom passes the files the map draws, never test data (FogBase.startable).
 */
export function learningOrder<T extends Learnable>(files: readonly T[]): T[] {
  return files.filter((f) => f.state !== 'clear' && trivialKind(f.path) === null)
    .sort((a, b) => b.weight - a.weight || byCodepoint(a.path, b.path) || byCodepoint(a.fileId, b.fileId));
}

/** A body's "start here" list: the first MASTERY.start files of its learning order. */
export const startHere = <T extends Learnable>(files: readonly T[], n: number = MASTERY.start): T[] => learningOrder(files).slice(0, n);
