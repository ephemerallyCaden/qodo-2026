import { chmodSync, closeSync, constants, fstatSync, ftruncateSync, lstatSync, mkdirSync, openSync, realpathSync, unlinkSync, writeSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { configError, defaults, localConfigFile, machinePaths, readLocalConfig, slugFromRemote, ticksFile, withLocalConfig, type Config } from './config.js';
import type { Exec } from './exec.js';
import { gateCommand } from './gate.js';
import { guarded } from './guard.js';
import { install, setupLabels, uninstall } from './launchd.js';
import { PRIVATE_DIR, redact, RunLog, scrubPaths, type Clock } from './log.js';
import { listProposals, runSweep, summaryLines } from './repeats.js';
import { commetFogReader, gatherMetrics, metricsReport } from './report.js';
import { runTick, type Outcome } from './runner.js';
import { wisdomPreview } from './wisdom-preview.js';

export const USAGE = `usage: agent-runner <command> [options]

commands:
  tick | --once     one tick: take at most one ready-for-agent ticket, then sweep findings (the launchd job runs this)
  sweep             only the findings sweep: record Qodo findings, propose rules for repeats
  install           copy the runner to <git-common-dir>/factory/bin and load the LaunchAgent
  uninstall         unload the LaunchAgent and remove it (run logs stay)
  labels            create or update the agent-* and rule-proposal labels (idempotent)
  wisdom --issue N  read-only: the pre-build Codebase Wisdom check on issue N, printed (no claim, label or post)
  gate --pr <N>     the qodo gate's verdict on PR N's head (exit 0 pass, 1 fail, 2 pending); gate --help
  proposals         the open rule proposals ranked by score, for triage (read-only)
  report --metrics  the factory's flow metrics as a markdown table (read-only gh, Qodo and runner logs)

options:
  --dry-run         print each decision; no labels, comments, worktrees, agent, pushes, PRs,
                    issues or ledger writes (a sweep still reads and calls the judge)
  --issue <N>       with tick --dry-run: preview issue N as if the owner had just labelled it
  --seed-through <N>  with sweep: findings reviewed up to PR N's latest review are history,
                    later ones are new; this sweep proposes nothing
  --max-calls <n>   with sweep: LLM calls allowed (default: 4)
  --repo <path>     any checkout of the repo (default: the current directory)
  --base <branch>   session branch the PR targets (default: session/week1; never main)
  --github <o/r>    GitHub repo (default: from the origin remote)
  --interval <s>    install: seconds between ticks (default: 300)
  --body-file <f>   with wisdom: check this text as the issue's body (e.g. a draft or an earlier revision)
  --at <sha>        with wisdom: read the code at this commit (default: origin/<base>'s head)
  --since <date>    with report: PRs merged and runs claimed on or after this day (YYYY-MM-DD, UTC)
  --out <file>      with report: write the table to this file instead of printing it
  --fog             with report: add the share of this repo's files Commet's fog leaves uncharted
`;

/** lockf's "lock is held" exit code (EX_TEMPFAIL with -t 0). */
const LOCK_BUSY = 75;
const LOCKED_ENV = 'COMMET_FACTORY_LOCKED';
/**
 * Outer cap on a whole locked run, above the sum of the inner timers (the 6 min sandbox self-test,
 * the Codebase Wisdom check's 15 min, npm ci and npm rebuild 10 min each, the agent 90 min, three
 * verifies of up to 50 min and one 40 min retry of a timed-out npm test, two 30 min fix rounds,
 * three 30 min waits, the review notes' 6 min and the disputes' 11 min, then the findings sweep's
 * 20 min and one 5 min call: about 8.6 h; a test pins it). A run killed here is swept to
 * agent-needs-help by the next tick.
 */
export const RUN_CAP_MS = 9 * 60 * 60_000;

export interface CliDeps {
  exec: Exec;
  clock: Clock;
  env: NodeJS.ProcessEnv;
  cwd: string;
  home: string;
  uid: number;
  user: string;
  /** Node binary running this process, and the script it runs (re-run under the lock). */
  node: string;
  script: string;
  print: (text: string) => void;
  printErr: (text: string) => void;
  /** Commet's fog reader for `report --fog`; by default this checkout's build of src/state's `readFog`. */
  readFog?: (repoDir: string) => Promise<unknown>;
}

interface Args {
  command: string;
  dryRun: boolean;
  issue: number | null;
  repo: string | null;
  base: string | null;
  github: string | null;
  interval: number;
  seedThrough: number | null;
  maxCalls: number | null;
  bodyFile: string | null;
  at: string | null;
  metrics: boolean;
  since: number | null;
  out: string | null;
  fog: boolean;
}

function parse(argv: readonly string[]): Args | string {
  const a: Args = {
    command: '', dryRun: false, issue: null, repo: null, base: null, github: null, interval: 300, seedThrough: null, maxCalls: null, bodyFile: null, at: null,
    metrics: false, since: null, out: null, fog: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i]!;
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${x} needs a value`);
      return v;
    };
    try {
      if (x === '--dry-run') a.dryRun = true;
      else if (x === '--once') a.command ||= 'tick';
      else if (x === '--issue') {
        a.issue = Number(value());
        if (!Number.isInteger(a.issue) || a.issue < 1) return '--issue takes an issue number';
      } else if (x === '--seed-through') {
        a.seedThrough = Number(value());
        if (!Number.isInteger(a.seedThrough) || a.seedThrough < 1) return '--seed-through takes a PR number';
      } else if (x === '--max-calls') {
        a.maxCalls = Number(value());
        if (!Number.isInteger(a.maxCalls) || a.maxCalls < 0) return '--max-calls takes a whole number';
      } else if (x === '--body-file') a.bodyFile = value();
      else if (x === '--at') {
        a.at = value();
        if (!/^[0-9a-f]{40}$/.test(a.at)) return '--at takes a full commit SHA';
      } else if (x === '--since') {
        const v = value();
        a.since = /^\d{4}-\d{2}-\d{2}$/.test(v) ? Date.parse(`${v}T00:00:00Z`) : NaN;
        if (!Number.isFinite(a.since)) return '--since takes a day, YYYY-MM-DD';
      } else if (x === '--metrics') a.metrics = true;
      else if (x === '--fog') a.fog = true;
      else if (x === '--out') a.out = value();
      else if (x === '--repo') a.repo = value();
      else if (x === '--base') a.base = value();
      else if (x === '--github') a.github = value();
      else if (x === '--interval') {
        a.interval = Number(value());
        if (!Number.isInteger(a.interval) || a.interval < 60) return '--interval takes whole seconds, at least 60';
      } else if (!x.startsWith('-') && !a.command) a.command = x;
      else return `unknown argument ${JSON.stringify(x)}`;
    } catch (e) {
      return (e as Error).message;
    }
  }
  return a;
}

async function resolveConfig(a: Args, d: CliDeps, exec: Exec): Promise<Config | string> {
  const start = resolve(d.cwd, a.repo ?? '.');
  const git = (args: string[]) => exec('git', args, { cwd: start, timeoutMs: 30_000, env: d.env });
  const common = await git(['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (common.code !== 0) return `${a.repo ? '--repo' : 'the current directory'} is not inside a git checkout`;
  const commonDir = common.stdout.trim();
  if (basename(commonDir) !== '.git') return 'the git common dir is not a .git directory (a bare repo?)';
  let slug = a.github;
  if (!slug) {
    const url = await git(['remote', 'get-url', 'origin']);
    slug = url.code === 0 ? slugFromRemote(url.stdout) : null;
    if (!slug) return 'origin is not a GitHub remote; pass --github <owner/repo>';
  }
  let cfg = defaults(d.home, dirname(commonDir), commonDir, slug);
  if (a.base) cfg.base = a.base;
  cfg.dryRun = a.dryRun;
  cfg.previewIssue = a.command === 'wisdom' ? null : a.issue;
  // This machine's own values. Uninstall and labels never need them, so a broken file can't block either.
  if (!LOCAL_FREE.includes(a.command)) {
    const local = readLocalConfig(localConfigFile(cfg));
    if (typeof local === 'string') return `the local config ${redact(localConfigFile(cfg), machinePaths(cfg))} ${local}`;
    if (local) cfg = withLocalConfig(cfg, local);
  }
  return configError(cfg) ?? cfg;
}

/** Commands that run without the local config. */
const LOCAL_FREE = ['uninstall', 'labels', 'proposals', 'report'];

/** Options that mean something to one command only. */
const OPTION_COMMANDS: [string, string, (a: Args) => boolean][] = [
  ['--issue', 'tick|wisdom', (a) => a.issue !== null],
  ['--seed-through', 'sweep', (a) => a.seedThrough !== null],
  ['--max-calls', 'sweep', (a) => a.maxCalls !== null],
  ['--body-file', 'wisdom', (a) => a.bodyFile !== null],
  ['--at', 'wisdom', (a) => a.at !== null],
  ['--metrics', 'report', (a) => a.metrics],
  ['--since', 'report', (a) => a.since !== null],
  ['--out', 'report', (a) => a.out !== null],
  ['--fog', 'report', (a) => a.fog],
];

const exitCode = (o: Outcome) => (o.state === 'error' || o.state === 'preflight-failed' ? 1 : 0);

export async function main(argv: readonly string[], raw: CliDeps): Promise<number> {
  // No absolute machine paths in anything the CLI prints (AGENTS.md Rule 2): HOME shows as ~,
  // and the repo as . once it's known.
  let paths: [string, string][] = [[raw.home, '~']];
  const clean = (t: string) => scrubPaths(redact(t, paths));
  const d: CliDeps = { ...raw, print: (t) => raw.print(clean(t)), printErr: (t) => raw.printErr(clean(t)) };
  // The qodo gate has its own options and reads only Qodo and GitHub: no lock, no local config.
  if (argv[0] === 'gate') return gateCommand(argv.slice(1), d);
  const a = parse(argv);
  if (typeof a === 'string') {
    d.printErr(`agent-runner: ${a}\n${USAGE}`);
    return 2;
  }
  if (!a.command || a.command === 'help') {
    (a.command ? d.print : d.printErr)(USAGE);
    return a.command ? 0 : 2;
  }
  if (!['tick', 'sweep', 'install', 'uninstall', 'labels', 'wisdom', 'proposals', 'report'].includes(a.command)) {
    d.printErr(`agent-runner: unknown command ${JSON.stringify(a.command)}\n${USAGE}`);
    return 2;
  }
  const misplaced = OPTION_COMMANDS.find(([, commands, set]) => set(a) && !commands.split('|').includes(a.command));
  if (misplaced) {
    d.printErr(`agent-runner: ${misplaced[0]} only works with ${misplaced[1].replace('|', ' or ')}\n${USAGE}`);
    return 2;
  }
  if (a.command === 'report' && !a.metrics) {
    d.printErr(`agent-runner: report needs --metrics\n${USAGE}`);
    return 2;
  }
  // The same runtime guardrails as a tick (R8); runTick applies its own.
  const exec = guarded(d.exec);
  const cfg = await resolveConfig(a, d, exec);
  if (typeof cfg === 'string') {
    d.printErr(`agent-runner: ${cfg}\n`);
    return 2;
  }
  paths = machinePaths(cfg);
  const inst = { exec, print: d.print, printErr: d.printErr, uid: d.uid, user: d.user, node: d.node, distDir: dirname(d.script) };
  if (a.command === 'install') return install(cfg, inst, a.interval);
  if (a.command === 'uninstall') return uninstall(cfg, inst);
  if (a.command === 'labels') return setupLabels(cfg, inst);
  if (a.command === 'wisdom') {
    if (a.issue === null) {
      d.printErr(`agent-runner: wisdom needs --issue <N>\n${USAGE}`);
      return 2;
    }
    return wisdomPreview(cfg, { issue: a.issue, bodyFile: a.bodyFile === null ? null : resolve(d.cwd, a.bodyFile), at: a.at },
      { exec, clock: d.clock, env: d.env, print: d.print, printErr: d.printErr });
  }
  // Read-only: no lock, no state written.
  if (a.command === 'proposals') return proposals(cfg, d);
  if (a.command === 'report') return report(cfg, d, a);

  // One run at a time (R1): re-run this tick or sweep under lockf, which the kernel releases if we crash.
  if (!cfg.dryRun && d.env[LOCKED_ENV] !== '1') {
    mkdirSync(cfg.stateDir, PRIVATE_DIR);
    chmodSync(cfg.stateDir, PRIVATE_DIR.mode);
    const res = await d.exec('/usr/bin/lockf', ['-s', '-t', '0', join(cfg.stateDir, 'lock'), d.node, d.script, ...argv],
      { inherit: true, timeoutMs: RUN_CAP_MS, env: { ...d.env, [LOCKED_ENV]: '1' } });
    if (res.code === LOCK_BUSY) {
      new RunLog(ticksFile(cfg), d.clock, d.print, machinePaths(cfg)).event('busy', { lock: 'held by another tick', command: a.command });
      return a.command === 'sweep' ? 1 : 0;
    }
    return res.code ?? 1;
  }
  const deps = { exec: d.exec, clock: d.clock, env: d.env, print: d.print };
  if (a.command === 'sweep') {
    if (a.maxCalls !== null) cfg.sweepMaxCalls = a.maxCalls;
    const s = await runSweep(cfg, deps, { seedThrough: a.seedThrough });
    d.print(summaryLines(s).join('\n') + '\n');
    return s.state === 'ok' ? 0 : 1;
  }
  const outcome = await runTick(cfg, deps);
  // After the ticket work, each tick sweeps findings for repeats (repeat-findings R3). The sweep
  // logs its own outcome and never changes the tick's. `sweep --dry-run` previews it.
  if (!cfg.dryRun) await runSweep(cfg, deps, { seedThrough: null });
  return exitCode(outcome);
}

async function proposals(cfg: Config, d: CliDeps): Promise<number> {
  const r = await listProposals(cfg, { exec: d.exec, clock: d.clock, env: d.env, print: d.print });
  if (!r.ok) {
    d.printErr(`agent-runner: ${r.reason}\n`);
    return 1;
  }
  d.print(r.text);
  return 0;
}

/** Whether `p` is `dir` or inside it. */
const within = (dir: string, p: string) => !relative(dir, p).startsWith('..') && !isAbsolute(relative(dir, p));

/**
 * Where `--out` may write, or why not: never into the git dir, where Commet's state and the
 * runner's live, also through a symlinked parent folder or a symlink at the file itself.
 */
function outTarget(out: string, commonDir: string): string | { refused: string } {
  const gitDir = realpathSync(commonDir);
  if (within(commonDir, out) || within(gitDir, out)) return { refused: '--out must be outside the git dir' };
  let parent: string;
  try {
    parent = realpathSync(dirname(out));
  } catch {
    return { refused: "--out's folder doesn't exist" };
  }
  const target = join(parent, basename(out));
  if (within(gitDir, target)) return { refused: '--out must be outside the git dir' };
  try {
    if (lstatSync(target).isSymbolicLink()) return { refused: '--out must not be a symlink' };
  } catch {
    // Not there yet: it is created.
  }
  return target;
}

/**
 * `--out`, opened before the metrics are gathered and written through that descriptor, so a
 * folder swapped for a symlink during the wait can't redirect the write (Qodo PR #391 0c2f7290).
 * Not truncated until the text is ready; its identity is checked right after the open.
 */
function openOut(out: string, commonDir: string): { fd: number; path: string; created: boolean } | { refused: string; code: number } {
  const target = outTarget(out, commonDir);
  if (typeof target !== 'string') return { ...target, code: 2 };
  let existed = true;
  try {
    lstatSync(target);
  } catch {
    existed = false;
  }
  let fd: number;
  try {
    fd = openSync(target, constants.O_WRONLY | constants.O_CREAT | constants.O_NOFOLLOW, 0o644);
  } catch (e) {
    return { refused: `can't write the --out file (${(e as NodeJS.ErrnoException).code ?? 'error'})`, code: 1 };
  }
  // The check and the open were one step apart: the file opened must be the one checked, still outside the git dir.
  const again = outTarget(out, commonDir);
  const same = typeof again === 'string' && again === target && (() => {
    const a = fstatSync(fd);
    const b = lstatSync(target);
    return a.dev === b.dev && a.ino === b.ino;
  })();
  if (!same) {
    closeSync(fd);
    return { refused: '--out moved while it was opened; nothing was written', code: 2 };
  }
  return { fd, path: target, created: !existed };
}

async function report(cfg: Config, d: CliDeps, a: Args): Promise<number> {
  let out: { fd: number; path: string; created: boolean } | null = null;
  if (a.out !== null) {
    const t = openOut(resolve(d.cwd, a.out), dirname(cfg.stateDir));
    if ('refused' in t) {
      d.printErr(`agent-runner: ${t.refused}\n`);
      return t.code;
    }
    out = t;
  }
  try {
    // Only code already trusted is loaded (Qodo PR #391 b78a2eb1): the checkout this factory runs
    // from, or, for the runner installed in this repo's git dir, the main checkout it serves, which
    // no agent sandbox can write (factory/sandbox.ts). Never the --repo or cwd checkout's own build.
    const installed = within(join(cfg.stateDir, 'bin'), d.script);
    const checkouts = [resolve(dirname(d.script), '../..'), ...(installed ? [cfg.repoDir] : [])];
    const readFog = d.readFog ?? commetFogReader(checkouts);
    let text: string;
    try {
      text = metricsReport(await gatherMetrics(cfg, { exec: d.exec, clock: d.clock, env: d.env, progress: d.printErr, ...(readFog ? { readFog: () => readFog(cfg.repoDir) } : {}) },
        { sinceMs: a.since, fog: a.fog }));
    } catch (e) {
      d.printErr(`agent-runner: ${(e as Error).message}\n`);
      // Nothing to write: a file this run created is removed, if it is still the one it opened.
      if (out?.created) removeIfSame(out);
      return 1;
    }
    if (out === null) {
      d.print(text);
      return 0;
    }
    try {
      ftruncateSync(out.fd, 0);
      writeSync(out.fd, scrubPaths(redact(text, machinePaths(cfg))), 0);
    } catch (e) {
      d.printErr(`agent-runner: can't write the --out file (${(e as NodeJS.ErrnoException).code ?? 'error'})\n`);
      return 1;
    }
    // No absolute path in output (AGENTS.md Rule 2): relative to here, or just its name.
    const shown = relative(d.cwd, out.path);
    d.print(`wrote the metrics to ${shown.startsWith('..') || isAbsolute(shown) ? basename(out.path) : shown}\n`);
    return 0;
  } finally {
    if (out) closeSync(out.fd);
  }
}

/** Removes an --out file this run created and left empty, only while its path still names that file. */
function removeIfSame(out: { fd: number; path: string }): void {
  try {
    const a = fstatSync(out.fd);
    const b = lstatSync(out.path);
    if (a.dev === b.dev && a.ino === b.ino && a.size === 0) unlinkSync(out.path);
  } catch {
    // Gone or moved: left alone.
  }
}
