// `commet hook install | remove` (R7, design §8), and the two commands the hooks run: `hook event`
// (Claude Code's PostToolUse hook) and `hook refresh` (the git hooks). Install shows exactly what it
// will write and where, and asks; without a terminal it writes only with --yes. Absolute paths (the
// CLI's, the repo's) are written into the hooks but never printed: the plan shows placeholders.
import { lstatSync, mkdirSync, realpathSync, rmdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CommetError, EXIT } from '../core/errors.js';
import { lineHasher } from '../core/hash.js';
import { installText, removeText, shownGroup } from '../hooks/claude-settings.js';
import { eventsFromPayload, placePath } from '../hooks/event.js';
import {
  applyInstall, applyRemove, CHAINED, hookScript, hooksTarget, ownHooksDir, planInstall, planRemove, shellQuote, type HookStep, type RemoveStep,
} from '../hooks/git-hooks.js';
import { coalescedRefresh, refreshKey } from '../hooks/refresh.js';
import { gitRunner, tryGit, type Git } from '../scan/git.js';
import { repoIdOf, worktreePaths } from '../scan/repo.js';
import { appendEvents, dropRecord } from '../state/events.js';
import { tryLock } from '../state/lock.js';
import { readChecked, stateDir, statId, writeAtomic } from '../state/io.js';
import type { HookAnswer } from '../state/start.js';
import { loadOrCreateKey } from '../state/key.js';
import type { Io } from './main.js';
import type { Ask } from './roots.js';

export const HOOK_USAGE = '       commet hook install [--yes] [--git-only | --claude-only]\n'
  + '       commet hook remove [--git-only | --claude-only]\n'
  + '  hook install adds git post-commit/post-merge hooks (refresh the snapshot) and a Claude Code hook in\n'
  + '               .claude/settings.local.json (records edit hashes to .git/commet/events.jsonl); it asks first,\n'
  + '               and without a terminal installs only with --yes (exit 7: not confirmed, nothing written)\n';

const SETTINGS = '.claude/settings.local.json';
/** Largest settings.local.json Commet edits. */
const MAX_SETTINGS_BYTES = 1 << 20;
/** Largest PostToolUse payload read; a bigger one (an edit to a huge file) is a counted drop. */
const MAX_PAYLOAD_BYTES = 32 << 20;

/** Where the hooks run the CLI from: this node and this package's dist/cli.js (overridable for tests). */
export interface HookPaths { node: string; cli: string }
export const defaultPaths = (): HookPaths => ({ node: process.execPath, cli: fileURLToPath(new URL('../cli.js', import.meta.url)) });

interface Parts { git: boolean; claude: boolean; yes: boolean }

function parseFlags(args: string[], allowYes: boolean): Parts | string {
  const o: Parts = { git: true, claude: true, yes: false };
  for (const a of args) {
    if (a === '--yes' && allowYes) o.yes = true;
    else if (a === '--git-only' && o.claude && o.git) o.claude = false;
    else if (a === '--claude-only' && o.claude && o.git) o.git = false;
    else if (a === '--git-only' || a === '--claude-only') return '--git-only and --claude-only can\'t be combined';
    else return `unknown option ${JSON.stringify(a)}`;
  }
  return o;
}

interface Repo { git: Git; commonDir: string; top: string | null }

async function openRepo(cwd: string): Promise<Repo> {
  const git = gitRunner(cwd);
  // One call in a work tree; a bare repo has no top level, so git refuses both and only the common dir is asked again.
  const both = await tryGit(git, ['rev-parse', '--path-format=absolute', '--git-common-dir', '--show-toplevel']);
  const [common, top = ''] = (both ?? await tryGit(git, ['rev-parse', '--path-format=absolute', '--git-common-dir']) ?? '').split('\n');
  if (!common) throw new CommetError('not inside a git repository', EXIT.noRepo);
  return { git, commonDir: realpathSync.native(common), top: top ? realpathSync.native(top) : null };
}

/** The settings file as it stands: its text (null when absent), or why Commet won't touch it. */
/** `id`: the file's identity as read (`statId`; null when absent), checked again before every write or delete. */
interface SettingsFile { file: string; dir: string; text: string | null; mode: number; ignored: boolean; id: string | null }

async function readSettings(repo: Repo): Promise<SettingsFile | { refused: string }> {
  if (repo.top === null) return { refused: 'this repository has no work tree, so there is no .claude/settings.local.json' };
  const dir = join(repo.top, '.claude');
  const file = join(dir, 'settings.local.json');
  const dirSt = lstatSync(dir, { throwIfNoEntry: false });
  if (dirSt && !dirSt.isDirectory()) return { refused: '.claude is not a folder (or is a symlink); Commet won\'t write through it' };
  // One read of the file as checked (AGENTS.md Rule 10, #358): opened without following a link and checked by
  // fstat of that same handle, before the git calls below, so a link swapped in meanwhile is never read through.
  const read = await readChecked(file, MAX_SETTINGS_BYTES);
  if (read === 'link' || read === 'not-file') return { refused: `${SETTINGS} is not a regular file (or is a symlink); Commet won't write through it` };
  if (read === 'too-big') return { refused: `${SETTINGS} is larger than 1 MiB` };
  const git = gitRunner(repo.top);
  if ((await tryGit(git, ['ls-files', '--error-unmatch', '--', SETTINGS])) !== null) {
    return { refused: `${SETTINGS} is committed to this repository; Commet only writes it while it stays local` };
  }
  const ignored = (await tryGit(git, ['check-ignore', '-q', '--', SETTINGS])) !== null;
  return { file, dir, text: read ? read.bytes.toString('utf8') : null, mode: read ? read.mode : 0o600, ignored, id: read ? read.id : null };
}

/**
 * Writes the settings file atomically, keeping its mode. readSettings refused anything at .claude
 * but a real folder; it's checked again here, just before the write, so a folder swapped for a
 * link since is refused rather than written through.
 */
function writeSettings(settings: SettingsFile, text: string): void {
  mkdirSync(settings.dir, { recursive: true, mode: 0o755 });
  checkSettingsDir(settings);
  checkSettingsUnchanged(settings);
  writeAtomic(settings.file, text, settings.mode);
}

/**
 * The file must still be the one the plan read (AGENTS.md Rule 10, Qodo d868dbbe): its text was taken before
 * the plan's git checks, so an edit made since (or a file put in its place, or one made where there was
 * none) would be lost by a write or delete computed from that text. Checked right before each.
 */
function checkSettingsUnchanged(settings: SettingsFile): void {
  const st = lstatSync(settings.file, { bigint: true, throwIfNoEntry: false });
  if ((st ? statId(st) : null) !== settings.id) {
    throw new CommetError(`state error: ${SETTINGS} changed while Commet was planning; nothing was written to it. Run the command again`, EXIT.state);
  }
}

/** .claude must still be the real folder planned, so nothing is written or deleted through a link swapped in since. */
function checkSettingsDir(settings: SettingsFile): void {
  if (!lstatSync(settings.dir).isDirectory() || realpathSync.native(settings.dir) !== settings.dir) {
    throw new CommetError('state error: .claude changed (now a link); nothing was written to it', EXIT.state);
  }
}

const indent = (text: string) => text.replace(/\n$/, '').split('\n').map((l) => `  | ${l}`).join('\n') + '\n';
const confirmed = (answer: string | null) => answer !== null && /^\s*y(es)?\s*$/i.test(answer);

interface InstallPlan {
  refusals: string[];
  /** What will change, one line per file: the plan the user confirms. */
  lines: string[];
  git: { dir: string; steps: HookStep[] } | null;
  /** `update`: the file already holds Commet's hook, with another CLI path. */
  claude: { settings: SettingsFile; text: string; update: boolean } | null;
}

/** What install would write, read fresh from disk (nothing is touched). */
async function planInstallAll(repo: Repo, parts: Parts, paths: HookPaths): Promise<InstallPlan> {
  const plan: InstallPlan = { refusals: [], lines: [], git: null, claude: null };
  if (parts.git) {
    const target = await hooksTarget(repo.git, repo.commonDir);
    if ('refused' in target) plan.refusals.push(`git hooks: ${target.refused}`);
    else {
      const steps = planInstall(target.dir, paths.node, paths.cli);
      for (const s of steps) {
        const where = `${target.label}/${s.hook}`;
        if (s.action === 'conflict') plan.refusals.push(`${where}: ${s.why}`);
        else if (s.action === 'write') plan.lines.push(`${where}: new hook`);
        else if (s.action === 'chain-and-write') plan.lines.push(`${where}: your hook moves to ${s.hook}${CHAINED} and still runs first, its exit code kept`);
        else if (s.action === 'rewrite') plan.lines.push(`${where}: Commet's hook updated (the CLI moved)`);
      }
      const changing = steps.filter((s) => s.action !== 'unchanged');
      if (changing.length > 0) plan.git = { dir: target.dir, steps: changing };
    }
  }
  if (parts.claude) {
    const settings = await readSettings(repo);
    if ('refused' in settings) plan.refusals.push(`Claude Code hook: ${settings.refused}`);
    else {
      const next = installText(settings.text, `${shellQuote(paths.node)} ${shellQuote(paths.cli)}`);
      if ('error' in next) plan.refusals.push(`Claude Code hook: ${SETTINGS} ${next.error}; Commet won't edit it`);
      else if (next.changed) {
        const ours = settings.text === null ? null : removeText(settings.text);
        const update = ours !== null && !('error' in ours);
        plan.lines.push(`${SETTINGS} (this worktree): ${update ? "Commet's PostToolUse hook updated (the CLI moved)"
          : `${settings.text === null ? 'new file with' : 'adds'} one PostToolUse hook`}; every other setting stays`);
        if (!settings.ignored) plan.lines.push(`  note: ${SETTINGS} isn't gitignored; add it to .gitignore so it is never committed`);
        plan.claude = { settings, text: next.text, update };
      }
    }
  }
  return plan;
}

/**
 * Runs `fn` holding the hook lock, so two installs or removes never act on the same hooks at once
 * (a second one could chain Commet's own hook over the user's). It lives with Commet's own state,
 * so nothing of it is left in the hooks or the settings.
 */
async function withHookLock<T>(repo: Repo, fn: () => Promise<T>): Promise<T> {
  const release = tryLock(join(stateDir(repo.commonDir), 'hook.lock'));
  if (!release) throw new CommetError('another `commet hook install` or `remove` is running; nothing was written', EXIT.state);
  try {
    return await fn();
  } finally {
    release();
  }
}

/** What install will write, as shown before it asks: the plan's lines, then the exact hook text. */
function planText(shown: InstallPlan): string {
  let text = `commet hook install will write:\n${shown.lines.map((l) => `  ${l}\n`).join('')}`;
  if (shown.git) {
    text += '\nThe git hook (<node> and <commet> stand for the absolute paths written into it); it refreshes the snapshot\n'
      + 'in the background and never blocks the commit:\n' + indent(hookScript('post-commit', '<node>', '<commet>'));
  }
  if (shown.claude) {
    text += '\nThe Claude Code hook; it records which lines an edit added, as hashes only (never code, prompts or paths\n'
      + 'outside the repo), to <git-common-dir>/commet/events.jsonl:\n' + indent(shownGroup("'<node>' '<commet>'"));
  }
  return text;
}

/**
 * Writes the plan the user confirmed. The files are read again under the lock: what's written is
 * computed from them as they are now (an edit made while the question was open is kept), and only if
 * it's still the plan confirmed.
 */
async function applyConfirmed(repo: Repo, flags: Parts, paths: HookPaths, shown: InstallPlan, io: Io): Promise<number> {
  return withHookLock(repo, async () => {
    const plan = await planInstallAll(repo, flags, paths);
    if (plan.refusals.length > 0 || plan.lines.join('\n') !== shown.lines.join('\n')) {
      io.stderr('commet: the hooks changed while you were asked; nothing was written. Run `commet hook install` again\n');
      return EXIT.state;
    }
    // All or nothing: git hooks already written are undone if the settings can't be.
    const undoGit = plan.git ? applyInstall(plan.git.dir, plan.git.steps) : () => undefined;
    try {
      if (plan.claude) writeSettings(plan.claude.settings, plan.claude.text);
    } catch (e) {
      undoGit();
      throw e;
    }
    return 0;
  });
}

async function install(args: string[], io: Io, paths: HookPaths): Promise<number> {
  const flags = parseFlags(args, true);
  if (typeof flags === 'string') return usage(io, flags);
  const repo = await openRepo(io.cwd);
  const shown = await planInstallAll(repo, flags, paths);
  if (shown.refusals.length > 0) {
    const other = flags.git && flags.claude ? ' (install one part alone with --git-only or --claude-only)' : '';
    io.stderr(`commet: hook install refused, nothing was written${other}:\n${shown.refusals.map((r) => `  ${r}\n`).join('')}`);
    return EXIT.usage;
  }
  if (!shown.git && !shown.claude) {
    io.stdout('commet hooks are already installed; nothing to change\n');
    return 0;
  }
  io.stdout(planText(shown));
  if (!flags.yes) {
    if (!io.ask) {
      io.stderr('commet: not installed: there is no terminal to ask; run `commet hook install --yes` to install without asking\n');
      return EXIT.declined;
    }
    if (!confirmed(await io.ask('Install? [y/N] '))) {
      io.stdout('not installed; nothing was written\n');
      return EXIT.declined;
    }
  }
  const code = await applyConfirmed(repo, flags, paths, shown, io);
  if (code === 0) io.stdout('installed; undo with `commet hook remove`\n');
  return code;
}

const ADD = 'add them with `commet hook install`';
const UNDO = 'undo with `commet hook remove`';

/** One part of the hooks as the guided start sees it, planned alone. */
interface HookPart { name: string; are: string; plan: InstallPlan; state: 'refused' | 'installed' | 'missing' | 'moved' }

function hookPart(name: string, are: string, plan: InstallPlan): HookPart {
  const steps = plan.git?.steps ?? [];
  const state = plan.refusals.length > 0 ? 'refused' : !plan.git && !plan.claude ? 'installed'
    // Every change is Commet's own hook getting the CLI's new path (an npx copy and a checkout differ).
    : (plan.claude?.update ?? true) && steps.every((s) => s.action === 'rewrite') ? 'moved' : 'missing';
  return { name, are, plan, state };
}

const names = (parts: HookPart[]) => parts.map((p) => p.name).join(' and ');
const are = (parts: HookPart[]) => `${names(parts)} ${parts.length === 1 ? parts[0]!.are : 'are'}`;

/** An error's errno code (EACCES), or "an internal error": what the guided start shows of an error that isn't a CommetError, whose text can hold absolute paths. */
export function errorCode(e: unknown): string {
  const code = (e as NodeJS.ErrnoException | null)?.code;
  return typeof code === 'string' && /^[A-Z0-9_]{1,32}$/.test(code) ? code : 'an internal error';
}

/**
 * The guided start's hook step (onboarding O1, #77's consent): one `hooks:` line saying where each
 * part stands, and, only when there is something to install, the question has never been answered
 * and there is someone to ask, the plan and one question. Hooks that point at a commet that moved
 * (an npx copy, then a checkout) are offered the update whenever there is someone to ask. A part
 * refused here (a `core.hooksPath` outside the repo, a committed settings file), or one that can't be
 * read (#381), is said and the other part is still offered. Returns the answer to save; null when
 * nothing was answered. It never fails the start: a refusal, a plan that changed under the question,
 * or a file that can't be read or written is a line, and the map opens all the same.
 */
export async function offerHooks(io: Io, ask: Ask | undefined, saved: HookAnswer | null, paths: HookPaths = defaultPaths()): Promise<HookAnswer | null> {
  const say = (line: string) => io.stdout(`hooks: ${line}\n`);
  try {
    return await hookStep(io, ask, saved, paths, say);
  } catch (e) {
    // A CommetError's message is written for the user; any other error's can hold absolute paths, so only its code is shown.
    if (e instanceof CommetError) say(`not set up: ${e.message}; the map opens without them`);
    else {
      say(`couldn't be checked or set up (${errorCode(e)}); the map opens without them. \`COMMET_DEBUG=1 commet hook install\` shows why`);
      if (io.env['COMMET_DEBUG']) io.stderr(`${e instanceof Error ? e.stack ?? e.message : 'a non-Error value was thrown'}\n`);
    }
    return null;
  }
}

async function hookStep(io: Io, ask: Ask | undefined, saved: HookAnswer | null, paths: HookPaths, say: (line: string) => void): Promise<HookAnswer | null> {
  const repo = await openRepo(io.cwd);
  // Each part is planned alone: one that can't be read (an unreadable settings file) is said, never hides the other (#381).
  const tryPlan = async (parts: Parts): Promise<{ plan: InstallPlan } | { error: unknown }> => {
    try {
      return { plan: await planInstallAll(repo, parts, paths) };
    } catch (error) {
      return { error };
    }
  };
  const [git, claude] = await Promise.all([tryPlan({ git: true, claude: false, yes: false }), tryPlan({ git: false, claude: true, yes: false })]);
  const named = [['the git hooks', 'are', git], ['the Claude Code hook', 'is', claude]] as const;
  // Neither read: offerHooks says it in one line.
  if ('error' in git && 'error' in claude) throw git.error;
  const parts = named.flatMap(([name, are, r]) => 'plan' in r ? [hookPart(name, are, r.plan)] : []);
  const unread = named.flatMap(([name, , r]) => 'error' in r ? [unreadLine(name, r.error, io)] : []);
  const unreadNote = unread.map((u) => `; ${u}`).join('');
  const by = (...states: HookPart['state'][]) => parts.filter((p) => states.includes(p.state));
  const refusals = by('refused').flatMap((p) => p.plan.refusals);
  const usable = by('installed', 'missing', 'moved');
  const notHere = `${refusals.length > 0 ? `; not here: ${refusals.join('; ')}` : ''}${unreadNote}`;
  // An answer covers only the parts it was asked about: with one unread it isn't saved, so that part is
  // offered once it reads, never called declined or removed (#411, Qodo 6c7fc0d8; Rule 8).
  const notSaved = unread.length > 0 ? "; the answer didn't cover every part, so it isn't saved: the next start asks again" : '';
  const answered = (a: HookAnswer): HookAnswer | null => (unread.length > 0 ? null : a);
  if (usable.length === 0) {
    say(`can't be installed here (${refusals.join('; ')})${unreadNote}; the map still follows every commit while it's open`);
    return null;
  }
  const ok = (r: typeof git) => 'plan' in r && r.plan.refusals.length === 0;
  const flags: Parts = { git: ok(git), claude: ok(claude), yes: false };
  const pending = by('missing', 'moved');
  if (pending.length === 0) {
    say(notHere === '' ? `installed; ${UNDO}` : `${are(usable)} installed (${UNDO})${notHere}`);
    return null;
  }
  const shown = await planInstallAll(repo, flags, paths);
  const plan = () => io.stdout(shown.lines.map((l) => `  ${l}\n`).join(''));
  /** Asks until y, n (or Enter) or the end of input; "show" prints the exact hook text first. */
  const question = async (q: string): Promise<boolean | null> => {
    for (;;) {
      const answer = await ask!(q);
      if (answer === null || !/^\s*s(how)?\s*$/i.test(answer)) return answer === null ? null : confirmed(answer);
      io.stdout(planText(shown));
    }
  };
  /** Writes the plan confirmed; false when it changed under the question (said on stderr). */
  const write = async () => (await applyConfirmed(repo, flags, paths, shown, io)) === 0;
  const installed = by('installed');
  const others = `${installed.length > 0 ? `; ${are(installed)} installed` : ''}${notHere}`;

  // Commet's own hooks with the CLI's old path: an update, offered whenever someone can answer.
  if (by('missing').length === 0) {
    const moved = `${are(pending)} installed but still point${pending.length === 1 && pending[0]!.are === 'is' ? 's' : ''} at commet's old path`;
    if (!ask) {
      say(`${moved}; point ${pending.length === 1 && pending[0]!.are === 'is' ? 'it' : 'them'} at this one with \`commet hook install\`${others}`);
      return null;
    }
    io.stdout(`${cap(moved)} (it moved since, e.g. from npx's copy to a checkout). The update would write:\n`);
    plan();
    const yes = await question('Point the hooks at this commet? [y/N/show] ');
    if (yes !== true) {
      say(`still point at commet's old path; update them with \`commet hook install\`${others}`);
      return null;
    }
    if (!(await write())) return null;
    say(`updated to this commet; ${UNDO}${unreadNote}${notSaved}`);
    return answered('yes');
  }

  // Something to install. Asked once: a saved answer is said, never asked again.
  // With a part that couldn't be read, every line names the parts it covers, so "installed" never covers that one.
  const subject = pending.length === usable.length && unread.length === 0 ? '' : `${are(pending)} `;
  const which = unread.length > 0 ? subject : '';
  if (saved !== null || !ask) {
    const why = saved === 'no' ? 'you said no' : saved === 'yes' ? 'changed or removed since you said yes' : 'no terminal to ask';
    say(`${subject}not installed (${why}); ${ADD}${others}`);
    return null;
  }
  io.stdout('Agent hooks keep the map current after each commit and merge, and record which lines your agent\'s edits add,\n'
    + 'as hashes only. They would write:\n');
  plan();
  if (installed.length > 0) io.stdout(`  already installed: ${names(installed)}\n`);
  if (refusals.length > 0) io.stdout(refusals.map((r) => `  not here: ${r}\n`).join(''));
  io.stdout(unread.map((u) => `  ${u}\n`).join(''));
  const yes = await question('Install the agent hooks? [y/N/show] ');
  if (yes !== true) {
    say(`${which}${yes === null ? `not installed (no answer); ${ADD}` : `not installed; ${ADD} any time`}${unreadNote}${yes === null ? '' : notSaved}`);
    return yes === null ? null : answered('no');
  }
  if (!(await write())) return null;
  say(`${which}installed; ${UNDO}${unreadNote}${notSaved}`);
  return answered('yes');
}

/** A hook part whose plan couldn't be read, in one line: a CommetError's own text, else only its code (Rule 2). */
function unreadLine(name: string, e: unknown, io: Io): string {
  if (e instanceof CommetError) return `${name} couldn't be checked: ${e.message}`;
  if (io.env['COMMET_DEBUG']) io.stderr(`${e instanceof Error ? e.stack ?? e.message : 'a non-Error value was thrown'}\n`);
  return `${name} couldn't be checked (${errorCode(e)}; \`COMMET_DEBUG=1 commet hook install\` shows why)`;
}

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

interface RemovePlan { done: string[]; notes: string[]; apply: (() => void)[] }

/** What remove would undo, read fresh from disk: only what carries Commet's marks. */
async function planRemoveAll(repo: Repo, parts: Parts): Promise<RemovePlan> {
  const plan: RemovePlan = { done: [], notes: [], apply: [] };
  if (parts.git) {
    // The hooks dir git uses now, and the default one, in case core.hooksPath changed since install.
    const target = await hooksTarget(repo.git, repo.commonDir);
    const dirs = new Map<string, string>();
    const own = ownHooksDir(repo.commonDir, join(repo.commonDir, 'hooks'));
    if (own) dirs.set(own.dir, own.label);
    if (!('refused' in target)) dirs.set(target.dir, target.label);
    for (const [dir, label] of dirs) {
      const steps: RemoveStep[] = planRemove(dir);
      for (const s of steps) {
        if (s.action === 'restore') plan.done.push(`${label}/${s.hook}: your hook is back as it was`);
        else if (s.action === 'delete') plan.done.push(`${label}/${s.hook}: Commet's hook removed`);
        else if (s.action === 'leave') plan.notes.push(`${label}/${s.hook}: ${s.why}`);
      }
      if (steps.some((s) => s.action === 'restore' || s.action === 'delete')) plan.apply.push(() => applyRemove(dir, steps));
    }
  }
  if (parts.claude) {
    const settings = await readSettings(repo);
    if ('refused' in settings) {
      if (repo.top !== null) plan.notes.push(`${SETTINGS}: left alone: ${settings.refused}`);
    } else if (settings.text !== null) {
      const before = removeText(settings.text);
      if (before !== null && 'error' in before) plan.notes.push(`${SETTINGS}: left alone: it ${before.error}`);
      else if (before !== null) {
        plan.done.push(`${SETTINGS}: Commet's hook taken out; ${before.exact ? 'every other byte of the file is as it was'
          : 'the file was reformatted since install, so it was rewritten with every other setting kept'}`);
        plan.apply.push(() => {
          if (before.text !== null) return writeSettings(settings, before.text);
          checkSettingsDir(settings);
          checkSettingsUnchanged(settings);
          rmSync(settings.file);
          try {
            rmdirSync(settings.dir);
          } catch {
            // Other files live in .claude.
          }
        });
      }
    }
  }
  return plan;
}

async function remove(args: string[], io: Io): Promise<number> {
  const flags = parseFlags(args, false);
  if (typeof flags === 'string') return usage(io, flags);
  const repo = await openRepo(io.cwd);
  // Nothing to undo touches nothing, not even the lock; otherwise the files are read again under it.
  const first = await planRemoveAll(repo, flags);
  const plan = first.apply.length === 0 ? first : await withHookLock(repo, async () => {
    const now = await planRemoveAll(repo, flags);
    for (const step of now.apply) step();
    return now;
  });
  io.stdout(plan.done.length === 0 ? 'no Commet hooks are installed; nothing to remove\n' : `removed:\n${plan.done.map((d) => `  ${d}\n`).join('')}`);
  if (plan.notes.length > 0) io.stdout(plan.notes.map((n) => `  note: ${n}\n`).join(''));
  return 0;
}

/** Reads stdin up to `max` bytes; the rest is drained so the writer never blocks. */
async function readCapped(input: NodeJS.ReadableStream, max: number): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of input) {
    const b = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    size += b.length;
    if (size <= max) chunks.push(b);
  }
  return size <= max ? Buffer.concat(chunks) : null;
}

/**
 * `commet hook event`: records the edit in one Claude Code PostToolUse payload. The repo is the
 * Claude project's (CLAUDE_PROJECT_DIR, where the hook was installed), else the working directory.
 * It never fails the tool call: problems go to stderr with exit 1, which Claude Code doesn't block on.
 */
async function event(io: Io, now: () => number): Promise<number> {
  const raw = io.stdin ? await readCapped(io.stdin, MAX_PAYLOAD_BYTES) : Buffer.alloc(0);
  const repoDir = io.env['CLAUDE_PROJECT_DIR'] || io.cwd;
  const repo = await openRepo(repoDir);
  const git = repo.git;
  const [head, branch, roots, worktrees] = await Promise.all([
    tryGit(git, ['rev-parse', '--verify', '-q', 'HEAD']), tryGit(git, ['symbolic-ref', '-q', '--short', 'HEAD']),
    tryGit(git, ['rev-list', '--max-parents=0', 'HEAD']), tryGit(git, ['worktree', 'list', '--porcelain', '-z']),
  ]);
  const dir = stateDir(repo.commonDir);
  const nowMs = now();
  if (raw === null) {
    appendEvents(dir, [dropRecord('too_large', nowMs)]);
    return 0;
  }
  let payload: unknown;
  try {
    payload = JSON.parse(raw.toString('utf8'));
  } catch {
    payload = undefined;
  }
  // Real paths of every worktree root, deepest first, so a nested worktree claims its own files.
  const realRoots = worktreePaths(worktrees ?? '').flatMap((r) => {
    try {
      return [realpathSync.native(r)];
    } catch {
      return [];
    }
  }).sort((a, b) => b.length - a.length);
  const hash = lineHasher(loadOrCreateKey(dir));
  appendEvents(dir, eventsFromPayload(payload, { place: (abs) => placePath(abs, realRoots), hash, nowMs, repoId: repoIdOf(roots ?? ''),
    branch: branch?.replace(/\n$/, ''), headSha: head?.trim() || undefined }));
  return 0;
}

/** `commet hook refresh`: a coalesced, quiet scan of this worktree (the git hooks run it detached). */
async function refresh(io: Io, scan: (io: Io) => Promise<number>): Promise<number> {
  const repo = await openRepo(io.cwd);
  const quiet: Io = { stdout: () => undefined, stderr: () => undefined, cwd: io.cwd, env: io.env };
  return coalescedRefresh(stateDir(repo.commonDir), refreshKey(repo.top, repo.commonDir), () => scan(quiet));
}

function usage(io: Io, why: string): number {
  io.stderr(`commet: ${why}\n${HOOK_USAGE}`);
  return EXIT.usage;
}

/** Runs `commet hook …`. `scan` runs a scan for `hook refresh`; `paths` and `now` are for tests. */
export async function hookCommand(args: string[], io: Io, scan: (io: Io) => Promise<number>,
  opts: { paths?: HookPaths; now?: () => number } = {}): Promise<number> {
  const [sub, ...rest] = args;
  try {
    if (sub === 'install') return await install(rest, io, opts.paths ?? defaultPaths());
    if (sub === 'remove') return await remove(rest, io);
    if (sub === 'event' && rest.length === 0) return await event(io, opts.now ?? Date.now);
    if (sub === 'refresh' && rest.length === 0) return await refresh(io, scan);
    return usage(io, sub ? `unknown hook command ${JSON.stringify([sub, ...rest].join(' '))}` : 'missing hook command');
  } catch (e) {
    if (e instanceof CommetError) {
      io.stderr(`commet: ${e.message}\n`);
      return e.exitCode;
    }
    // Error text can carry absolute paths (fs errors), so it's shown only on request.
    io.stderr(`commet: internal error${io.env['COMMET_DEBUG'] ? `\n${(e as Error).stack}` : ' (set COMMET_DEBUG=1 for details)'}\n`);
    return EXIT.internal;
  }
}
