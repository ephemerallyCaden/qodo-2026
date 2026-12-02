// Which agent CLI runs (docs/contracts/agent-bridge.md §1), first match wins: agent.json's `cli` (set by
// `commet agent --cli` only, never served), then COMMET_AGENT_CLI, then `claude` on PATH, then
// ~/.local/bin/claude. Each must resolve (realpath) to an executable regular file. No shell.
import { accessSync, constants, realpathSync, statSync } from 'node:fs';
import { delimiter, isAbsolute, join, normalize } from 'node:path';

export interface FindOptions {
  /** agent.json's `cli`, when set. */
  configured?: string | undefined;
  env: Readonly<Record<string, string | undefined>>;
  home: string;
}

/**
 * `path` (absolute, normalised) when its real path is an executable regular file, else null. The link
 * itself is what runs, not its target: launchers such as a toolbox shim are one binary behind many
 * links that dispatch on the name they were run by (probed 2026-12-02: run by its real path, the
 * shim refuses with "doesn't appear to be associated with any tool").
 */
export function executable(path: string): string | null {
  if (!isAbsolute(path)) return null;
  try {
    const real = realpathSync.native(path);
    if (!statSync(real).isFile()) return null;
    accessSync(real, constants.X_OK);
    return normalize(path);
  } catch {
    return null;
  }
}

/** The agent CLI's absolute path, or null (not installed). */
export function findAgentCli(o: FindOptions): string | null {
  const candidates: string[] = [];
  if (o.configured) candidates.push(o.configured);
  const fromEnv = o.env['COMMET_AGENT_CLI'];
  if (fromEnv) candidates.push(fromEnv);
  // Only absolute PATH entries: a relative one would resolve against wherever commet was started.
  for (const dir of (o.env['PATH'] ?? '').split(delimiter)) if (dir && isAbsolute(dir)) candidates.push(join(dir, 'claude'));
  candidates.push(join(o.home, '.local', 'bin', 'claude'));
  for (const c of candidates) {
    const real = executable(c);
    if (real) return real;
  }
  return null;
}

/** The flags §1 needs that older CLIs lack: without them, the call is refused (`too-old`), never weakened. */
export const REQUIRED_FLAGS = ['--safe-mode', '--json-schema'] as const;

/** Whether a failed run's stderr is the CLI refusing one of REQUIRED_FLAGS as an unknown option (commander's wording). */
export const refusesRequiredFlag = (stderr: string): boolean =>
  REQUIRED_FLAGS.some((f) => new RegExp(`unknown option\\W+${f}(?![\\w-])`, 'i').test(stderr));

export interface TooOldMemo {
  /** Records that this binary refused a required flag. */
  mark(cli: string): void;
  /** Whether this binary (same path, size and mtime) refused one before, without running it. */
  known(cli: string): boolean;
}

/**
 * Remembers the CLIs that refused a required flag (§2), per binary: its path, size and mtime, so an
 * update is noticed. Only an actual refusal marks one; the CLI's help text is never read for it.
 */
export function tooOldMemo(): TooOldMemo {
  const old = new Set<string>();
  const id = (cli: string) => {
    try {
      const st = statSync(cli);
      return `${cli}\0${st.size}\0${st.mtimeMs}`;
    } catch {
      return null;
    }
  };
  return {
    mark(cli) {
      const key = id(cli);
      if (key !== null) old.add(key);
    },
    known(cli) {
      const key = id(cli);
      return key !== null && old.has(key);
    },
  };
}
