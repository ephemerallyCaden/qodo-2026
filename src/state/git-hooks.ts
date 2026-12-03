// Commet's git hooks (R7, design §8): post-commit and post-merge refresh the snapshot in the
// background. An existing hook is chained, never replaced: it's renamed to `<hook>.commet-chained`
// and run first, and its exit code is the hook's. `remove` renames it back, so its bytes and mode
// come back exactly. Hooks are only written inside this repo's git dir (see hooksTarget). It writes
// under git's dir, so it lives with the other state writers (AGENTS.md Rule 10).
import { chmodSync, closeSync, fstatSync, linkSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { CommetError, EXIT } from '../core/errors.js';
import { tryGit, type Git } from '../scan/git.js';

export const GIT_HOOKS = ['post-commit', 'post-merge'] as const;
export type GitHookName = (typeof GIT_HOOKS)[number];
export const CHAINED = '.commet-chained';
/** The second line of every hook Commet writes: how install and remove recognise their own. */
export const HOOK_MARK = '# commet-hook 1: added by `commet hook install`; `commet hook remove` puts back the hook it replaced.';
/** Largest hook file read to look for HOOK_MARK; Commet's own is far smaller. */
const MAX_HOOK_BYTES = 64 << 10;

/** A shell word that stays literal (single-quoted). */
export const shellQuote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

/**
 * The hook script. `node` and `cli` are absolute paths (shown to the user as placeholders, never
 * printed): when they're gone, `commet` on PATH is used, and with neither the hook only runs the
 * chained one. The refresh runs detached with its output discarded, so the commit never waits.
 */
export function hookScript(name: GitHookName, node: string, cli: string): string {
  return `#!/bin/sh
${HOOK_MARK}
# It runs the hook it replaced first (${name}${CHAINED}), keeps that hook's exit code, then
# refreshes Commet's snapshot in the background.
commet_status=0
if [ -x "$0${CHAINED}" ]; then
  "$0${CHAINED}" "$@"
  commet_status=$?
fi
commet_node=${shellQuote(node)}
commet_cli=${shellQuote(cli)}
if [ -x "$commet_node" ] && [ -f "$commet_cli" ]; then
  set -- "$commet_node" "$commet_cli"
elif command -v commet >/dev/null 2>&1; then
  set -- commet
else
  exit "$commet_status"
fi
(unset GIT_INDEX_FILE; "$@" hook refresh </dev/null >/dev/null 2>&1 &)
exit "$commet_status"
`;
}

export type HooksTarget = { dir: string; label: string } | { refused: string };

/** The nearest existing ancestor's real path, plus the rest: a path's real form before it exists. */
function realish(p: string): string {
  const rest: string[] = [];
  for (let at = p; ; at = dirname(at)) {
    try {
      return join(realpathSync.native(at), ...rest.reverse());
    } catch {
      if (dirname(at) === at) return p;
      rest.push(basename(at));
    }
  }
}

/**
 * Where git runs this repo's hooks (`--git-path hooks`, so core.hooksPath and worktrees are
 * honoured: a worktree's hooks are the common dir's). Commet writes there only when it's inside
 * the repo's git common dir. A core.hooksPath outside it can be shared by other repos (a global or
 * system hooks dir), and one in the work tree can be committed or owned by a hook manager (husky
 * finds its hook by `$0`, which chaining renames), so both are refused with the reason.
 */
export async function hooksTarget(git: Git, commonDir: string): Promise<HooksTarget> {
  const out = await tryGit(git, ['rev-parse', '--path-format=absolute', '--git-path', 'hooks']);
  if (out === null) return { refused: 'git could not say where this repository\'s hooks are' };
  const dir = realish(out.replace(/\n$/, ''));
  const label = ownLabel(commonDir, dir);
  if (label === null) {
    const top = (await tryGit(git, ['rev-parse', '--show-toplevel']))?.replace(/\n$/, '');
    const inTree = top !== undefined && top !== '' && !relative(realish(top), dir).startsWith('..');
    return { refused: inTree
      ? 'core.hooksPath points into the work tree, where hooks can be committed or belong to a hook manager; add `commet hook refresh` to that hook yourself'
      : 'core.hooksPath points outside this repository, so a hook there would also run for other repositories. '
        + 'Still available: `commet hook install --claude-only` records agent sessions, and `commet scan` refreshes the snapshot by hand '
        + '(or add `commet hook refresh` to that hook yourself)' };
  }
  return { dir, label };
}

/** How the plan names a real hooks dir inside the git common dir, or null when it's outside it. */
function ownLabel(commonDir: string, dir: string): string | null {
  const rel = relative(commonDir, dir);
  if (rel.startsWith('..') || isAbsolute(rel)) return null;
  return rel === '' ? '<git-common-dir>' : `<git-common-dir>/${rel.split(sep).join('/')}`;
}

/**
 * `path`'s real form and label when it's a hooks dir inside the common dir (`.git/hooks` swapped for
 * a link to elsewhere isn't), else null: remove looks only where install could have written.
 */
export function ownHooksDir(commonDir: string, path: string): { dir: string; label: string } | null {
  const dir = realish(path);
  const label = ownLabel(commonDir, dir);
  return label === null ? null : { dir, label };
}

type Entry = { kind: 'absent' } | { kind: 'ours'; text: string; mode: number } | { kind: 'other' } | { kind: 'unusable' };

function entry(file: string): Entry {
  let st: ReturnType<typeof lstatSync>;
  try {
    st = lstatSync(file);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { kind: 'absent' };
    throw e;
  }
  // A symlinked hook is another tool's: it's chained like any other (the link itself is moved).
  if (st.isSymbolicLink()) return { kind: 'other' };
  if (!st.isFile()) return { kind: 'unusable' };
  if (st.size > MAX_HOOK_BYTES) return { kind: 'other' };
  const text = readFileSync(file, 'utf8');
  return text.split('\n')[1] === HOOK_MARK ? { kind: 'ours', text, mode: st.mode & 0o7777 } : { kind: 'other' };
}

export type HookStep =
  | { hook: GitHookName; action: 'write' | 'chain-and-write'; script: string }
  | { hook: GitHookName; action: 'rewrite'; script: string; previous: string; previousMode: number }
  | { hook: GitHookName; action: 'unchanged' }
  | { hook: GitHookName; action: 'conflict'; why: string };

/** What install would do to each hook, without touching anything. */
export function planInstall(dir: string, node: string, cli: string): HookStep[] {
  return GIT_HOOKS.map((hook): HookStep => {
    const script = hookScript(hook, node, cli);
    const target = entry(join(dir, hook));
    const chained = entry(join(dir, hook + CHAINED)).kind !== 'absent';
    if (target.kind === 'unusable') return { hook, action: 'conflict', why: `${hook} is not a file` };
    // Commet's own hook that git can't run (not executable) is written again.
    if (target.kind === 'ours') {
      return target.text === script && (target.mode & 0o111) !== 0 ? { hook, action: 'unchanged' }
        : { hook, action: 'rewrite', script, previous: target.text, previousMode: target.mode };
    }
    if (chained) {
      return { hook, action: 'conflict', why: `${hook}${CHAINED} is already there but ${hook} isn't Commet's; move one of them away first` };
    }
    return { hook, action: target.kind === 'absent' ? 'write' : 'chain-and-write', script };
  });
}

/**
 * Writes `text` at `name` (a file in the current folder: see `inFolder`) from a staged copy beside it
 * (exclusive create, `mode` whatever the umask), which `place` puts there: by default renamed over it.
 */
function putScript(name: string, text: string, place: (staged: string) => void = (staged) => renameSync(staged, name), mode = 0o755): void {
  const staged = `.${name}.commet-${process.pid}`;
  rmSync(staged, { force: true });
  writeFileSync(staged, text, { mode, flag: 'wx' });
  try {
    chmodSync(staged, mode);
    place(staged);
  } finally {
    rmSync(staged, { force: true });
  }
}

/**
 * Runs `create`, an atomic create that fails with EEXIST when `name` is there (AGENTS.md Rule 10: one step,
 * never a check and then a write): something made it after the plan, so nothing is written (#355).
 */
function createNew<T>(name: string, create: () => T): T {
  try {
    return create();
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') throw new CommetError(`state error: ${name} appeared after the plan; nothing was written`, EXIT.state);
    throw e;
  }
}

/** A file's identity: what a check compares, so a file put in another's place is told apart. */
interface FileIdentity { dev: number; ino: number }

/** Claims `name` with an empty file by an exclusive create; its identity comes from the handle that made it. */
function claimName(name: string): FileIdentity {
  const fd = openSync(name, 'wx', 0o600);
  try {
    const st = fstatSync(fd);
    return { dev: st.dev, ino: st.ino };
  } finally {
    closeSync(fd);
  }
}

/** Whether `name` is still the file `id` names (a claim another writer replaced is not). */
const stillOurs = (name: string, id: FileIdentity): boolean => {
  const st = lstatSync(name, { throwIfNoEntry: false });
  return st !== undefined && st.dev === id.dev && st.ino === id.ino;
};

/**
 * Runs `fn` inside the hooks folder `dir` (AGENTS.md Rule 10, Qodo 54c42fc4): chdir opens the folder, `.`
 * must be the one planned, and `fn` names its files relative to it, so every rename and delete acts in that
 * folder even if a link is swapped in at `dir` while it runs (Node has no renameat or unlinkat). `fn` is
 * synchronous, and the working directory is back before anything else runs. `stopped` ends the refusal.
 */
function inFolder<T>(dir: string, stopped: string, fn: () => T): T {
  const back = process.cwd();
  process.chdir(dir);
  try {
    if (realpathSync.native('.') !== dir) throw new CommetError(`state error: the hooks folder changed (now a link); ${stopped}`, EXIT.state);
    return fn();
  } finally {
    process.chdir(back);
  }
}

/**
 * Writes the planned hooks and returns how to undo them. The hooks dir must still be the one
 * planned (a real folder, not swapped for a link), and every write and undo happens inside it
 * (`inFolder`). Each new script is staged beside its target (exclusive create, mode 0755), so a
 * failure before the rename leaves the original where it was; if any hook fails, the ones already
 * written are undone, so an install either happens or doesn't.
 */
export function applyInstall(dir: string, steps: HookStep[]): () => void {
  mkdirSync(dir, { recursive: true, mode: 0o755 });
  const undo: (() => void)[] = [];
  const undoAll = () => {
    for (const u of undo.splice(0).reverse()) u();
  };
  inFolder(dir, 'nothing was written', () => {
    try {
      for (const step of steps) {
        const hook = step.hook;
        const chained = hook + CHAINED;
        if (step.action === 'write') {
          // The plan saw no hook here: the staged copy is hard-linked in, which never replaces one made since (#355).
          putScript(hook, step.script, (staged) => createNew(hook, () => linkSync(staged, hook)));
          undo.push(() => rmSync(hook, { force: true }));
        } else if (step.action === 'chain-and-write') {
          const claim: { id?: FileIdentity } = {};
          let moved = false;
          try {
            putScript(hook, step.script, (staged) => {
              // The chained name is claimed by an exclusive create first, so a copy made since the plan is never
              // replaced (#355); the hook itself (a link as the link) is then renamed onto the claim.
              claim.id = createNew(chained, () => claimName(chained));
              renameSync(hook, chained);
              moved = true;
              renameSync(staged, hook);
            });
          } catch (e) {
            if (moved) renameSync(chained, hook);
            // Only the claim itself is taken back: a file another writer put in its place stays (Qodo c6a3c0ae).
            else if (claim.id && stillOurs(chained, claim.id)) rmSync(chained, { force: true });
            throw e;
          }
          undo.push(() => renameSync(chained, hook));
        } else if (step.action === 'rewrite') {
          putScript(hook, step.script);
          undo.push(() => putScript(hook, step.previous, undefined, step.previousMode));
        }
      }
    } catch (e) {
      undoAll();
      throw e;
    }
  });
  // Undone later (the settings couldn't be written) inside the folder that was checked, never through a link put there since.
  return () => inFolder(dir, 'nothing was undone', undoAll);
}

export type RemoveStep =
  | { hook: GitHookName; action: 'restore' | 'delete' | 'none' }
  | { hook: GitHookName; action: 'leave'; why: string };

/** What remove would do: only a hook carrying HOOK_MARK is Commet's to undo. */
export function planRemove(dir: string): RemoveStep[] {
  return GIT_HOOKS.map((hook): RemoveStep => {
    const target = entry(join(dir, hook));
    const chained = entry(join(dir, hook + CHAINED)).kind !== 'absent';
    if (target.kind === 'ours') return { hook, action: chained ? 'restore' : 'delete' };
    if (chained) return { hook, action: 'leave', why: `${hook} is no longer Commet's, so ${hook}${CHAINED} was left as it is` };
    return { hook, action: 'none' };
  });
}

/**
 * Undoes install: the chained hook is renamed back over Commet's (bytes and mode as they were).
 * Every rename and delete happens inside the hooks dir as planned (`inFolder`, Rule 10, #361, Qodo
 * 54c42fc4), never through a link swapped in. A hooks dir left empty is taken away too (install
 * creates one only when there was none; git treats an empty hooks dir and a missing one alike).
 */
export function applyRemove(dir: string, steps: RemoveStep[]): void {
  const changed = inFolder(dir, 'nothing more was removed', () => {
    let any = false;
    for (const step of steps) {
      if (step.action === 'restore') renameSync(step.hook + CHAINED, step.hook);
      else if (step.action === 'delete') rmSync(step.hook);
      else continue;
      any = true;
    }
    return any;
  });
  if (!changed) return;
  // By its path, only while it is still the folder planned: rmdir never follows a link and takes only an empty folder.
  try {
    if (realpathSync.native(dir) === dir) rmdirSync(dir);
  } catch {
    // Not empty: other hooks live there.
  }
}
