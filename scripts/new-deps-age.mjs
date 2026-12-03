#!/usr/bin/env node
// The supply-chain gate's age check (.github/workflows/supply-chain.yml). Every package version a PR adds to
// package-lock.json, or moves to, must have been on the npm registry for at least 7 days: most malicious
// versions are caught and pulled within days, and a package name an agent made up isn't there at all. A lookup
// that fails or reads oddly fails the check, never passes it (AGENTS.md Rule 1).
//
//   node scripts/new-deps-age.mjs --base <git rev> [--head <git rev>] [--lockfile package-lock.json]   (from the repo root)
//   node scripts/new-deps-age.mjs --base-lockfile <file> [--lockfile <file>]
//
// With --head, both lockfiles are read from git, so the PR's files are only ever data; without it, the head
// lockfile is the file on disk.
// Prints a Markdown report to stdout: every new package version with its age, and the removed ones.
// Exit 0: every new version is old enough. 1: one is too new or couldn't be checked, or a lockfile couldn't
// be read. 2: usage. `check` is exported for test/new-deps-age.test.ts (types in new-deps-age.d.mts).
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

export const MIN_AGE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const REGISTRY = 'https://registry.npmjs.org/';
// Checked before a name or version reaches npm's argv: the lockfile is the PR's own input.
const NAME = /^(?:@[a-z0-9][\w.~-]*\/)?[a-z0-9][\w.~-]*$/i;
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9a-z.-]+)?(?:\+[0-9a-z.-]+)?$/i;
const USAGE = 'usage: new-deps-age.mjs (--base <git rev> [--head <git rev>] | --base-lockfile <file>) [--lockfile <file>]';

const byCodepoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Every installed package of an npm v2/v3 lockfile as `name@version` → {name, version}. Throws if unreadable. */
function packagesOf(text, label) {
  let lock;
  try {
    lock = JSON.parse(text);
  } catch (e) {
    throw new Error(`${label} is not JSON (${e.message})`);
  }
  if (!lock || typeof lock !== 'object' || ![2, 3].includes(lock.lockfileVersion) || !lock.packages || typeof lock.packages !== 'object') {
    throw new Error(`${label} is not an npm v2 or v3 lockfile with a "packages" map`);
  }
  const out = new Map();
  for (const [key, entry] of Object.entries(lock.packages)) {
    const at = key.lastIndexOf('node_modules/');
    // The root project ("") and workspace folders are the repo's own code, never downloaded.
    if (at < 0) continue;
    if (!entry || typeof entry !== 'object') throw new Error(`${label}: entry ${JSON.stringify(key)} is not an object`);
    // A link points at a local folder, which is the repo's own code too.
    if (entry.link === true) continue;
    // An alias (`"x": "npm:real@1.0.0"`) installs under its alias; `name` holds the real package.
    const name = typeof entry.name === 'string' ? entry.name : key.slice(at + 'node_modules/'.length);
    const version = String(entry.version);
    out.set(`${name}@${version}`, { name, version });
  }
  return out;
}

/** The new and removed package versions between two lockfile texts; `baseText` null means no lockfile at the base. */
function changes(baseText, headText) {
  const base = baseText === null ? new Map() : packagesOf(baseText, 'the base lockfile');
  const head = packagesOf(headText, 'the lockfile');
  const sorted = (m, keep) => [...m].filter(([spec]) => keep(spec)).sort(([a], [b]) => byCodepoint(a, b)).map(([, p]) => p);
  const added = sorted(head, (spec) => !base.has(spec)).map((p) => ({
    ...p,
    was: [...base.values()].filter((b) => b.name === p.name).map((b) => b.version).sort(byCodepoint),
  }));
  return { added, removed: sorted(base, (spec) => !head.has(spec)) };
}

/** npm's reason for a failed call, without its `npm error` prefixes. */
function npmReason(e) {
  const lines = String(e.stderr ?? '').split('\n').map((l) => l.replace(/^npm (?:error|ERR!)\s*/, '').trim());
  return lines.find((l) => l && !l.startsWith('code ')) ?? e.message;
}

/** When `name@version` was published, from the public registry: {published} or {error}. */
function publishedAt(name, version) {
  let out;
  try {
    // Run outside the repo, so a project .npmrc can't send the lookup to another registry.
    out = execFileSync('npm', ['view', `--registry=${REGISTRY}`, '--json', '--', `${name}@${version}`, 'time'], {
      cwd: tmpdir(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000, maxBuffer: 64 * 1024 * 1024,
    });
  } catch (e) {
    return { error: `npm view failed: ${npmReason(e)}` };
  }
  let time;
  try {
    time = JSON.parse(out);
  } catch {
    return { error: 'npm view printed no publish times' };
  }
  const iso = time && typeof time === 'object' && !Array.isArray(time) ? time[version] : undefined;
  const ms = typeof iso === 'string' ? Date.parse(iso) : NaN;
  return Number.isFinite(ms) ? { published: iso, ms } : { error: `no publish time for ${version}` };
}

/** One Markdown table cell: no pipes, markup or line breaks from the lockfile or npm. */
const cell = (s) => String(s).replace(/[\r\n\t]+/g, ' ').replace(/[|<>`*_[\]\\]/g, (c) => `\\${c}`).slice(0, 200);

/**
 * The report on a change to the lockfile named `lockfile` at time `now` (ms): {ok, report}. `lookup(name, version)`
 * answers {published, ms} or {error}; the registry by default.
 */
export function check(baseText, headText, now, lookup = publishedAt, lockfile = 'package-lock.json') {
  const { added, removed } = changes(baseText, headText);
  const rows = added.map((p) => {
    const at = NAME.test(p.name) && VERSION.test(p.version) ? lookup(p.name, p.version) : { error: 'not a valid package name and version' };
    const change = p.was.length > 0 ? `base had ${p.was.join(', ')}` : 'new package';
    if (at.error) return { ...p, change, published: '—', age: '—', ok: false, result: `**fail**: ${cell(at.error)}` };
    const days = (now - at.ms) / DAY_MS;
    const ok = days >= MIN_AGE_DAYS;
    // Floored, so a 6.99-day-old version never reads as 7.0 next to its failure.
    const age = `${(Math.floor(days * 10) / 10).toFixed(1)} days`;
    return { ...p, change, published: at.published, age, ok, result: ok ? 'ok' : `**fail**: under ${MIN_AGE_DAYS} days old` };
  });
  const lines = [`### New package versions: ${cell(lockfile)}`, ''];
  if (rows.length === 0) lines.push(`No new or changed package versions in ${cell(lockfile)}.`);
  else {
    lines.push(`Each new or changed version needs at least ${MIN_AGE_DAYS} days on ${REGISTRY}.`, '',
      '| Package | Version | Change | Published | Age | Result |', '|---|---|---|---|---|---|',
      ...rows.map((r) => `| ${cell(r.name)} | ${cell(r.version)} | ${cell(r.change)} | ${cell(r.published)} | ${r.age} | ${r.result} |`));
  }
  if (removed.length > 0) lines.push('', `Removed (not checked): ${removed.map((p) => cell(`${p.name}@${p.version}`)).join(', ')}`);
  const failed = rows.filter((r) => !r.ok).length;
  if (failed > 0) lines.push('', `**Failed:** ${failed} of ${rows.length} new package version(s) are under ${MIN_AGE_DAYS} days old or couldn't be checked.`);
  else if (rows.length > 0) lines.push('', `Passed: ${rows.length} new package version(s), all at least ${MIN_AGE_DAYS} days old.`);
  return { ok: failed === 0, report: lines.join('\n') };
}

/** The lockfile at a git revision, or null when it has none there. Run from the repo root. */
function lockAt(rev, path, role) {
  if (rev.startsWith('-')) throw new Error(`not a git revision: ${rev}`);
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
  try {
    git('rev-parse', '--verify', '--quiet', `${rev}^{commit}`);
  } catch {
    throw new Error(`can't read the ${role} revision ${rev}`);
  }
  if (git('ls-tree', '--name-only', rev, '--', path) === '') return null;
  return git('show', `${rev}:./${path}`);
}

function parseArgs(argv) {
  const opts = { lockfile: 'package-lock.json' };
  const names = { '--base': 'base', '--head': 'head', '--base-lockfile': 'baseLockfile', '--lockfile': 'lockfile' };
  for (let i = 0; i < argv.length; i += 2) {
    const key = names[argv[i]];
    if (!key || argv[i + 1] === undefined) return undefined;
    opts[key] = argv[i + 1];
  }
  if ((opts.base === undefined) === (opts.baseLockfile === undefined)) return undefined;
  return opts.head !== undefined && opts.base === undefined ? undefined : opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts) {
    process.stderr.write(`${USAGE}\n`);
    return 2;
  }
  const now = Date.now();
  let result;
  try {
    const baseText = opts.base !== undefined ? lockAt(opts.base, opts.lockfile, 'base') : readFileSync(opts.baseLockfile, 'utf8');
    const headText = opts.head !== undefined ? lockAt(opts.head, opts.lockfile, 'head') : readFileSync(opts.lockfile, 'utf8');
    if (headText === null) throw new Error(`${opts.lockfile} isn't in the head revision ${opts.head}`);
    result = check(baseText, headText, now, publishedAt, opts.lockfile);
  } catch (e) {
    result = { ok: false, report: `### New package versions: ${cell(opts.lockfile)}\n\n**Failed:** ${cell(e.message)}` };
  }
  process.stdout.write(`${result.report}\n\n`);
  return result.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) process.exitCode = main();
