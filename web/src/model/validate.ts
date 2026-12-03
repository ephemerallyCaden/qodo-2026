// The view's input boundary: layout.json and the fog view arrive as untrusted JSON (from the local
// server or a dev fixture). Every field the renderer reads is checked here, and a bad document is
// refused with a readable reason (AC9) instead of half-drawing. Pure: no three.js, no DOM.
import type { ChartResult, DiffResult, UnseenResult } from '../../../src/core/contract/api.js';
import { FOG_LEVELS, type FogView } from '../../../src/core/contract/fog.js';
import type { LayoutV1 } from '../../../src/core/contract/layout.js';
import { MASTERY } from '../../../src/core/mastery.js';
import { isSha } from '../../../src/core/sha.js';
import type { TreeSource } from '../tree/model.js';

export type Checked<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const BANDS = ['lava', 'toxic', 'ash', 'healthy'];
const MOONLET_KINDS = ['root-file', 'unmatched-test'];
const ZONES = ['content', 'outer'];
const FOG_STATES = [...FOG_LEVELS];
const FOG_REASONS = ['agent', 'mixed', 'self-committed-agent-written', 'teammate', 'unknown', 'lineage-unknown'];
/** Reasons beyond this many are summarised, so a garbage document still gives a short message. */
const MAX_ERRORS = 8;
/** The most cells a planet's grid may have: the fog's territories and neighbour search grow with its square (#18's grids have 256). */
export const MAX_GRID_CELLS = 4096;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

class Checker {
  readonly errors: string[] = [];
  fail(at: string, what: string): void { this.errors.push(`${at} ${what}`); }

  obj(v: unknown, at: string): Obj | null {
    if (isObj(v)) return v;
    this.fail(at, 'must be an object');
    return null;
  }
  arr(v: unknown, at: string): unknown[] {
    if (Array.isArray(v)) return v;
    this.fail(at, 'must be an array');
    return [];
  }
  int(v: unknown, at: string, min = 0, max = Number.MAX_SAFE_INTEGER): void {
    if (typeof v !== 'number' || !Number.isInteger(v)) this.fail(at, 'must be an integer');
    else if (v < min || v > max) this.fail(at, `must be between ${min} and ${max}`);
  }
  str(v: unknown, at: string, prefix = ''): void {
    if (typeof v !== 'string' || v.length === 0) this.fail(at, 'must be a non-empty string');
    else if (prefix && !v.startsWith(prefix)) this.fail(at, `must start with "${prefix}"`);
  }
  oneOf(v: unknown, at: string, options: string[]): void {
    if (typeof v !== 'string' || !options.includes(v)) this.fail(at, `must be one of ${options.join(', ')}`);
  }
  nullableInt(v: unknown, at: string): void {
    if (v !== null) this.int(v, at);
  }
  nullableStr(v: unknown, at: string): void {
    if (v !== null) this.str(v, at);
  }
  /** #270: a full commit id, by the one check the server and the state readers use (src/core/sha.ts). */
  sha(v: unknown, at: string): void {
    if (!isSha(v)) this.fail(at, 'must be a full commit id (40 or 64 lowercase hex digits)');
  }
  nullableSha(v: unknown, at: string): void {
    if (v !== null) this.sha(v, at);
  }
  /** FogCounts: total and a count per level (#201), the levels adding up to total. */
  counts(o: Obj, at: string): void {
    const keys = ['total', 'fogged', 'haze', 'clear'] as const;
    for (const k of keys) this.int(o[k], `${at}.${k}`);
    const [total, fogged, haze, clear] = keys.map((k) => o[k]);
    if ([total, fogged, haze, clear].every((v) => typeof v === 'number') && (fogged as number) + (haze as number) + (clear as number) !== total) {
      this.fail(`${at}`, 'fogged, haze and clear must add up to total');
    }
  }
  result<T>(value: unknown): Checked<T> {
    if (this.errors.length === 0) return { ok: true, value: value as T };
    const shown = this.errors.slice(0, MAX_ERRORS);
    if (this.errors.length > MAX_ERRORS) shown.push(`…and ${this.errors.length - MAX_ERRORS} more`);
    return { ok: false, errors: shown };
  }
}

function health(c: Checker, v: unknown, at: string): void {
  const h = c.obj(v, at);
  if (!h) return;
  c.oneOf(h['band'], `${at}.band`, BANDS);
  c.int(h['markersPerKlocMilli'], `${at}.markersPerKlocMilli`);
  c.int(h['debtUnknownFiles'], `${at}.debtUnknownFiles`);
  c.nullableInt(h['qodoOpen'], `${at}.qodoOpen`);
  if (typeof h['qodoUnknown'] !== 'boolean') c.fail(`${at}.qodoUnknown`, 'must be a boolean');
}

function settlement(c: Checker, v: unknown, at: string): void {
  const o = c.obj(v, at);
  if (!o) return;
  c.str(o['fileId'], `${at}.fileId`, 'f_');
  c.str(o['dirId'], `${at}.dirId`, 'd_');
  c.int(o['cell'], `${at}.cell`);
  c.int(o['loc'], `${at}.loc`);
  c.int(o['size'], `${at}.size`, 1, 4);
  health(c, o['health'], `${at}.health`);
}

function planet(c: Checker, v: unknown, at: string): void {
  const p = c.obj(v, at);
  if (!p) return;
  c.str(p['dirId'], `${at}.dirId`, 'd_');
  c.str(p['path'], `${at}.path`);
  c.oneOf(p['zone'], `${at}.zone`, ZONES);
  c.int(p['bornSeq'], `${at}.bornSeq`);
  const slot = c.obj(p['slot'], `${at}.slot`);
  if (slot) {
    c.int(slot['index'], `${at}.slot.index`);
    c.int(slot['radiusMilli'], `${at}.slot.radiusMilli`, 1);
    c.int(slot['phaseMilliturn'], `${at}.slot.phaseMilliturn`, 0, 999);
  }
  c.int(p['radiusMilli'], `${at}.radiusMilli`, 1);
  c.int(p['loc'], `${at}.loc`);
  c.int(p['biomeSeed'], `${at}.biomeSeed`, -(2 ** 31), 2 ** 32 - 1);
  health(c, p['health'], `${at}.health`);
  const surface = c.obj(p['surface'], `${at}.surface`);
  if (surface) {
    const grid = c.obj(surface['grid'], `${at}.surface.grid`);
    if (grid) {
      if (grid['kind'] !== 'fibonacci') c.fail(`${at}.surface.grid.kind`, 'must be "fibonacci"');
      c.int(grid['cells'], `${at}.surface.grid.cells`, 1, MAX_GRID_CELLS);
    }
    c.arr(surface['continents'], `${at}.surface.continents`).forEach((x, i) => {
      const o = c.obj(x, `${at}.surface.continents[${i}]`);
      if (!o) return;
      c.str(o['dirId'], `${at}.surface.continents[${i}].dirId`, 'd_');
      c.int(o['seedCell'], `${at}.surface.continents[${i}].seedCell`);
    });
    c.arr(surface['settlements'], `${at}.surface.settlements`).forEach((x, i) => settlement(c, x, `${at}.surface.settlements[${i}]`));
    c.int(surface['overflow'], `${at}.surface.overflow`);
  }
  c.arr(p['moons'], `${at}.moons`).forEach((m, i) => {
    const o = c.obj(m, `${at}.moons[${i}]`);
    if (!o) return;
    c.str(o['fileId'], `${at}.moons[${i}].fileId`, 'f_');
    c.int(o['slot'], `${at}.moons[${i}].slot`);
  });
  c.int(p['moonOverflow'], `${at}.moonOverflow`);
}

/** Checks an untrusted layout.json document against `LayoutV1`. */
export function checkLayout(v: unknown): Checked<LayoutV1> {
  const c = new Checker();
  const l = c.obj(v, 'layout');
  if (!l) return c.result(v);
  if (l['schemaVersion'] !== 'layout.1') {
    c.fail('layout.schemaVersion', `must be "layout.1" (got ${JSON.stringify(l['schemaVersion'])})`);
    return c.result(v); // another schema: its fields mean something else, so don't list them
  }
  const source = c.obj(l['source'], 'layout.source');
  if (source) {
    c.str(source['repoId'], 'layout.source.repoId');
    c.sha(source['head'], 'layout.source.head');
    // Content roots (#71): accepted and checked, not drawn differently yet.
    c.arr(source['roots'], 'layout.source.roots').forEach((r, i) => c.str(r, `layout.source.roots[${i}]`));
  }
  const k = c.obj(l['constants'], 'layout.constants');
  if (k) {
    c.int(k['slotSpacingMilli'], 'layout.constants.slotSpacingMilli', 1);
    c.int(k['maxPlanetRadiusMilli'], 'layout.constants.maxPlanetRadiusMilli', 1);
    c.int(k['moonCap'], 'layout.constants.moonCap');
  }
  const star = c.obj(l['star'], 'layout.star');
  if (star) {
    c.str(star['repoId'], 'layout.star.repoId');
    c.arr(star['moonlets'], 'layout.star.moonlets').forEach((m, i) => {
      const o = c.obj(m, `layout.star.moonlets[${i}]`);
      if (!o) return;
      c.str(o['fileId'], `layout.star.moonlets[${i}].fileId`, 'f_');
      c.oneOf(o['kind'], `layout.star.moonlets[${i}].kind`, MOONLET_KINDS);
      c.int(o['slot'], `layout.star.moonlets[${i}].slot`);
    });
    c.int(star['moonletOverflow'], 'layout.star.moonletOverflow');
    c.int(star['testData'], 'layout.star.testData');
  }
  c.arr(l['planets'], 'layout.planets').forEach((p, i) => planet(c, p, `layout.planets[${i}]`));
  return c.result(v);
}

/**
 * Checks an untrusted fog view (fog.2, #201). Any other schema, fog.1 included, is refused, so the
 * view draws every file fogged until a fog it knows arrives (Rule 1): fog.1's `clear` meant "nothing
 * to review", not "understood".
 */
export function checkFog(v: unknown): Checked<FogView> {
  const c = new Checker();
  const f = c.obj(v, 'fog');
  if (!f) return c.result(v);
  if (f['schemaVersion'] !== 'fog.2') {
    c.fail('fog.schemaVersion', `must be "fog.2" (got ${JSON.stringify(f['schemaVersion'])})`);
    return c.result(v);
  }
  c.sha(f['head'], 'fog.head');
  c.nullableSha(f['baseline'], 'fog.baseline');
  if (typeof f['charted'] !== 'boolean') c.fail('fog.charted', 'must be a boolean');
  c.arr(f['files'], 'fog.files').forEach((x, i) => {
    const at = `fog.files[${i}]`;
    const o = c.obj(x, at);
    if (!o) return;
    c.str(o['fileId'], `${at}.fileId`, 'f_');
    c.oneOf(o['state'], `${at}.state`, FOG_STATES);
    c.arr(o['reasons'], `${at}.reasons`).forEach((r, k) => c.oneOf(r, `${at}.reasons[${k}]`, FOG_REASONS));
    c.nullableSha(o['since'], `${at}.since`);
  });
  c.arr(f['planets'], 'fog.planets').forEach((x, i) => {
    const o = c.obj(x, `fog.planets[${i}]`);
    if (!o) return;
    c.str(o['dirId'], `fog.planets[${i}].dirId`, 'd_');
    c.counts(o, `fog.planets[${i}]`);
  });
  const star = c.obj(f['star'], 'fog.star');
  if (star) c.counts(star, 'fog.star');
  mastery(c, f);
  return c.result(v);
}

/** #210: a body's mastery by weight: its weights, the clear files' share at most the whole, and its "start here" files. */
function bodyMastery(c: Checker, v: unknown, at: string): void {
  const o = c.obj(v, at);
  if (!o) return;
  c.int(o['weight'], `${at}.weight`);
  c.int(o['clearWeight'], `${at}.clearWeight`);
  if (typeof o['weight'] === 'number' && typeof o['clearWeight'] === 'number' && o['clearWeight'] > o['weight']) c.fail(`${at}.clearWeight`, 'must not exceed weight');
  const start = c.arr(o['start'], `${at}.start`);
  if (start.length > MASTERY.start) c.fail(`${at}.start`, `must hold at most ${MASTERY.start} files`);
  start.forEach((x, i) => {
    const s = c.obj(x, `${at}.start[${i}]`);
    if (!s) return;
    c.str(s['fileId'], `${at}.start[${i}].fileId`, 'f_');
    c.str(s['path'], `${at}.start[${i}].path`);
    c.oneOf(s['state'], `${at}.start[${i}].state`, ['fogged', 'haze']);
    c.int(s['weight'], `${at}.start[${i}].weight`, 1);
  });
}

/** #210: the fog's mastery block: one weight per file of `files` and one body per planet of `planets`, each in the same order, and the star's. */
function mastery(c: Checker, f: Obj): void {
  const m = c.obj(f['mastery'], 'fog.mastery');
  if (!m) return;
  const files = Array.isArray(f['files']) ? f['files'] : [];
  const weights = c.arr(m['files'], 'fog.mastery.files');
  if (weights.length !== files.length) c.fail('fog.mastery.files', 'must hold one weight per file of fog.files');
  weights.forEach((x, i) => {
    const o = c.obj(x, `fog.mastery.files[${i}]`);
    if (!o) return;
    if (o['fileId'] !== (isObj(files[i]) ? files[i]['fileId'] : undefined)) c.fail(`fog.mastery.files[${i}].fileId`, 'must be fog.files\' file at the same place');
    c.int(o['weight'], `fog.mastery.files[${i}].weight`, 1);
  });
  const planets = Array.isArray(f['planets']) ? f['planets'] : [];
  const bodies = c.arr(m['planets'], 'fog.mastery.planets');
  if (bodies.length !== planets.length) c.fail('fog.mastery.planets', 'must hold one entry per planet of fog.planets');
  bodies.forEach((x, i) => {
    const at = `fog.mastery.planets[${i}]`;
    if (isObj(x) && x['dirId'] !== (isObj(planets[i]) ? planets[i]['dirId'] : undefined)) c.fail(`${at}.dirId`, 'must be fog.planets\' planet at the same place');
    bodyMastery(c, x, at);
  });
  bodyMastery(c, m['star'], 'fog.mastery.star');
  if (c.errors.length === 0) reconcile(c, f as unknown as FogView);
}

/**
 * #210 (Qodo 448eb51f): a well-formed mastery block that disagrees with the fog's own files is refused too.
 * The bodies' weights add up to the files' weights and their clear weights to the clear files', each body
 * weighs at least 1 per file and per clear file it counts, and every start file is one of `fog.files` not yet
 * clear, at that file's own level and weight, listed once, heaviest first. (Which body a file is on needs the
 * server's map, so that isn't checked here.)
 */
function reconcile(c: Checker, fog: FogView): void {
  const m = fog.mastery;
  const file = new Map(fog.files.map((x, i) => [x.fileId as string, { state: x.state, weight: m.files[i]!.weight }]));
  let weight = 0, clear = 0;
  m.files.forEach((x, i) => { weight += x.weight; if (fog.files[i]!.state === 'clear') clear += x.weight; });
  const bodies = [...m.planets.map((b, i) => ({ b, counts: fog.planets[i]!, at: `fog.mastery.planets[${i}]` })), { b: m.star, counts: fog.star, at: 'fog.mastery.star' }];
  if (bodies.reduce((n, x) => n + x.b.weight, 0) !== weight) c.fail('fog.mastery', 'the bodies\' weights must add up to the files\' weights');
  if (bodies.reduce((n, x) => n + x.b.clearWeight, 0) !== clear) c.fail('fog.mastery', 'the bodies\' clear weights must add up to the clear files\' weights');
  for (const { b, counts, at } of bodies) {
    if (b.weight < counts.total || b.clearWeight < counts.clear) c.fail(at, 'must weigh at least 1 per file and per clear file');
    const seen = new Set<string>();
    b.start.forEach((s, k) => {
      const x = file.get(s.fileId);
      if (!x || x.state === 'clear' || x.state !== s.state || x.weight !== s.weight) c.fail(`${at}.start[${k}]`, 'must be a file of fog.files not yet clear, at its level and weight');
      else if (seen.has(s.fileId)) c.fail(`${at}.start[${k}]`, 'must not repeat a file');
      seen.add(s.fileId);
    });
    if (b.start.some((s, k) => k > 0 && s.weight > b.start[k - 1]!.weight)) c.fail(`${at}.start`, 'must be heaviest first');
  }
}

// ---- #75: the unseen list, the diff and chart write results ----

const DIFF_STATUSES = ['modified', 'added', 'deleted', 'renamed', 'mode'];
const LINE_MARKS = [' ', '+', '-', '\\'];

/** A refusal the view acts on: `unknown-head` (409, with the current head) or a fixed error (400/404). It says `ok: false` (Qodo 92f5f157). */
function refusal(c: Checker, o: Obj, at: string): void {
  if (o['ok'] !== false) c.fail(`${at}.ok`, 'must be true or false');
  c.str(o['error'], `${at}.error`);
  if (o['head'] !== undefined) c.sha(o['head'], `${at}.head`);
}

export function checkUnseen(v: unknown): Checked<UnseenResult> {
  const c = new Checker();
  const o = c.obj(v, 'unseen');
  if (!o) return c.result(v);
  if (o['ok'] !== true) { refusal(c, o, 'unseen'); return c.result(v); }
  c.sha(o['at'], 'unseen.at');
  c.nullableStr(o['home'], 'unseen.home');
  c.arr(o['files'], 'unseen.files').forEach((x, i) => {
    const at = `unseen.files[${i}]`;
    const f = c.obj(x, at);
    if (!f) return;
    c.str(f['fileId'], `${at}.fileId`, 'f_');
    c.str(f['path'], `${at}.path`);
    c.sha(f['since'], `${at}.since`);
    c.arr(f['reasons'], `${at}.reasons`).forEach((r, k) => c.oneOf(r, `${at}.reasons[${k}]`, FOG_REASONS));
  });
  return c.result(v);
}

export function checkDiff(v: unknown): Checked<DiffResult> {
  const c = new Checker();
  const o = c.obj(v, 'diff');
  if (!o) return c.result(v);
  if (o['ok'] !== true) { refusal(c, o, 'diff'); return c.result(v); }
  c.str(o['fileId'], 'diff.fileId', 'f_');
  c.sha(o['at'], 'diff.at');
  c.nullableSha(o['since'], 'diff.since');
  c.nullableSha(o['base'], 'diff.base');
  if (typeof o['truncated'] !== 'boolean') c.fail('diff.truncated', 'must be a boolean');
  c.int(o['shownLines'], 'diff.shownLines');
  c.arr(o['sections'], 'diff.sections').forEach((x, i) => {
    const at = `diff.sections[${i}]`;
    const s = c.obj(x, at);
    if (!s) return;
    c.oneOf(s['status'], `${at}.status`, DIFF_STATUSES);
    c.str(s['path'], `${at}.path`);
    c.nullableStr(s['oldPath'], `${at}.oldPath`);
    if (typeof s['binary'] !== 'boolean') c.fail(`${at}.binary`, 'must be a boolean');
    c.arr(s['hunks'], `${at}.hunks`).forEach((y, k) => {
      const h = c.obj(y, `${at}.hunks[${k}]`);
      if (!h) return;
      c.str(h['header'], `${at}.hunks[${k}].header`, '@@');
      c.arr(h['lines'], `${at}.hunks[${k}].lines`).forEach((l, n) => {
        if (typeof l !== 'string' || !LINE_MARKS.includes(l[0] ?? '')) c.fail(`${at}.hunks[${k}].lines[${n}]`, 'must start with a diff mark');
      });
    });
  });
  return c.result(v);
}

/** A chart write's answer: the new fog (checked like any fog view), or a refusal. */
export function checkChartResult(v: unknown): Checked<ChartResult> {
  const c = new Checker();
  const o = c.obj(v, 'chart');
  if (!o) return c.result(v);
  if (o['ok'] !== true) { refusal(c, o, 'chart'); return c.result(v); }
  const fog = checkFog(o['fog']);
  if (!fog.ok) fog.errors.forEach((e) => c.fail('chart.fog:', e));
  return c.result(v);
}

// ---- #209: the directory view's file list, from the snapshot ----

/** A repository-relative path: no leading or trailing slash, no empty, `.` or `..` segment. */
function repoPath(c: Checker, v: unknown, at: string): void {
  c.str(v, at);
  if (typeof v === 'string' && v.length > 0 && v.split('/').some((s) => s === '' || s === '.' || s === '..')) c.fail(at, 'must be a repository-relative path');
}

/**
 * Checks an untrusted snapshot (GET /api/snapshot) for what the directory view reads, and returns only
 * that: the head and each folder's and file's id and path (the rest of the snapshot is never kept).
 * One bad or repeated entry refuses the whole list, so no file is silently left out (Rule 1).
 */
export function checkTreeSource(v: unknown): Checked<TreeSource> {
  const c = new Checker();
  const s = c.obj(v, 'snapshot');
  if (!s) return c.result(v);
  if (s['schemaVersion'] !== '0.2') {
    c.fail('snapshot.schemaVersion', `must be "0.2" (got ${JSON.stringify(s['schemaVersion'])})`);
    return c.result(v);
  }
  const repo = c.obj(s['repo'], 'snapshot.repo');
  c.sha(repo?.['head'], 'snapshot.repo.head');
  const entries = <P extends string>(key: 'dirs' | 'files', prefix: P): { id: `${P}${string}`; path: string }[] => {
    const ids = new Set<unknown>(), paths = new Set<unknown>();
    return c.arr(s[key], `snapshot.${key}`).flatMap((x, i) => {
      const at = `snapshot.${key}[${i}]`;
      const o = c.obj(x, at);
      if (!o) return [];
      c.str(o['id'], `${at}.id`, prefix);
      repoPath(c, o['path'], `${at}.path`);
      if (ids.has(o['id'])) c.fail(`${at}.id`, 'is repeated');
      if (paths.has(o['path'])) c.fail(`${at}.path`, 'is repeated');
      ids.add(o['id']);
      paths.add(o['path']);
      return [{ id: o['id'] as `${P}${string}`, path: o['path'] as string }];
    });
  };
  const dirs = entries('dirs', 'd_'), files = entries('files', 'f_');
  return c.result({ head: repo?.['head'], dirs, files });
}
