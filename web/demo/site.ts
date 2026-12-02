// Node side of the demo build (live-demo L2, L5): which dataset the site bakes, and the privacy scan of the
// built site. Used by web/vite.demo.config.ts (the build refuses to finish on a hit) and by the tests.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundleHits, privacyHits, servedTexts, tokenRuns, type Hit } from '../../.claude/skills/visual-proof/scripts/privacy.js';
import { createHash } from 'node:crypto';
import { chainProblem, checkDrill, questionProblem } from '../../src/core/agent-check.js';
import { hasSecret } from '../../src/agent/send.js';
import { DRILL_API } from '../../src/core/contract/drill.js';
import { startQuiz } from '../../src/core/quiz.js';
import { AGENT_API } from '../../src/core/contract/agent.js';
import { API } from '../../src/core/contract/api.js';
import { fileIdOf } from '../../src/core/fog/index.js';
import { palette } from '../../src/core/palette.js';
import { checkCrewDetail, checkSummaryResult } from '../src/crew/check.js';
import { parseBeacons, parseChecked, parseCoChange, parseCrew, parseDebris, parseDrones, parseFog, parseLayout, parseTreeSource } from '../src/data/client.js';
import { checkDebrisDetail } from '../src/debris/check.js';
import { checkDemoDrill } from '../src/demo/drill.js';
import { checkDemoQuiz } from '../src/demo/quiz.js';
import { checkDemoChain } from '../src/demo/chain.js';
import { checkManifest, MANIFEST_SCHEMA, RECORDING_PLACEHOLDER, routeKey, type DemoManifest } from '../src/demo/source.js';
import { checkDroneDetail } from '../src/drones/check.js';
import { checkDiff, checkUnseen } from '../src/model/validate.js';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\\/]$/, '');
/** Where `npm run build:demo` writes the site: the folder the lead publishes to the gh-pages branch. */
export const DEMO_DIST = 'dist/demo';
/** GitHub Pages serves a project site at /<repo>/. */
export const DEFAULT_BASE = '/qodo-2026/';

/** A dataset: a folder of JSON files and the manifest naming which route each one answers. */
/** `extra`: files the manifest names that live outside `dir` (the showcase's recorded quizzes), name → path. */
export interface Dataset { name: string; dir: string; manifest: DemoManifest; extra?: Readonly<Record<string, string>> }

/**
 * #203: the showcase's recorded quiz pools (DemoQuiz, `npm run demo:record-quiz`), beside its data: one
 * `showcase.quiz.<fileId>.json` per file, each served as that file's `POST /api/quiz/start`.
 */
export const SHOWCASE_QUIZ_DIR = 'test/fixtures/showcase/quiz';
const QUIZ_FILE = /^showcase\.quiz\.(f_[0-9a-f]{12,64})\.json$/;
/** #206: the one recorded incident drill (DemoDrill), beside the quiz pools. */
const DRILL_FILE = /^showcase\.drill\.(f_[0-9a-f]{12,64})\.json$/;
/** #204: the showcase's recorded call chains (DemoChain, `npm run demo:record-chain`), one per start file, served as its `POST /api/chain/start`. */
export const SHOWCASE_CHAIN_DIR = 'test/fixtures/showcase/chain';
const CHAIN_FILE = /^showcase\.chain\.(f_[0-9a-f]{12,64})\.json$/;

/** `d` with the recorded quizzes in `dir` (none when it doesn't exist) added to its manifest. */
function withQuizzes(d: Dataset, dir: string, chainDir?: string): Dataset {
  const routes: Record<string, string> = { ...d.manifest.routes };
  const extra: Record<string, string> = { ...d.extra };
  const add = (from: string, pattern: RegExp, route: string) => {
    if (!existsSync(from)) return;
    for (const name of readdirSync(from).sort()) {
      const m = pattern.exec(name);
      if (!m) continue;
      routes[routeKey(route, m[1])] = name;
      extra[name] = join(from, name);
    }
  };
  add(dir, QUIZ_FILE, AGENT_API.quizStart);
  add(dir, DRILL_FILE, DRILL_API.start); // #206
  if (chainDir) add(chainDir, CHAIN_FILE, AGENT_API.chainStart); // #204
  return { ...d, manifest: checkManifest({ schemaVersion: MANIFEST_SCHEMA, routes }), extra };
}

/** git's id for a blob holding `lines` (each ended by a newline), as `git hash-object` gives it. */
const blobId = (lines: readonly string[]) => {
  const body = Buffer.from(lines.map((l) => `${l}\n`).join(''), 'utf8');
  return createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${body.length}\0`), body])).digest('hex');
};

/** The contract's `mini` fixture: the dataset when the showcase fixture isn't in the tree. */
export const MINI: Dataset = {
  name: 'mini',
  dir: join(ROOT, 'test/fixtures/contract'),
  manifest: { schemaVersion: MANIFEST_SCHEMA, routes: {
    [API.layout]: 'mini.layout.json', [API.fog]: 'mini.fog.json', [API.drones]: 'mini.drones.json', [API.crew]: 'mini.crew.json',
    [API.debris]: 'mini.debris.json',
  } },
};

/** The showcase fixture's data (live-demo L1, test/fixtures/showcase): the demo's dataset whenever it's in the tree. */
export const SHOWCASE_DIR = 'test/fixtures/showcase/data';
/** Its index (`ShowcaseManifest`, test/fixtures/showcase/manifest.ts). */
export const SHOWCASE_INDEX = 'showcase.manifest.json';

/**
 * A showcase index (`showcase.1`: the plain routes, then one map per item route, id → file) as the demo's
 * manifest, each item keyed as the client asks for it. Throws on anything else.
 */
export function fromShowcase(v: unknown): { head: string; manifest: DemoManifest } {
  const o = v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  if (o['schemaVersion'] !== 'showcase.1') throw new Error('demo data: the showcase index must be "showcase.1"');
  if (typeof o['head'] !== 'string') throw new Error('demo data: the showcase index has no head');
  const map = (key: string): Record<string, unknown> => {
    const m = o[key];
    if (m === null || typeof m !== 'object' || Array.isArray(m)) throw new Error(`demo data: the showcase index's ${key} must be an object`);
    return m as Record<string, unknown>;
  };
  const routes: Record<string, unknown> = { ...map('routes') };
  for (const [key, path] of [['droneDetail', API.droneDetail], ['crewDetail', API.crewDetail], ['unseen', API.unseen], ['diff', API.diff]] as const) {
    for (const [id, file] of Object.entries(map(key))) routes[routeKey(path, id)] = file;
  }
  // R13, added to showcase.1 later: an index from before debris has none
  if (o['debrisDetail'] !== undefined) for (const [id, file] of Object.entries(map('debrisDetail'))) routes[routeKey(API.debrisDetail, id)] = file;
  // #208, added later still: recorded teammate summaries
  if (o['summary'] !== undefined) for (const [id, file] of Object.entries(map('summary'))) routes[routeKey(AGENT_API.summary, id)] = file;
  return { head: o['head'], manifest: checkManifest({ schemaVersion: MANIFEST_SCHEMA, routes }) };
}

/**
 * The dataset in `dir`: a demo manifest (`manifest.json`) or a showcase index (`showcase.manifest.json`, in
 * it or in its `data/`). With none given, the showcase fixture when it's in the tree, else `mini`. Every
 * file it names is read and checked here, so a bad dataset stops the build. A showcase's files must all be
 * of its head.
 */
export function dataset(dir?: string): Dataset {
  const showcase = (at: string): Dataset => {
    const { head, manifest } = fromShowcase(JSON.parse(readFileSync(join(at, SHOWCASE_INDEX), 'utf8')));
    const d = withQuizzes({ name: relative(ROOT, at) || at, dir: at, manifest }, resolve(at, '..', 'quiz'), resolve(at, '..', 'chain'));
    const fogHead = (JSON.parse(dataFile(d, manifest.routes[API.fog]!)) as { head?: unknown }).head;
    if (fogHead !== head) throw new Error(`demo data: the showcase's fog is of ${String(fogHead)}, but its index says ${head}`);
    return d;
  };
  let d: Dataset;
  if (dir === undefined || dir === '') {
    const at = join(ROOT, SHOWCASE_DIR);
    d = existsSync(join(at, SHOWCASE_INDEX)) ? showcase(at) : MINI;
  } else {
    const at = resolve(ROOT, dir);
    if (existsSync(join(at, 'manifest.json'))) d = { name: relative(ROOT, at) || at, dir: at, manifest: checkManifest(JSON.parse(readFileSync(join(at, 'manifest.json'), 'utf8'))) };
    else if (existsSync(join(at, SHOWCASE_INDEX))) d = showcase(at);
    else if (existsSync(join(at, 'data', SHOWCASE_INDEX))) d = showcase(join(at, 'data'));
    else throw new Error(`demo data: ${dir} has no manifest.json or ${SHOWCASE_INDEX}`);
  }
  for (const file of new Set(Object.values(d.manifest.routes))) dataFile(d, file);
  const problems = datasetProblems(d);
  if (problems.length) throw new Error(`demo data: ${d.name} has answers the view would refuse:\n  ${problems.join('\n  ')}`);
  return d;
}

/** How the demo client names its data in errors (web/src/demo/client.ts), so a refusal here reads as it would in the page. */
const SOURCE = 'the demo data';

/**
 * Every answer the dataset bakes, checked here as the page's client checks it (the view's own parsers and
 * validators), and all of one head: the layout's. A per-item answer must be a success, since the client
 * serves an absent item as the server's refusal itself. Empty when the site can serve it.
 */
export function datasetProblems(d: Dataset): string[] {
  const problems: string[] = [];
  const read = <T>(route: string, parse: (text: string) => T): T | null => {
    try {
      return parse(dataFile(d, d.manifest.routes[route]!));
    } catch (e) {
      problems.push(`${route}: ${(e instanceof Error ? e.message : String(e)).split('\n').join(' ')}`);
      return null;
    }
  };
  const head = read(API.layout, (t) => parseLayout(t, SOURCE))?.source.head;
  const same = (route: string, at: unknown) => { if (head !== undefined && at !== head) problems.push(`${route}: is of ${String(at)}, but the layout of ${head}`); };
  const success = (route: string, what: string, v: { ok: boolean } | null) => { if (v && !v.ok) problems.push(`${route}: the ${what} is a refusal; leave the item out instead`); };
  for (const route of Object.keys(d.manifest.routes)) {
    const path = route.split('?', 1)[0];
    if (path === API.layout) continue;
    if (path === API.fog) same(route, read(route, (t) => parseFog(t, SOURCE))?.head);
    else if (path === API.drones) same(route, read(route, (t) => parseDrones(t, SOURCE))?.head);
    else if (path === API.crew) same(route, read(route, (t) => parseCrew(t, SOURCE))?.head);
    else if (path === API.beacons) same(route, read(route, (t) => parseBeacons(t, SOURCE))?.head);
    else if (path === API.cochange) same(route, read(route, (t) => parseCoChange(t, SOURCE))?.head);
    else if (path === API.snapshot) same(route, read(route, (t) => parseTreeSource(t, SOURCE))?.head);
    else if (path === API.debris) same(route, read(route, (t) => parseDebris(t, SOURCE))?.head);
    else if (path === API.unseen) {
      const v = read(route, (t) => parseChecked(t, 'unseen list', SOURCE, checkUnseen));
      success(route, 'unseen list', v);
      if (v?.ok) same(route, v.at);
    } else if (path === API.diff) {
      const v = read(route, (t) => parseChecked(t, 'diff', SOURCE, checkDiff));
      success(route, 'diff', v);
      if (v?.ok) same(route, v.at);
    } else if (path === API.droneDetail) {
      const v = read(route, (t) => parseChecked(t, 'session detail', SOURCE, checkDroneDetail));
      success(route, 'session detail', v);
      if (v?.ok) same(route, v.head);
    } else if (path === API.crewDetail) {
      const v = read(route, (t) => parseChecked(t, 'crew detail', SOURCE, checkCrewDetail));
      success(route, 'crew detail', v);
      if (v?.ok) same(route, v.head);
    } else if (path === AGENT_API.quizStart) {
      // #203: a recorded pool must hold on its own lines, be of the file its key names, and its lines be that file's blob.
      const v = read(route, (t) => parseChecked(t, 'recorded quiz', SOURCE, checkDemoQuiz));
      const id = new URLSearchParams(route.split('?', 2)[1]).get('fileId');
      if (v && (v.fileId !== id || fileIdOf(v.path) !== v.fileId)) problems.push(`${route}: the recorded quiz is of ${v.path}, not this file`);
      if (v && blobId(v.lines) !== v.blobSha) problems.push(`${route}: its lines are not the blob ${v.blobSha}`);
      // Every question holds on the recorded lines by the server's own rule (§5), and together they can make a quiz that passes.
      v?.questions.forEach((q, i) => { if (questionProblem(q, [{ path: v.path, lines: v.lines }], { change: false })) problems.push(`${route}: question ${i + 1} doesn't hold on the recorded lines`); });
      if (v && startQuiz(v.questions).done) problems.push(`${route}: the questions can't make a quiz that passes (a hard one and a point one, at least 3)`);
    } else if (path === DRILL_API.start) {
      // #206: the recorded bug must hold on its own lines (checkDrill: a small patch of a real range, the bug inside it), and its lines be its blob.
      const v = read(route, (t) => parseChecked(t, 'recorded drill', SOURCE, checkDemoDrill));
      const id = new URLSearchParams(route.split('?', 2)[1]).get('fileId');
      if (v && (v.fileId !== id || fileIdOf(v.path) !== v.fileId)) problems.push(`${route}: the recorded drill is of ${v.path}, not this file`);
      if (v && blobId(v.lines) !== v.blobSha) problems.push(`${route}: its lines are not the blob ${v.blobSha}`);
      if (v && checkDrill(v.drill, { lines: v.lines }, hasSecret) === null) problems.push(`${route}: its planted bug doesn't hold on the recorded lines`);
    } else if (path === AGENT_API.chainStart) {
      // #204: a recorded chain must be of the file its key names, its files' lines their blobs, and hold on them by the server's own rule.
      const v = read(route, (t) => parseChecked(t, 'recorded chain', SOURCE, checkDemoChain));
      const id = new URLSearchParams(route.split('?', 2)[1]).get('fileId');
      if (v && (v.fileId !== id || fileIdOf(v.path) !== v.fileId || v.files[0]?.fileId !== v.fileId)) problems.push(`${route}: the recorded chain is of ${v.path}, not this file`);
      v?.files.forEach((f) => { if (blobId(f.lines) !== f.blobSha || fileIdOf(f.path) !== f.fileId) problems.push(`${route}: ${f.path}'s lines are not the blob ${f.blobSha}`); });
      const why = v && chainProblem(v.chain, v.files);
      if (why) problems.push(`${route}: the chain doesn't hold on its recorded files (${why})`);
    } else if (path === API.debrisDetail) {
      const v = read(route, (t) => parseChecked(t, 'debris detail', SOURCE, checkDebrisDetail));
      success(route, 'debris detail', v);
      if (v?.ok) same(route, v.head);
    } else if (path === AGENT_API.summary) {
      // #208: a summary has no head of its own; it was recorded at the showcase's (test/fixtures/showcase/build.ts)
      const v = read(route, (t) => parseChecked(t, 'summary', SOURCE, checkSummaryResult));
      success(route, 'summary', v);
      if (v?.ok && v.recorded !== true) problems.push(`${route}: a demo summary must be marked recorded`);
    }
  }
  return problems;
}

/**
 * The routes whose answer is still a placeholder recording (#208). The build refuses to write a site that has
 * any (vite.demo.config.ts), unless `DEMO_PLACEHOLDERS=allow`: the render tests' own build, which is never published.
 */
export function placeholderRoutes(d: Dataset): string[] {
  // The bullets as the page shows them, never the JSON text, so an escaped marker ("\u005bplaceholder]") or
  // a leading space can't slip past, and a real bullet that quotes the marker isn't one (Qodo PR #286 0f7fd610).
  const marked = (text: string): boolean => {
    const bullets = (JSON.parse(text) as { bullets?: unknown } | null)?.bullets;
    return Array.isArray(bullets) && bullets.some((b) => typeof b === 'string' && b.trimStart().startsWith(RECORDING_PLACEHOLDER));
  };
  return Object.keys(d.manifest.routes).filter((route) => route.split('?', 1)[0] === AGENT_API.summary && marked(dataFile(d, d.manifest.routes[route]!)));
}

/** Why a build of `d` mustn't write a site (placeholder recordings), or null. `allow` is `DEMO_PLACEHOLDERS`. */
export function placeholderProblem(d: Dataset, allow: string | undefined): string | null {
  const routes = placeholderRoutes(d);
  if (routes.length === 0 || allow === 'allow') return null;
  return `demo data: ${routes.length} recorded AI ${routes.length === 1 ? 'answer is' : 'answers are'} still placeholders (${routes.join(', ')}); `
    + 'run `npm run demo:record-summaries`, or set DEMO_PLACEHOLDERS=allow for a build that is never published';
}

/** What a built site holds at its top, and in its two folders: the only things a folder the build removes may hold. */
const SITE_ENTRIES = new Set(['index.html', 'assets', 'data', 'favicon.svg', '.nojekyll']);
// assets: the bundle, and the reading font with its licence (vite.config.ts fontLicence; docs/features/readable-fonts.md)
const SITE_FOLDERS: Readonly<Record<string, RegExp>> = {
  assets: /^(?:[\w.-]+\.(?:js|css)|OpenDyslexic-Regular-[\w-]+\.woff2|OpenDyslexic-OFL\.txt)$/, data: /^[\w.-]+\.json$/,
};

/**
 * The real path of `p`: its nearest existing ancestor resolved through every link (realpath), then the rest
 * of `p`, which doesn't exist yet. Throws when an existing part is a link that leads nowhere.
 */
function realPathOf(p: string): string {
  let cur = p;
  const rest: string[] = [];
  while (!lstatSync(cur, { throwIfNoEntry: false })) {
    const up = dirname(cur);
    if (up === cur) break;
    rest.unshift(basename(cur));
    cur = up;
  }
  return join(realpathSync(cur), ...rest);
}

/** Why a folder that exists isn't a site this build may remove, or null: anything but a build's own entries. */
function notASite(dir: string): string | null {
  const stray: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const folder = SITE_FOLDERS[e.name];
    if (!SITE_ENTRIES.has(e.name) || (folder ? !e.isDirectory() : !e.isFile())) { stray.push(e.name); continue; }
    if (!folder) continue;
    for (const f of readdirSync(join(dir, e.name), { withFileTypes: true })) if (!f.isFile() || !folder.test(f.name)) stray.push(`${e.name}/${f.name}`);
  }
  return stray.length ? `DEMO_OUT holds files that aren't a demo site (${stray.slice(0, 3).join(', ')}); empty it or pick another folder` : null;
}

/**
 * The folder a build writes, `DEMO_OUT` or dist/demo, resolved from the checkout. The build removes it
 * before anything else, so it's an allowlist (Qodo PR249 31482891): in the checkout, only a folder under
 * dist/ whose name starts with `demo`; outside it, only one inside the temp folder (the tests'); never a
 * folder holding the checkout or home. The allowlist holds for the real path too, and no part of the path
 * below the checkout or the temp folder may be a link (Qodo PR249 864cf87e), so a link can't point the
 * removal anywhere else. A folder that exists must hold only a build's own output, so a mistyped path
 * never empties someone's work.
 */
export function siteOut(raw: string | undefined): string {
  const out = resolve(ROOT, raw ?? DEMO_DIST);
  const realRoot = realpathSync(ROOT);
  const temps = [...new Set([tmpdir(), realpathSync(tmpdir())])];
  /** Whether `p` may be removed, with `root` the checkout and `tmp` the temp folders, all in the same form. */
  const allowed = (p: string, root: string, tmp: readonly string[]) => {
    const inside = (dir: string) => p.startsWith(dir + sep);
    return p === root || inside(root)
      ? inside(join(root, 'dist')) && /^demo[A-Za-z0-9._-]*$/.test(relative(join(root, 'dist'), p).split(sep)[0]!)
      : tmp.some(inside) && !root.startsWith(p + sep) && !homedir().startsWith(p + sep) && !realpathSync(homedir()).startsWith(p + sep);
  };
  if (!allowed(out, ROOT, temps)) throw new Error(`DEMO_OUT must be dist/demo… in the checkout, or a folder inside the temp folder (got ${relative(ROOT, out) || 'the checkout'})`);
  // The base the path is allowed under (the checkout, or the temp folder it's in): below it, the real path
  // must be the same path, so nothing on the way is a link.
  const base = out.startsWith(ROOT + sep) ? ROOT : temps.find((t) => out.startsWith(t + sep))!;
  let real: string;
  try { real = realPathOf(out); } catch { throw new Error('DEMO_OUT goes through a symlink that leads nowhere'); }
  if (real !== join(realpathSync(base), relative(base, out)) || !allowed(real, realRoot, [realpathSync(tmpdir())])) {
    throw new Error('DEMO_OUT must not go through a symlink: the build removes the folder, so it must be the folder it names');
  }
  const st = lstatSync(out, { throwIfNoEntry: false });
  if (st && !st.isDirectory()) throw new Error('DEMO_OUT must be a folder, not a file or a link');
  const problem = st ? notASite(out) : null;
  if (problem) throw new Error(problem);
  return out;
}

/** One file of a dataset, read only when it's a plain file in the dataset's own folder (no symlink) and JSON. */
export function dataFile(d: Dataset, file: string): string {
  const path = d.extra?.[file] ?? resolve(d.dir, file);
  if (!d.extra?.[file] && !path.startsWith(d.dir + sep)) throw new Error(`demo data: ${file} is outside the dataset`);
  const st = lstatSync(path, { throwIfNoEntry: false });
  if (!st) throw new Error(`demo data: ${file} is missing from ${d.name}`);
  if (!st.isFile()) throw new Error(`demo data: ${file} in ${d.name} is not a plain file`);
  const text = readFileSync(path, 'utf8');
  try { JSON.parse(text); } catch { throw new Error(`demo data: ${file} in ${d.name} is not JSON`); }
  return text;
}

/** The site base: an absolute path with a slash at each end and only plain characters. */
export function siteBase(raw: string | undefined): string {
  const base = raw ?? DEFAULT_BASE;
  if (!/^\/(?:[A-Za-z0-9._-]+\/)*$/.test(base)) throw new Error(`DEMO_BASE must look like /name/ (got ${JSON.stringify(base)})`);
  return base;
}

/**
 * Every file of a built site, as text, with the SHA-256 of its bytes (a pinned binary's contents aren't scanned,
 * bundleHits). Only plain files and folders: a symlink or anything else is refused.
 */
export function siteFiles(dir: string): { path: string; text: string; sha256: string }[] {
  const out: { path: string; text: string; sha256: string }[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) {
        const bytes = readFileSync(p);
        out.push({ path: relative(dir, p).split(sep).join('/'), text: bytes.toString('utf8'), sha256: createHash('sha256').update(bytes).digest('hex') });
      }
      else throw new Error(`the demo site holds ${e.isSymbolicLink() ? 'a symlink' : 'a special file'} (${relative(dir, p)}); it may hold plain files only`);
    }
  };
  walk(dir);
  return out;
}

/** The token-shaped runs that are three.js's own text, which the token rule skips (as visual-proof does). */
export function libraryRuns(): Set<string> {
  const dir = join(ROOT, 'node_modules', 'three', 'build');
  const out = new Set<string>();
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js')).sort()) for (const r of tokenRuns(readFileSync(join(dir, f), 'utf8'))) out.add(r);
  return out;
}

/**
 * The visual-proof bundle scan (AGENTS.md Rule 2) over a built site: absolute paths, this machine's home
 * and checkout, tokens and secrets, agent-log fields. A public site must have none.
 */
export function siteHits(dir: string): Hit[] {
  const literals = [{ name: 'home folder', value: homedir() }, { name: 'checkout path', value: ROOT }].filter((l) => l.value.length > 1);
  const ctx = { literals, library: libraryRuns() };
  const files = siteFiles(dir);
  const place = `the demo build's ${DEMO_DIST}`;
  // bundleHits names the product's folder in each hit's place; this scan is of the demo's
  const raw = bundleHits('demo', files, ctx).map((h) => ({ ...h, where: h.where.replace("build's dist/web", `build's ${DEMO_DIST}`) }));
  if (raw.some((h) => h.where.endsWith('file names'))) return raw; // a hit's place is printed: names first, as bundleHits does
  // Each JSON file also as the page reads it (Qodo PR249 dc9c36d7): its decoded strings, so an escaped
  // `\/Users\/…` is a path, and apart its keys, so an agent-log field is a hit, as visual-proof scans an
  // API answer (servedTexts). Placed by the file's name, which the scan above has passed.
  const parsed = files.filter((f) => f.path.endsWith('.json')).flatMap((f) => servedTexts({ path: f.path, body: f.text })
    .map((t) => ({ where: `${place}/${t.where.replace(/^GET /, '')} (as read)`.replace(' (keys) (as read)', ' (as read) (keys)'), text: t.text })));
  // The data gets no library exemption (Qodo PR249 40218c65): three.js's own text is only ever in the bundle, so a
  // data value that matches a run of it is a token-like string like any other.
  return [...raw, ...privacyHits(parsed, { literals })];
}

/**
 * The site's icon (favicon.svg): a small lit ocean planet with a green continent, whole pixels in the
 * world palette's own colours (art-direction §4), so the tab doesn't ask Pages for a favicon.ico it lacks.
 */
export function faviconSvg(): string {
  const { ocean, land, space } = palette.world;
  const n = 16, r = 6.6, light = [-0.55, 0.6, 0.58].map((v, _, a) => v / Math.hypot(...a));
  const rects: string[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5 - n / 2) / r, dy = (n / 2 - y - 0.5) / r, d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const lit = dx * light[0]! + dy * light[1]! + Math.sqrt(1 - d2) * light[2]!;
      const band = lit > 0.62 ? 2 : lit > 0.12 ? 1 : 0;
      const isLand = (x - 6) ** 2 / 9 + (y - 6) ** 2 / 5 <= 1 || (x - 10) ** 2 / 4 + (y - 11) ** 2 / 2 <= 1;
      const colour = isLand ? [land[1], land[2], land[3]][band]! : [ocean[0], ocean[2], ocean[3]][band]!;
      rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${colour}"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" rx="3" fill="${space}"/>${rects.join('')}</svg>\n`;
}

