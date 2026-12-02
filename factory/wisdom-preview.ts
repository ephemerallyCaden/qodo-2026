// `agent-runner wisdom --issue <N> [--body-file <f>] [--at <sha>]`: the pre-build Codebase Wisdom
// check on one issue, read-only. It reads the issue (or checks `--body-file` as its body, e.g. an
// earlier revision) and the base's head commit (or `--at`), makes the same qodo reads and judge
// call a tick would, and prints the result, the judge's cost and the comment a failed check would
// post. No claim, label, comment, worktree, lock or file: nothing under .git/factory is written.
import { readFileSync } from 'node:fs';
import { machinePaths, type Config } from './config.js';
import type { Exec } from './exec.js';
import { RunLog, type Clock } from './log.js';
import { wisdomJudge } from './runner.js';
import { Shell } from './shell.js';
import { acceptanceCriteria, type Ticket } from './ticket.js';
import { runWisdom, wisdomComment, wisdomLine } from './wisdom.js';

export async function wisdomPreview(cfg: Config, o: { issue: number; bodyFile: string | null; at: string | null }, d: {
  exec: Exec; clock: Clock; env: NodeJS.ProcessEnv; print: (text: string) => void; printErr: (text: string) => void;
}): Promise<number> {
  const { issue } = o;
  // The commands it runs go to stderr, so stdout is only the result.
  const log = new RunLog(null, d.clock, d.printErr, machinePaths(cfg));
  const shell = new Shell(cfg, d.exec, d.clock, () => log, d.env);
  const view = await shell.gh(['issue', 'view', String(issue), '--repo', cfg.slug, '--json', 'number,title,body,author,url']);
  if (view.code !== 0) {
    d.printErr(`agent-runner: could not read #${issue} (gh exit ${view.code})\n`);
    return 1;
  }
  const v = JSON.parse(view.stdout) as { number: number; title: string; body?: string; url: string; author?: { login?: string } };
  let body = v.body ?? '';
  if (o.bodyFile !== null) {
    try {
      body = readFileSync(o.bodyFile, 'utf8');
    } catch (e) {
      d.printErr(`agent-runner: can't read --body-file (${(e as NodeJS.ErrnoException).code ?? 'error'})\n`);
      return 2;
    }
  }
  const ticket: Ticket = { number: v.number, title: v.title, body, url: v.url, author: v.author?.login ?? '' };
  const criteria = acceptanceCriteria(ticket.body);
  if (!criteria?.length) {
    d.printErr(`agent-runner: #${issue} has no acceptance criteria, so a tick would refuse it before any Wisdom check\n`);
    return 2;
  }
  const sha = o.at ?? await baseHead(cfg, shell);
  if (!sha) {
    d.printErr(`agent-runner: could not read origin/${cfg.base}\n`);
    return 1;
  }
  const out = await runWisdom({
    ticket, criteria, slug: cfg.slug, sha, maxReads: cfg.wisdom.maxReads, budgetMs: cfg.wisdom.budgetMs, now: () => d.clock.now(),
    qodo: (args) => shell.qodo(args), judge: (call) => wisdomJudge(cfg, call, (cmd, args, opts) => shell.sh(cmd, args, opts), shell.env),
  });
  d.print(`${JSON.stringify({
    issue, body: o.bodyFile === null ? 'the issue' : 'the --body-file', base: cfg.base, sha, line: wisdomLine(out.result), judgeCostUsd: out.costUsd,
    result: out.result, reads: out.reads.map(({ id, label }) => ({ id, label })),
  }, null, 2)}\n`);
  if (out.result?.state === 'failed') d.print(`\n--- the comment a tick would post on #${issue} ---\n${wisdomComment(out.result, out.reads)}\n`);
  return 0;
}

/** The base's head on origin, read without a fetch (which would move refs in the shared .git). */
async function baseHead(cfg: Config, shell: Shell): Promise<string | null> {
  const remote = await shell.sh('git', ['ls-remote', 'origin', `refs/heads/${cfg.base}`], {
    cwd: cfg.repoDir, timeoutMs: cfg.timeouts.git,
    env: { ...shell.env, GIT_CONFIG_COUNT: '2', GIT_CONFIG_KEY_0: 'credential.helper', GIT_CONFIG_VALUE_0: '',
      GIT_CONFIG_KEY_1: 'credential.helper', GIT_CONFIG_VALUE_1: `!${cfg.gh} auth git-credential` },
  });
  const sha = /^([0-9a-f]{40})\s/.exec(remote.stdout)?.[1];
  return remote.code === 0 && sha ? sha : null;
}
