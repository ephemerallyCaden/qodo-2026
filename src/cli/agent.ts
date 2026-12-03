// `commet agent on|off|status` (#202, U11): the one-time, per-repo opt-in for AI features, from the
// terminal. `on` lets Commet pipe a file's committed text (or a teammate's diffs) to the user's own
// agent CLI, run with no tools; `off` declines. State: `.git/commet/agent.json` (src/state/agent.ts).
// Nothing here runs the agent. Output never shows the CLI's path (Rule 2).
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { agentStatus, setAgentConsent } from '../agent/bridge.js';
import { executable } from '../agent/find.js';
import { MAX_DAILY_CAP, type AgentConsent, type AgentReason, type AgentStatus } from '../core/contract/agent.js';
import { CommetError, EXIT } from '../core/errors.js';
import { gitRunner, tryGit } from '../scan/git.js';
import { stateDir } from '../state/io.js';
import { isDailyCap, isModel, writeAgentConfig, type AgentSettings } from '../state/agent.js';
import type { Io } from './main.js';

export const AGENT_USAGE = '       commet agent on|off [--cap <calls a day>] [--model <name>] [--cli <path>] | commet agent status\n';

type Job = { kind: 'status' } | { kind: 'set'; consent: AgentConsent; settings: AgentSettings };

function parse(args: string[], cwd: string): Job | string {
  const [sub, ...rest] = args;
  if (sub === undefined || sub === 'status') return rest.length === 0 ? { kind: 'status' } : 'status takes no options (--cap, --model and --cli go with on or off)';
  if (sub !== 'on' && sub !== 'off') return `unknown agent command ${JSON.stringify(sub)}`;
  const settings: AgentSettings = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    const v = rest[++i];
    if (a === '--cap') {
      const n = Number(v);
      if (!isDailyCap(n)) return `--cap takes a whole number of calls a day (1–${MAX_DAILY_CAP})`;
      settings.dailyCap = n;
    } else if (a === '--model') {
      if (!isModel(v)) return '--model takes a model name such as haiku or sonnet (letters, digits, . - [ ])';
      settings.model = v;
    } else if (a === '--cli') {
      const real = v ? executable(resolve(cwd, v)) : null;
      if (!real) return '--cli takes the path of an executable agent CLI (such as claude)';
      settings.cli = real;
    } else return `unknown option ${JSON.stringify(a)}`;
  }
  return { kind: 'set', consent: sub === 'on' ? 'granted' : 'declined', settings };
}

/** Plain words for each reason, with the next step (the view says the same). */
export const REASON_TEXT: Record<AgentReason, string> = {
  'unasked': 'not turned on yet: `commet agent on`',
  'declined': 'turned off: `commet agent on` turns it on',
  'not-installed': 'no agent CLI found: install Claude Code (or pass `commet agent on --cli <path>`)',
  'not-logged-in': 'your agent CLI is not logged in: run `claude` and log in',
  'too-old': 'your Claude Code is too old for safe mode: update Claude Code',
  'cap-reached': "today's cap is used up: it resets tomorrow (`commet agent on --cap <n>` raises it)",
  'timeout': 'the agent took too long: try again',
  'invalid-output': "the agent's answer could not be used: try again",
  'agent-error': 'the agent call failed: try again, or run `claude` to check it works',
  'not-sendable': 'that file is never sent (a secret, an excluded file, or too large)',
};

function describe(s: AgentStatus): string {
  const lines = [
    s.consent === 'granted' ? 'AI features: on (your own agent CLI writes quiz questions and summaries)'
      : s.consent === 'declined' ? 'AI features: off' : 'AI features: not turned on yet',
    `model: ${s.model}, daily cap: ${s.dailyCap} calls (${s.capLeft} left today)`,
  ];
  if (s.consent === 'granted') lines.push(s.available ? 'ready' : `not ready: ${REASON_TEXT[s.reason ?? 'agent-error']}`);
  if (s.modelWarning) lines.push(`note: ${s.modelWarning}`);
  if (s.consent !== 'declined') {
    lines.push('Sent when you start a quiz or a summary: the chosen file as last committed, or a teammate\'s diffs.',
      "Never sent: files that look like secrets (.env, keys, credential files), text matching known key formats, files the scan leaves out, and commit authors' names, emails and commit messages.",
      "Everything else in the committed text you choose is sent as is, so don't start an AI mission on a file that holds a password or personal data. Everything else works without it.");
  }
  return `${lines.join('\n')}\n`;
}

export async function agentCommand(args: string[], io: Io): Promise<number> {
  const job = parse(args, io.cwd);
  if (typeof job === 'string') {
    io.stderr(`commet: ${job}\n${AGENT_USAGE}`);
    return EXIT.usage;
  }
  try {
    const out = await tryGit(gitRunner(io.cwd), ['rev-parse', '--path-format=absolute', '--git-common-dir']);
    if (out === null) throw new CommetError('not inside a git repository', EXIT.noRepo);
    const dir = stateDir(realpathSync.native(out.replace(/\n$/, '')));
    if (job.kind === 'set') {
      await writeAgentConfig(dir, job.consent, job.settings);
      io.stdout(describe(await setAgentConsent(dir, job.consent)));
    } else {
      io.stdout(describe(await agentStatus(dir)));
    }
    return 0;
  } catch (e) {
    if (e instanceof CommetError) {
      io.stderr(`commet: ${e.message}\n`);
      return e.exitCode;
    }
    io.stderr(`commet: internal error${io.env['COMMET_DEBUG'] ? `\n${(e as Error).stack}` : ' (set COMMET_DEBUG=1 for details)'}\n`);
    return EXIT.internal;
  }
}
