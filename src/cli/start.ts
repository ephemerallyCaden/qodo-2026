// `commet` with no command (onboarding O1–O3): the guided start. It checks the repo, scans (asking
// for the content roots once, #71), offers the agent hooks (#77's consent) and the AI opt-in, then
// opens the map on the hardened local server (R14, `commet open` unchanged). Every answer is saved,
// so the next run only scans and opens. --yes takes every default, as Enter would; without a
// terminal nothing is asked, and each step's line says what applied and how to change it. Every
// failure says what to do next. Output names no absolute path (Rule 2).
import { realpathSync } from 'node:fs';
import { CommetError, EXIT } from '../core/errors.js';
import { printable } from '../core/summary.js';
import { gitRunner, tryGit } from '../scan/git.js';
import { stateDir } from '../state/io.js';
import { readStartAnswers, saveStartAnswers, type StartAnswers } from '../state/start.js';
import { errorCode, offerHooks, type HookPaths } from './hook.js';
import { failure, parseScanArgs, publishScan, saveQodoCache, START_USAGE, type Io, type Published, type ScanArgs } from './main.js';
import { parseOpenArgs, runOpen, type OpenControl } from './open.js';
import type { Ask } from './roots.js';
import { offerAi } from './start-ai.js';

/** Test seams: what `commet open` gets, and the CLI the hooks would run. */
export interface StartControl { open?: OpenControl; hookPaths?: HookPaths }

interface StartArgs { yes: boolean; scan: ScanArgs; open: string[] }

/** The start's own options (--yes, and `commet open`'s), the rest being the scan's; each part is checked by its own parser. */
function parseStartArgs(argv: string[]): StartArgs | string {
  let yes = false;
  const open: string[] = [];
  const scan: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === '--yes') yes = true;
    else if (a === '--no-open') open.push(a);
    else if (a === '--port') open.push(a, argv[++i] ?? '');
    else if (a === '--out') return '--out is for `commet scan`: the guided start opens the scan it writes to .git/commet';
    else if ((a === '--window' || a === '--root') && i + 1 < argv.length) scan.push(a, argv[++i]!);
    else scan.push(a);
  }
  const opened = parseOpenArgs(open);
  if (typeof opened === 'string') return opened;
  const scanned = parseScanArgs(scan);
  if (typeof scanned === 'string') return scanned;
  return { yes, scan: scanned, open };
}

/** --yes: every question takes its default, as Enter would, and the output shows each one. */
const takeDefaults = (out: (text: string) => void): Ask => (question) => {
  out(`${question}(--yes: the default)\n`);
  return Promise.resolve('');
};

/**
 * O1/O3: a repo Commet can scan, or a CommetError saying what to do (the exit codes `commet scan`
 * uses: 4 not a repo or no commits, 3 shallow). Nothing is written before this passes.
 */
async function checkRepo(cwd: string): Promise<{ commonDir: string; where: string }> {
  const git = gitRunner(cwd);
  const common = await tryGit(git, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (common === null) {
    if ((await tryGit(git, ['--version'])) === null) {
      throw new CommetError("git couldn't be run.\n  Install git (and put it on PATH), then run `commet` again.", EXIT.noRepo);
    }
    throw new CommetError('not inside a git repository.\n  Run `commet` inside a git clone: cd into one (or `git clone` one), then run it again.', EXIT.noRepo);
  }
  const head = await tryGit(git, ['rev-parse', '--verify', '-q', 'HEAD^{commit}']);
  if (head === null) {
    throw new CommetError('this repository has no commits yet (no HEAD).\n  Commit something first (`git add`, then `git commit`), then run `commet` again.', EXIT.noRepo);
  }
  if ((await tryGit(git, ['rev-parse', '--is-shallow-repository']))?.trim() === 'true') {
    throw new CommetError('this is a shallow clone, so its history is incomplete.\n  Run `git fetch --unshallow`, then run `commet` again. Commet never fetches.', EXIT.shallow);
  }
  const branch = (await tryGit(git, ['symbolic-ref', '-q', '--short', 'HEAD']))?.replace(/\n$/, '');
  return { commonDir: realpathSync.native(common.replace(/\n$/, '')), where: `${branch ? printable(branch) : 'a detached HEAD'} at ${head.slice(0, 7)}` };
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The scan in one line; `commet scan` prints the whole summary. */
function scanLine({ snapshot: s, layout }: Published): string {
  return `Scanned ${count(s.files.length, 'file')} and ${count(s.commits.length, 'commit')}: ${count(layout.planets.length, 'planet')}, `
    + `${count(s.sessions.length, 'agent session')} (the full summary: \`commet scan\`).`;
}

/** Saves the answers; one that can't be (a full disk, a read-only state dir) is a line, never stops the map opening (#380). */
function saveAnswers(dir: string, answers: StartAnswers, say: (line: string) => void): void {
  try {
    saveStartAnswers(dir, answers);
  } catch (e) {
    // A CommetError's message is written for the user; any other error's can hold absolute paths, so only its code is shown.
    say(`hooks: your answer couldn't be saved (${e instanceof CommetError ? e.message : errorCode(e)}), so the next start asks again; the map opens all the same`);
  }
}

/** Runs the guided start and returns its exit code once the map's server has stopped (or a step failed). */
export async function runStart(argv: string[], io: Io, ctl: StartControl = {}): Promise<number> {
  const args = parseStartArgs(argv);
  if (typeof args === 'string') {
    io.stderr(`commet: ${args}\n${START_USAGE}`);
    return EXIT.usage;
  }
  const say = (line: string) => io.stdout(`${line}\n`);
  try {
    const repo = await checkRepo(io.cwd);
    const dir = stateDir(repo.commonDir);
    // Read first, so a damaged answers file stops the start before anything is asked.
    const answers = await readStartAnswers(dir);
    const ask = args.yes ? takeDefaults(io.stdout) : io.ask;
    say("Commet maps this repo from its local git history and your agents' session logs; nothing leaves this machine.");
    if (!ask) say('No terminal, so nothing is asked: the defaults apply, and each line says how to change them.');
    say(`Scanning ${repo.where} (the last ${count(args.scan.window, 'month')})…`);
    const scanned = await publishScan(args.scan, { ...io, ask });
    if (scanned.qodoCache !== null && !saveQodoCache(scanned.commonDir, scanned.qodoCache)) {
      say('qodo findings cache could not be written; a scan without --with-qodo will not see these counts');
    }
    say(scanLine(scanned));
    const hooks = await offerHooks(io, ask, answers.hooks, ctl.hookPaths);
    if (hooks !== null && hooks !== answers.hooks) saveAnswers(dir, { ...answers, hooks }, say);
    // Only a real terminal is asked: --yes never turns AI on, and records nothing (#202).
    await offerAi({ dir, ask: args.yes ? undefined : io.ask, say });
    say('Your repo is a star system now: opening the map…');
  } catch (e) {
    return failure(e, io);
  }
  // Its own errors (a port in use: exit 6) say what to do; a browser that won't open leaves the printed URL.
  return runOpen(args.open, io, ctl.open);
}
