// Which agent CLI runs (docs/contracts/agent-bridge.md §1), first match wins: agent.json's `cli` (set by
// `commet agent --cli` only, never served), then COMMET_AGENT_CLI, then `claude` on PATH, then
// ~/.local/bin/claude. Each must resolve (realpath) to an executable regular file. No shell.
import { accessSync, constants, realpathSync, statSync } from 'node:fs';
import { delimiter, isAbsolute, join, normalize } from 'node:path';
import type { AgentExec } from '../core/contract/agent.js';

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

const HELP_TIMEOUT_MS = 15_000;

export interface HelpProbe {
  /** Runs `<cli> --help`: true when it lacks a required flag, null when the help couldn't be read. */
  probe(cli: string): Promise<boolean | null>;
  /** The last verdict for this binary (same real path, size and mtime), without running it. */
  known(cli: string): boolean | undefined;
}

/**
 * Asked only after a call gave no JSON (§2). Kept per binary (its real path, size and mtime), so an
 * update is noticed, and the status can say `too-old` without running anything.
 */
export function helpProbe(exec: AgentExec, env: Record<string, string>, cwd: string): HelpProbe {
  const verdicts = new Map<string, boolean>();
  const id = (cli: string) => {
    try {
      const st = statSync(cli);
      return `${cli}\0${st.size}\0${st.mtimeMs}`;
    } catch {
      return null;
    }
  };
  return {
    async probe(cli) {
      const res = await exec(cli, ['--help'], { timeoutMs: HELP_TIMEOUT_MS, cwd, env });
      if (res.timedOut || res.error !== undefined || res.stdout === '') return null;
      const old = REQUIRED_FLAGS.some((f) => !res.stdout.includes(f));
      const key = id(cli);
      if (key !== null) verdicts.set(key, old);
      return old;
    },
    known(cli) {
      const key = id(cli);
      return key === null ? undefined : verdicts.get(key);
    },
  };
}
