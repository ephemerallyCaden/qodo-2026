// Text the runner posts to GitHub: the PR body (task AC3), fix-round dispositions (R6) and the
// end-of-run ticket comment (R9), all pure (the caller redacts machine paths before posting); and
// the factory's flow metrics (`factory report --metrics`), read-only from gh, Qodo and the runner's
// own logs, with Commet's fog share on request.
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { CriterionEvidence, Disposition } from './agent.js';
import { sameLogin, type Config } from './config.js';
import type { Exec } from './exec.js';
import { guarded } from './guard.js';
import { prTickets } from './ledger.js';
import { iso, RunLog, type Clock } from './log.js';
import { isBlocking, isOpen, parseQodo, shortSha as short, type CheckRun, type Finding, type QodoOutput } from './review.js';
import { Shell } from './shell.js';
import { cell, type Ticket } from './ticket.js';

export interface CheckResult {
  check: string;
  ok: boolean;
}

const met = (m: boolean | null) => (m === true ? 'yes' : m === false ? 'no' : 'unknown');

/**
 * How the ticket gets closed. GitHub's `Closes` acts only on the default branch; on a session branch,
 * .github/workflows/close-fixed.yml closes it at the merge with a link back to this PR and its evidence,
 * except a rule-proposal, which it leaves for the merge lead (Qodo PR #419 1e55bd1e).
 */
function closeNote(n: number, base: string): string {
  return base.startsWith('session/')
    ? `> \`Closes\` only auto-closes on the default branch. This PR targets \`${base}\`, so close-fixed.yml closes #${n} when it merges, linking back here for the evidence; a rule-proposal stays open until the merge lead closes it as the rule lands.`
    : `> \`Closes\` only auto-closes on the default branch. This PR targets \`${base}\`, so close #${n} by hand, with the evidence, once it merges.`;
}

export function prBody(o: {
  ticket: Ticket; base: string; branch: string; head: string; summary: string;
  criteria: string[]; evidence: CriterionEvidence[]; checks: CheckResult[];
  sessionId: string; turns: number; costUsd: number;
}): string {
  const n = o.ticket.number;
  return [
    `Automated PR from the Commet agent runner for [#${n}](${o.ticket.url}): ${o.ticket.title}`,
    '',
    `Closes #${n}`,
    '',
    closeNote(n, o.base),
    '',
    '## Summary',
    o.summary.trim() || '_The agent gave no summary._',
    '',
    `## Acceptance criteria (from #${n})`,
    '| # | Criterion | Met | Evidence |',
    '|---|---|---|---|',
    ...o.criteria.map((c, i) => `| ${i + 1} | ${cell(c)} | ${met(o.evidence[i]?.met ?? null)} | ${cell(o.evidence[i]?.evidence ?? '')} |`),
    '',
    `## Checks (run by the runner on \`${short(o.head)}\`)`,
    '| Check | Result |',
    '|---|---|',
    ...o.checks.map((c) => `| \`${c.check}\` | ${c.ok ? 'pass' : 'FAIL'} |`),
    '',
    '## Agent',
    `Headless Claude Code session \`${o.sessionId || 'unknown'}\`: ${o.turns} turns, $${o.costUsd.toFixed(2)}. ` +
      `Branch \`${o.branch}\`, cut from \`origin/${o.base}\`.`,
    'The runner pushes and opens PRs but never merges. The human decides.',
  ].join('\n');
}

const findingLabel = (f: Finding) =>
  `${f.title ?? 'untitled'}${f.location?.file_path ? ` (\`${f.location.file_path}\`)` : ''} \`${f.id.slice(0, 8)}\``;

export function dispositionsComment(o: {
  round: number; maxRounds: number; before: string; after: string;
  findings: Finding[]; dispositions: Disposition[]; ciFailures: CheckRun[]; notes: string;
}): string {
  const out = [`**Agent fix round ${o.round} of ${o.maxRounds}** (\`${short(o.before)}\` → \`${short(o.after)}\`)`, ''];
  if (o.findings.length) {
    out.push('| Finding | Verdict | Reason | Fix |', '|---|---|---|---|');
    for (const f of o.findings) {
      const d = o.dispositions.find((x) => x.id === f.id);
      out.push(`| ${cell(findingLabel(f))} | ${d?.verdict ?? 'unanswered'} | ${cell(d?.reason ?? '')} | ${cell(d?.fix ?? '')} |`);
    }
    out.push('');
  }
  if (o.ciFailures.length) out.push(`CI failures sent to the agent: ${o.ciFailures.map((r) => `${r.name} (${r.conclusion})`).join(', ')}.`);
  if (o.notes.trim()) out.push(`Agent notes: ${o.notes.trim()}`);
  if (o.before === o.after) out.push('No new commits in this round.');
  return out.join('\n');
}

export interface RunSummary {
  state: 'done' | 'needs-help';
  reason: string | null;
  runId: string;
  logPath: string;
  pr: string | null;
  head: string | null;
  checks: CheckResult[];
  ci: CheckRun[] | null;
  reviewRounds: number;
  lastRun: { commit_sha: string; review_effort?: string } | null;
  fixRounds: number;
  maxFixRounds: number;
  agentCalls: number;
  turns: number;
  costUsd: number;
  sessionId: string;
  findings: Finding[];
  dispositions: (Disposition & { round: number })[];
}

function disposition(f: Finding, all: RunSummary['dispositions']): string {
  const d = all.filter((x) => x.id === f.id).at(-1);
  if (d && d.verdict !== 'unanswered') return `${d.verdict} in round ${d.round}: ${d.reason}${d.fix ? `; fix: ${d.fix}` : ''}`;
  if (f.dismiss_reason) return `dismissed (${f.dismiss_reason})`;
  if (!isOpen(f)) return f.attribution_status ?? 'closed';
  return f.action_level === 'informational' ? 'Low: listed for the human, not blocking' : 'OPEN';
}

export function summaryComment(s: RunSummary): string {
  const head = s.state === 'done'
    ? '**Agent run done.** The PR is ready for the human to review and merge, or not.'
    : `**Agent run stopped and needs help:** ${s.reason ?? 'unknown reason'}`;
  const ci = s.ci ? s.ci.map((r) => `${r.name} ${r.conclusion ?? r.status}`).join(', ') || 'none' : 'not reached';
  const checks = s.checks.length ? s.checks.map((c) => `${c.check.replace(/^npm (run )?/, '')} ${c.ok ? 'pass' : 'FAIL'}`).join(', ') : 'not reached';
  const review = s.lastRun ? `${s.reviewRounds} (last: completed on \`${short(s.lastRun.commit_sha)}\`, effort ${s.lastRun.review_effort ?? '?'})` : `${s.reviewRounds}`;
  const out = [
    head, '',
    '| | |', '|---|---|',
    `| PR | ${s.pr ? `${s.pr}${s.head ? ` (head \`${short(s.head)}\`)` : ''}` : 'none'} |`,
    `| Checks (runner, last commit) | ${checks} |`,
    `| CI on the head | ${ci} |`,
    `| Completed Qodo reviews | ${review} |`,
    `| Fix rounds used | ${s.fixRounds} of ${s.maxFixRounds} |`,
    `| Agent | ${s.agentCalls} call(s), ${s.turns} turns, $${s.costUsd.toFixed(2)}, session \`${s.sessionId || 'none'}\` |`,
    `| Run | \`${s.runId}\`, local log \`${s.logPath}\` |`,
  ];
  if (s.findings.length) {
    out.push('', '**Findings**', '', '| Finding | Level | Disposition |', '|---|---|---|');
    for (const f of s.findings) out.push(`| ${cell(findingLabel(f))} | ${f.action_level ?? '?'} | ${cell(disposition(f, s.dispositions))} |`);
  }
  return out.join('\n');
}

// ----- factory metrics (`factory report --metrics`) -----

/** A merged PR as `gh pr list --state merged` gives it. */
export interface MergedPr {
  number: number;
  url: string;
  title: string;
  body: string;
  head: string;
  createdAt: string;
  mergedAt: string;
}

/** One runner run, from its own log under `<git-common-dir>/factory/runs/`. */
export interface RunRecord {
  /** When it claimed its ticket; null for a run that refused the ticket unclaimed. */
  claimedAt: string | null;
  startedAt: string;
  /** Its `end` state (done, needs-help, refused, error), or null: no end recorded (it died, or still runs). */
  state: string | null;
  prUrl: string | null;
  /** What the run reported: each call's `total_cost_usd` summed. */
  reportedUsd: number;
  /**
   * What it cost: a `--resume` call reports its session's cumulative cost (#201: 11.64, 14.76,
   * 14.76, summed to 41.15), so each session counts once, at its highest total.
   */
  correctedUsd: number;
}

/** Shares of Commet's files by fog level (each 0 to 1), or unknown: never 0 for a missing state (Rule 1). */
export type FogShare = { fogged: number; haze: number; clear: number; head: string } | { unknown: string };

export interface MetricsData {
  nowMs: number;
  sinceMs: number | null;
  prs: MergedPr[];
  /** Issue number → when it was opened. */
  tickets: Map<number, string>;
  /** Task PR number → its Qodo review read, or null when the read failed. */
  qodo: Map<number, QodoOutput | null>;
  runs: RunRecord[];
  /** Open owner `rule-proposal` issues, or null when the list couldn't be read. */
  openProposals: number | null;
  proposalCap: number;
  /** Only with `--fog`. */
  fog?: FogShare;
  /** Lists that reached their limit and may be cut off: said under the table, never silent. */
  partial?: string[];
}

/** The value at quantile `q` of `xs` (linear between ranks), or null for none. */
export function quantile(xs: readonly number[], q: number): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const at = (s.length - 1) * q;
  const lo = Math.floor(at);
  return s[lo]! + (s[Math.min(lo + 1, s.length - 1)]! - s[lo]!) * (at - lo);
}

const HOUR_MS = 60 * 60_000;
const fmtDuration = (ms: number) => (ms < 48 * HOUR_MS ? `${(ms / HOUR_MS).toFixed(1)} h` : `${(ms / (24 * HOUR_MS)).toFixed(1)} d`);
const pct = (x: number) => `${(Math.round(x * 1000) / 10).toFixed(1)}%`;
const usd = (x: number) => `$${x.toFixed(2)}`;
const isDayPr = (p: MergedPr) => p.head.startsWith('session/');
/** Runner-made branches: `agent/<N>-<slug>`, also when a lead opened the PR from one by hand. */
const isRunnerPr = (p: MergedPr) => /^agent\/\d+-/.test(p.head);

/** A run's record from its log lines; lines that aren't JSON are skipped. */
export function runRecord(lines: readonly string[]): RunRecord | null {
  const events = lines.flatMap((l) => {
    try {
      const o = JSON.parse(l) as Record<string, unknown>;
      return o && typeof o === 'object' && typeof o['event'] === 'string' && typeof o['ts'] === 'string' ? [o] : [];
    } catch {
      return [];
    }
  });
  if (!events.length) return null;
  const claim = events.find((e) => e['event'] === 'claim');
  const end = events.find((e) => e['event'] === 'end');
  const pr = events.find((e) => e['event'] === 'pr');
  const bySession = new Map<string, number>();
  let reported = 0;
  let sessionless = 0;
  for (const e of events.filter((x) => x['event'] === 'agent-end')) {
    const cost = typeof e['total_cost_usd'] === 'number' ? e['total_cost_usd'] : 0;
    reported += cost;
    const session = typeof e['session_id'] === 'string' && e['session_id'] ? e['session_id'] : null;
    if (session) bySession.set(session, Math.max(bySession.get(session) ?? 0, cost));
    else sessionless += cost;
  }
  const url = (v: unknown) => (typeof v === 'string' && v ? v : null);
  return {
    claimedAt: claim ? claim['ts'] as string : null,
    startedAt: events[0]!['ts'] as string,
    state: end && typeof end['state'] === 'string' ? end['state'] : null,
    prUrl: url(pr?.['url']) ?? url(end?.['pr']),
    reportedUsd: reported,
    correctedUsd: [...bySession.values()].reduce((a, b) => a + b, sessionless),
  };
}

/** Every run's record under `<stateDir>/runs/`, read-only; a run dir without a readable log is skipped. */
export function readRuns(stateDir: string): RunRecord[] {
  const dir = join(stateDir, 'runs');
  if (!existsSync(dir) || lstatSync(dir).isSymbolicLink()) return [];
  const out: RunRecord[] = [];
  for (const name of readdirSync(dir).sort()) {
    const log = join(dir, name, 'log.jsonl');
    try {
      if (!lstatSync(log).isFile()) continue;
      const r = runRecord(readFileSync(log, 'utf8').split('\n'));
      if (r) out.push(r);
    } catch {
      // Not a run, or unreadable: skipped.
    }
  }
  return out;
}

/** Fog shares from a `fog.2` FogView (Commet's `readFog`): unknown unless it is one with at least one file. */
export function fogShare(view: unknown): FogShare {
  const v = view as { schemaVersion?: unknown; files?: unknown; head?: unknown } | null;
  if (!v || v.schemaVersion !== 'fog.2' || !Array.isArray(v.files) || typeof v.head !== 'string') return { unknown: "Commet's fog state is not one this report reads" };
  const files = v.files as { state?: unknown }[];
  if (!files.length) return { unknown: 'the snapshot has no files' };
  const n = (level: string) => files.filter((f) => f?.state === level).length;
  const [fogged, haze, clear] = [n('fogged'), n('haze'), n('clear')];
  if (fogged + haze + clear !== files.length) return { unknown: "Commet's fog state has a level this report doesn't know" };
  return { fogged: fogged / files.length, haze: haze / files.length, clear: clear / files.length, head: v.head };
}

const inWindow = (t: string | null, sinceMs: number | null) => t !== null && (sinceMs === null || Date.parse(t) >= sinceMs);

/** The metrics as markdown: one table, aggregates only (PR numbers, never paths). */
export function metricsReport(d: MetricsData): string {
  const merged = d.prs.filter((p) => inWindow(p.mergedAt, d.sinceMs));
  const task = merged.filter((p) => !isDayPr(p));
  const rows: [string, string][] = [];

  // Ticket → merge: from the earliest-opened ticket a PR links (`Closes #N`, its `agent/N-` branch or a `(#N)` title).
  const leads: number[] = [];
  let unlinked = 0;
  for (const p of task) {
    const opened = prTickets({ title: p.title, body: p.body, headRefName: p.head }).map((n) => d.tickets.get(n)).filter((t): t is string => !!t).sort()[0];
    if (opened) leads.push(Date.parse(p.mergedAt) - Date.parse(opened));
    else unlinked++;
  }
  const med = quantile(leads, 0.5);
  const p90 = quantile(leads, 0.9);
  rows.push(['PR ticket → merge', med === null ? `unknown (no merged PR links a ticket; ${unlinked} unlinked)` :
    `median ${fmtDuration(med)}, p90 ${fmtDuration(p90!)} (${leads.length} PRs linking a ticket; ${unlinked} link none)`]);

  const reads = task.map((p) => [p, d.qodo.get(p.number) ?? null] as const);
  const read = reads.filter((r): r is readonly [MergedPr, QodoOutput] => r[1] !== null);
  const unread = reads.length - read.length;
  const note = unread ? `; ${unread} unreadable, left out` : '';
  const rounds = read.map(([, q]) => q.runs.filter((r) => r.status === 'completed' && r.review_effort !== 'skip').length);
  const r50 = quantile(rounds, 0.5);
  rows.push(['Qodo rounds per PR', r50 === null ? 'unknown (no Qodo review read)' :
    `median ${r50}, p90 ${quantile(rounds, 0.9)!.toFixed(1)}, max ${Math.max(...rounds)}; ${rounds.filter((n) => n === 0).length} PR(s) with none (${read.length} read${note})`]);

  const findings = read.flatMap(([, q]) => q.findings);
  const fixed = findings.filter((f) => f.attribution_status === 'implemented').length;
  const dismissed = findings.filter((f) => f.dismiss_reason != null || f.attribution_status === 'dismissed');
  const reasons = new Map<string, number>();
  for (const f of dismissed) reasons.set(f.dismiss_reason ?? 'no reason', (reasons.get(f.dismiss_reason ?? 'no reason') ?? 0) + 1);
  const why = [...reasons].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([r, n]) => `${r} ${n}`).join(', ');
  const settled = fixed + dismissed.length;
  rows.push(['Findings fixed vs dismissed (reviewer precision proxy)', !findings.length ? 'unknown (no findings read)' :
    `${fixed} fixed, ${dismissed.length} dismissed${why ? ` (${why})` : ''}: ${settled ? pct(fixed / settled) : 'unknown'} fixed; ` +
    `${findings.length - fixed - dismissed.length} neither (${findings.length} findings on ${read.length} PRs)`]);

  const unsettled = read.filter(([, q]) => q.findings.some(isBlocking)).map(([p]) => p.number).sort((a, b) => a - b);
  rows.push(['Merged PRs with unsettled High/Medium findings', !read.length ? 'unknown (no Qodo review read)' :
    `${unsettled.length} of ${read.length}${unsettled.length ? `: ${unsettled.slice(0, 12).map((n) => `#${n}`).join(', ')}${unsettled.length > 12 ? ', …' : ''}` : ''}${note}`]);

  const runs = d.runs.filter((r) => inWindow(r.claimedAt ?? r.startedAt, d.sinceMs));
  const claimed = runs.filter((r) => r.claimedAt !== null);
  const states = new Map<string, number>();
  for (const r of claimed) states.set(r.state ?? 'no end recorded', (states.get(r.state ?? 'no end recorded') ?? 0) + 1);
  const mergedUrls = new Set(merged.map((p) => p.url));
  const opened = claimed.filter((r) => r.prUrl);
  const runnerMerged = merged.filter(isRunnerPr);
  const byRuns = opened.filter((r) => mergedUrls.has(r.prUrl!)).length;
  const refused = runs.length - claimed.length;
  rows.push(['Runner claims → outcomes', `${claimed.length} claim(s): ${[...states].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, n]) => `${n} ${k}`).join(', ') || 'none'}` +
    `${refused ? `; ${refused} refused unclaimed` : ''}; ${opened.length} opened a PR, ${byRuns} merged` +
    `${runnerMerged.length > byRuns ? `; ${runnerMerged.length - byRuns} more runner-branch PR(s) merged after a lead took over` : ''}`]);

  const corrected = runs.reduce((a, r) => a + r.correctedUsd, 0);
  const reported = runs.reduce((a, r) => a + r.reportedUsd, 0);
  const double = reported - corrected >= 0.005 ? `; the runner's own sum, ${usd(reported)}, counts each --resume call's cumulative cost again` : '';
  rows.push(['Runner cost per merged PR (corrected)', runnerMerged.length
    ? `${usd(corrected / runnerMerged.length)}: ${usd(corrected)} over ${runnerMerged.length} merged runner-branch PR(s)${double}`
    : `unknown: no merged runner PR (${usd(corrected)} spent${double})`]);

  rows.push(['Open rule proposals', d.openProposals === null ? 'unknown (the list could not be read)' : `${d.openProposals} (the sweep opens no more at ${d.proposalCap})`]);

  if (d.fog) {
    const f = d.fog;
    rows.push(['Uncharted files (Commet fog, this repo)', 'unknown' in f ? `unknown (${f.unknown})`
      : `${pct(f.fogged)} fogged; ${pct(f.haze)} haze, ${pct(f.clear)} clear (Commet's last scan, of ${short(f.head)})`]);
  }

  const window = d.sinceMs === null ? 'all time' : `merged or claimed since ${iso(d.sinceMs).slice(0, 10)}`;
  const partial = d.partial?.length ? ['', `**Partial:** ${d.partial.join('; ')}.`] : [];
  return [
    '## Factory metrics',
    '',
    `${window}; ${task.length} task PR(s) merged${merged.length > task.length ? ` (${merged.length - task.length} integration PR(s), head session/*, left out)` : ''}; generated ${iso(d.nowMs).slice(0, 16)}Z.`,
    '',
    '| Metric | Value |',
    '|---|---|',
    ...rows.map(([k, v]) => `| ${k} | ${cell(v)} |`),
    ...partial,
    '',
  ].join('\n');
}

export interface MetricsDeps {
  exec: Exec;
  clock: Clock;
  env: NodeJS.ProcessEnv;
  /** Commet's own fog read (src/state `readFog`), for `--fog`; it throws when the state is missing or unreadable. */
  readFog?: () => Promise<unknown>;
  progress?: (line: string) => void;
}

/** What each gh list reads at most; a list this long may be cut off (#332's sibling). */
export const LIST_LIMITS = { prs: 1000, issues: 5000, proposals: 1000 } as const;

/** Qodo reads at once: a read takes about 3 s, and a hundred PRs shouldn't take five minutes. */
const QODO_READS_AT_ONCE = 6;

/**
 * Reads what `metricsReport` needs. Read-only throughout: `gh pr list`, `gh issue list` and
 * `qodo read` (all through the runner's guard), the runner's run logs, and with `fog` Commet's
 * state through its own reader. Throws when the PR list itself can't be read.
 */
export async function gatherMetrics(cfg: Config, deps: MetricsDeps, o: { sinceMs: number | null; fog: boolean }): Promise<MetricsData> {
  const shell = new Shell(cfg, guarded(deps.exec), deps.clock, () => new RunLog(null, deps.clock, () => {}), deps.env);
  const json = async (args: string[]): Promise<unknown> => {
    const res = await shell.gh(args);
    if (res.code !== 0) return null;
    try {
      return JSON.parse(res.stdout) as unknown;
    } catch {
      return null;
    }
  };
  const partial: string[] = [];
  const full = (list: unknown, limit: number, what: string) => {
    if (Array.isArray(list) && list.length >= limit) partial.push(`the ${what} list reached gh's ${limit} limit, so older ones may be left out`);
  };
  const prList = await json(['pr', 'list', '--repo', cfg.slug, '--state', 'merged', '--limit', String(LIST_LIMITS.prs), '--json', 'number,url,title,body,headRefName,createdAt,mergedAt']);
  if (!Array.isArray(prList)) throw new Error('listing the merged PRs failed');
  full(prList, LIST_LIMITS.prs, 'merged-PR');
  const prs: MergedPr[] = (prList as Record<string, unknown>[]).filter((p) => Number.isInteger(p['number']) && typeof p['mergedAt'] === 'string').map((p) => ({
    number: p['number'] as number, url: String(p['url'] ?? ''), title: String(p['title'] ?? ''), body: String(p['body'] ?? ''),
    head: String(p['headRefName'] ?? ''), createdAt: String(p['createdAt'] ?? ''), mergedAt: p['mergedAt'] as string,
  }));
  const issues = await json(['issue', 'list', '--repo', cfg.slug, '--state', 'all', '--limit', String(LIST_LIMITS.issues), '--json', 'number,createdAt']);
  full(issues, LIST_LIMITS.issues, 'issue');
  const tickets = new Map<number, string>();
  if (Array.isArray(issues)) for (const i of issues as { number?: unknown; createdAt?: unknown }[]) if (Number.isInteger(i.number) && typeof i.createdAt === 'string') tickets.set(i.number as number, i.createdAt);
  const open = await json(['issue', 'list', '--repo', cfg.slug, '--label', 'rule-proposal', '--state', 'open', '--limit', String(LIST_LIMITS.proposals), '--json', 'number,author']);
  // A full list is a lower bound, not a count: unknown.
  const openProposals = Array.isArray(open) && open.length < LIST_LIMITS.proposals
    ? (open as { author?: { login?: string } }[]).filter((i) => sameLogin(i.author?.login, cfg.owner)).length : null;

  const task = prs.filter((p) => inWindow(p.mergedAt, o.sinceMs) && !isDayPr(p));
  deps.progress?.(`reading Qodo's reviews of ${task.length} merged PR(s)…\n`);
  const qodo = new Map<number, QodoOutput | null>();
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(QODO_READS_AT_ONCE, task.length) }, async () => {
    while (next < task.length) {
      const p = task[next++]!;
      const res = await shell.qodo(['read', 'pr-review-session', 'findings', '--pr-url', p.url, '--extended', '--json']);
      const q = res.code === 0 ? parseQodo(res.stdout) : null;
      // A truncated read is no read: its counts would be short.
      qodo.set(p.number, q && !q.truncated ? q : null);
    }
  }));

  let fog: FogShare | undefined;
  if (o.fog) {
    try {
      fog = deps.readFog ? fogShare(await deps.readFog()) : { unknown: "Commet isn't built in this checkout (npm run build)" };
    } catch {
      fog = { unknown: "Commet's state is missing or unreadable (run commet scan)" };
    }
  }
  return {
    nowMs: deps.clock.now(), sinceMs: o.sinceMs, prs, tickets, qodo, runs: readRuns(cfg.stateDir), openProposals, proposalCap: cfg.proposalCap,
    ...(fog ? { fog } : {}), ...(partial.length ? { partial } : {}),
  };
}

/**
 * Commet's own fog read (`readFog` in src/state/chart.ts), from a checkout's build: the factory is
 * built on its own, so it loads `dist/state/chart.js` rather than compiling src/ in. `checkouts`
 * are tried in order (the selected one first: the installed runner lives under the git dir, with
 * no Commet build beside it). Undefined when none has a build. `readFog` only reads `.git/commet`
 * (it never creates it).
 */
export function commetFogReader(checkouts: readonly string[]): ((repoDir: string) => Promise<unknown>) | undefined {
  const file = checkouts.map((c) => join(c, 'dist/state/chart.js')).find((f) => existsSync(f));
  if (!file) return undefined;
  return async (repoDir) => {
    const mod = await import(pathToFileURL(file).href) as { readFog?: (dir: string) => Promise<unknown> };
    if (typeof mod.readFog !== 'function') throw new Error('this build of Commet has no readFog');
    return mod.readFog(repoDir);
  };
}
