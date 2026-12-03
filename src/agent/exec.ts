// The one place Commet starts the user's agent CLI (docs/contracts/agent-bridge.md §1; enforced by
// test/agent-bridge.test.ts). argv only, never a shell; an allowlisted environment; cwd is HOME, so no
// project's `.claude/` or CLAUDE.md is near it; its own process group, killed on timeout (SIGTERM,
// then SIGKILL after 5 s). Adapted from factory/exec.ts and factory/judge.ts.
import { spawn } from 'node:child_process';
import type { AgentExec } from '../core/contract/agent.js';

/** factory/agent.ts PASSED_ENV: the basics a CLI needs. `CLAUDE_CONFIG_DIR` passes through and is never set here. */
const PASSED_ENV = ['PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'TMPDIR', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TERM', 'TZ', 'CLAUDE_CONFIG_DIR'];

/** What the user's provider login may need (§1): API keys, Bedrock/Vertex/Foundry, proxies and CAs. */
const PROVIDER_ENV = [
  'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY', 'CLOUD_ML_REGION', 'GOOGLE_APPLICATION_CREDENTIALS',
  'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY', 'http_proxy', 'https_proxy', 'no_proxy', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE', 'XDG_CONFIG_HOME',
];
const PROVIDER_PREFIXES = ['ANTHROPIC_', 'AWS_'];

/**
 * The agent's environment: an allowlist, so the session's own variables (`CLAUDECODE`, `CLAUDE_CODE_*`
 * session and messaging vars, `CLAUDE_PID`), `NODE_OPTIONS` and tokens such as `GH_TOKEN` never reach it.
 */
export function agentEnv(base: Readonly<Record<string, string | undefined>>): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(base)) {
    if (v === undefined) continue;
    if (PASSED_ENV.includes(k) || PROVIDER_ENV.includes(k) || PROVIDER_PREFIXES.some((p) => k.startsWith(p))) env[k] = v;
  }
  env['NO_COLOR'] = '1';
  return env;
}

/** Per-call spend cap the CLI enforces (§1). */
export const MAX_BUDGET_USD = '0.10';

/**
 * §1's flags. `--safe-mode` keeps the user's CLAUDE.md, rules, plugins, hooks, skills and MCP out;
 * `--setting-sources user` keeps their login (Bedrock auth lives in ~/.claude/settings.json) and no
 * project's settings; `--tools ""` and `--strict-mcp-config` leave the model nothing to call.
 */
export function agentArgs(model: string, system: string, schema: object): string[] {
  return [
    '-p', '--safe-mode',
    '--model', model,
    '--system-prompt', system,
    '--json-schema', JSON.stringify(schema),
    '--output-format', 'json',
    '--tools', '',
    '--strict-mcp-config',
    '--setting-sources', 'user',
    '--no-session-persistence',
    '--permission-mode', 'dontAsk',
    '--max-turns', '4',
    '--max-budget-usd', MAX_BUDGET_USD,
    '--disable-slash-commands',
  ];
}

const MAX_OUTPUT = 4 * 1024 * 1024;
const KILL_GRACE_MS = 5_000;

function killGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch {
    // The group is already gone.
  }
}

/**
 * Runs one command in its own process group (factory/exec.ts `realExec`): the timeout takes down
 * anything it started too. stdin gets `input`, or is closed.
 */
export const realAgentExec: AgentExec = (cmd, args, opts) => new Promise((resolve) => {
  let stdout = '';
  let stderr = '';
  let timedOut = false;
  let hardKill: ReturnType<typeof setTimeout> | undefined;
  const child = spawn(cmd, args, {
    cwd: opts.cwd, env: opts.env ?? {}, detached: true, shell: false,
    stdio: [opts.input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
  });
  if (opts.input !== undefined && child.stdin) {
    // A CLI that exits without reading all of it is reported by its exit code, not as EPIPE.
    child.stdin.on('error', () => {});
    child.stdin.end(opts.input);
  }
  const pid = child.pid;
  const timer = setTimeout(() => {
    timedOut = true;
    if (pid === undefined) return;
    killGroup(pid, 'SIGTERM');
    hardKill = setTimeout(() => killGroup(pid, 'SIGKILL'), KILL_GRACE_MS);
  }, opts.timeoutMs);
  child.stdout?.setEncoding('utf8').on('data', (d: string) => { if (stdout.length < MAX_OUTPUT) stdout += d; });
  child.stderr?.setEncoding('utf8').on('data', (d: string) => { if (stderr.length < MAX_OUTPUT) stderr += d; });
  let done = false;
  const finish = (code: number | null, error?: string) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    if (hardKill) clearTimeout(hardKill);
    // Reap anything the command left behind in its group.
    if (pid !== undefined) killGroup(pid, 'SIGKILL');
    resolve(error === undefined ? { code, stdout, stderr, timedOut } : { code, stdout, stderr, timedOut, error });
  };
  // Only the error's code: its message can carry the binary's absolute path.
  child.on('error', (e: NodeJS.ErrnoException) => finish(null, e.code ?? 'spawn failed'));
  child.on('close', (code) => finish(timedOut ? null : code));
});
