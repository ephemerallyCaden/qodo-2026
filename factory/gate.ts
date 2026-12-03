// The qodo gate (delivery plan F4): AGENTS.md's Definition of done as one verdict for a PR's head,
// from Qodo's findings export, Qodo's Merge Risk and the PR's labels. evaluateGate is pure and fails
// closed: anything unreadable, missing or unknown is a fail with a reason, and only a completed,
// non-skipped review of the head with every High and Medium finding settled can pass.
// `.github/workflows/qodo-gate.yml` runs the same rule in jq (its GATE_JQ), since that job never
// checks out code; test/factory/gate.test.ts holds the two to the same verdict, tier and `waiting`.
import { defaults, slugFromRemote } from './config.js';
import type { Exec } from './exec.js';
import { guarded } from './guard.js';
import { runnerEnv } from './shell.js';

export type Verdict = 'pass' | 'fail' | 'pending';
/** low: a clean gate lets the lead merge; medium: a pass, flagged; high: the human reads the PR first. */
export type Tier = 'low' | 'medium' | 'high';
export type RiskLevel = 'Low' | 'Medium' | 'High';

export interface GateResult {
  verdict: Verdict;
  reasons: string[];
  tier: Tier;
  /**
   * Qodo hasn't finished on the head yet: a run is still going, or there is no completed run (skips
   * aside). The verdict stands as is (pending, or fail with "no review run"); the workflow keeps polling
   * while this is true and only then posts a final status.
   */
  waiting: boolean;
}

export interface GateInput {
  /** stdout of `qodo read pr-review-session findings --pr-url <url> --extended --json`. */
  findings: string;
  /** The PR's head commit, read from GitHub (never from Qodo). */
  head: string;
  /** The PR's label names. */
  labels: readonly string[];
  /**
   * The PR's issue events in GitHub's order (`event`, `label.name`, `actor.login`): who last applied each
   * label. Qodo's labels count only when Qodo's bot applied them (Qodo PR #393 c63983a7).
   */
  events: readonly unknown[];
  /**
   * The head commit's statuses (`context`, `state`). `human-read` counts only with a `qodo-gate/human-read`
   * success on the head: the workflow posts that receipt when the owner adds the label, so a later push
   * needs a new read (Qodo PR #393 7a6d441c).
   */
  receipts: readonly unknown[];
  /** The PR's issue comments as GitHub's API returns them (`user.login`, `user.type`, `body`). */
  comments: readonly unknown[];
  /** `owner/repo` and the PR number: the export must be this PR's. */
  slug: string;
  pr: number;
}

export const QODO_BOT = 'qodo-code-review[bot]';
/**
 * Only the human adds it, after reading the PR. With its receipt on the head it lets a High (or unknown)
 * Merge Risk pass, and stands for the human's approval of a dismissed High finding.
 */
export const HUMAN_READ = 'human-read';
/** The status context of the receipt the workflow posts on the head when the owner adds human-read. */
export const READ_RECEIPT = 'qodo-gate/human-read';
/**
 * Qodo adds it when a PR matches its approval policy (no Medium-or-higher finding, a src/server/** guard,
 * never on a skip). Supporting evidence only: it counts a Medium Merge Risk as Low, and only as Qodo applied it
 * after its latest review of the head started; it never replaces the review check.
 */
export const QODO_APPROVED = 'Qodo approved';

/** Our mapping (AGENTS.md "Definition of done"); any other action_level fails. */
const SEVERITY = new Map<string, RiskLevel>([['action_required', 'High'], ['remediation_recommended', 'Medium'], ['informational', 'Low']]);
/** `qodo read pr-review-session findings --help`: OPEN needs attention, CLOSED is settled. Real exports also say `implemented`. */
const OPEN = new Set(['pending', 'partial_implementation', 'not_implemented', 'focus_areas_edited']);
const SETTLED = new Set(['implemented', 'full_implementation', 'dismissed', 'detected_after_merge', 'outdated']);
/** Every run status seen in 280 exported runs (Nov 9 – Dec 2); `started` is a review still running. */
const RUN_STATUSES = new Set(['completed', 'started', 'superseded', 'aborted']);
/** Efforts that review the diff; `skip` covers nothing (PR #9, #27). */
const EFFORTS = new Set(['extended', 'standard', 'lite']);
/** A finding id is one plain token (review.ts FINDING_ID). */
const FINDING_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SHA = /^[0-9a-f]{40}$/;

const RISK_START = '<!-- qodo-describe-risk -->';
const RISK_END = '<!-- /qodo-describe-risk -->';
const RISK_SUMMARY = /<summary>Merge Risk <code>([^<]*)<\/code><\/summary>/g;
const RISK_TEXT = /^\s*(?:\S+\s+)?(Low|Medium|High)\s*$/;
/**
 * Merge Risk's own label (`[pr_risk] publish_labels = true`): `Merge Risk: 🟡 Medium` as Qodo publishes it
 * on this repo (#393's events), or `Risk: High` as its docs show. Any other label with that prefix is unreadable.
 */
const RISK_LABEL = /^(?:Merge )?Risk:\s*(?:\S+\s+)?(Low|Medium|High)\s*$/;
const RISK_PREFIX = /^(?:merge\s+)?risk:/i;
const RANK: Record<RiskLevel, number> = { Low: 0, Medium: 1, High: 2 };

const short = (sha: string) => sha.slice(0, 7);
/** Whole seconds since the epoch of an ISO time as Qodo and GitHub write them (`…:35.118860Z`, `…:05Z`), else NaN. */
const ISO = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?Z$/;
const epoch = (v: unknown) => (typeof v === 'string' && ISO.test(v) ? Math.floor(Date.parse(v) / 1000) : NaN);
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const quoted = (v: unknown) => JSON.stringify(v ?? null).slice(0, 60);

export interface Risk {
  /** null is unknown, which the gate treats as High. */
  level: RiskLevel | null;
  why: string;
}

/**
 * Qodo's Merge Risk for `head`, decided by the risk block of its PR summary comment on that commit
 * (`Merge Risk <code>🟡 Medium</code>`). A label carries no commit and may be a push behind, so it never
 * decides on its own (Qodo PR #409 3c90b0f8): with no readable block on the head the risk is unknown,
 * whatever the label says. A readable `Merge Risk:` label Qodo applied can only raise it (the higher of
 * the two counts); a label of that prefix that someone else applied, that isn't one readable level, or two
 * that disagree, make the risk unknown.
 */
export function mergeRisk(comments: readonly unknown[], labels: readonly string[], events: readonly unknown[], head: string, slug: string): Risk {
  const fromComment = commentRisk(comments, head, slug);
  const tagged = labels.filter((l) => RISK_PREFIX.test(l));
  if (!tagged.length) return fromComment;
  const unverified = tagged.filter((l) => appliedBy(events, l) !== QODO_BOT);
  if (unverified.length) return { level: null, why: `Merge Risk label ${unverified.map(quoted).join(', ')} not applied by Qodo` };
  const levels = new Set(tagged.map((l) => RISK_LABEL.exec(l)?.[1] ?? 'unreadable'));
  const [label] = levels as Set<RiskLevel | 'unreadable'>;
  if (levels.size > 1 || label === 'unreadable') return { level: null, why: `unreadable Merge Risk label ${tagged.map(quoted).join(', ')}` };
  if (!fromComment.level) return { level: null, why: `${fromComment.why} (the label alone never decides)` };
  if (RANK[label!] <= RANK[fromComment.level]) return fromComment;
  return { level: label!, why: `Merge Risk ${label!} (the label says ${label!}, Qodo's comment on ${short(head)} ${fromComment.level}; the higher counts)` };
}

/**
 * Label `name`'s current application, if it is still on: the actor and time of its last `labeled` event
 * with no `unlabeled` after it.
 */
export function application(events: readonly unknown[], name: string): { by: string | null; at: string | null } | null {
  let last: { by: string | null; at: string | null } | null = null;
  for (const e of events) {
    if (!isObject(e) || !isObject(e['label']) || e['label']['name'] !== name) continue;
    if (e['event'] === 'labeled') {
      last = {
        by: isObject(e['actor']) && typeof e['actor']['login'] === 'string' ? e['actor']['login'] : null,
        at: typeof e['created_at'] === 'string' ? e['created_at'] : null,
      };
    } else if (e['event'] === 'unlabeled') last = null;
  }
  return last;
}

/** Who applied label `name` last, if it is still on. */
export const appliedBy = (events: readonly unknown[], name: string): string | null => application(events, name)?.by ?? null;

/**
 * The human read this head: the label is on, its current application is the repo owner's (anyone else
 * re-adding it after the owner withdrew it restores nothing; Qodo PR #393 4cb9a0d5), and the head carries
 * the workflow's read receipt, posted only for the owner's label on that head.
 */
export function humanRead(g: Pick<GateInput, 'labels' | 'events' | 'receipts' | 'slug'>): boolean {
  return g.labels.includes(HUMAN_READ) && appliedBy(g.events, HUMAN_READ) === g.slug.split('/')[0]
    && g.receipts.some((r) => isObject(r) && r['context'] === READ_RECEIPT && r['state'] === 'success');
}

/**
 * The risk block of Qodo's PR summary comment on `head`. Only blocks in comments by Qodo's bot count, and
 * only those whose assessed-commit markers all name the head. None, an unreadable one or two that disagree
 * give null.
 */
function commentRisk(comments: readonly unknown[], head: string, slug: string): Risk {
  const marker = new RegExp(`<!-- https://github\\.com/${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/commit/([0-9a-f]{40}) -->`, 'g');
  const found = new Set<string>();
  for (const c of comments) {
    if (!isObject(c) || !isObject(c['user']) || c['user']['login'] !== QODO_BOT || c['user']['type'] !== 'Bot') continue;
    if (typeof c['body'] !== 'string') continue;
    for (const piece of c['body'].split(RISK_START).slice(1)) {
      const end = piece.indexOf(RISK_END);
      if (end < 0) continue;
      const block = piece.slice(0, end);
      const commits = [...block.matchAll(marker)].map((m) => m[1]!);
      if (!commits.length || commits.some((s) => s !== head)) continue;
      const levels = [...block.matchAll(RISK_SUMMARY)].map((m) => m[1]!);
      const level = levels.length === 1 ? RISK_TEXT.exec(levels[0]!)?.[1] : undefined;
      found.add(level ?? 'unreadable');
    }
  }
  const [only] = found;
  if (!only) return { level: null, why: `no Merge Risk assessed on ${short(head)}` };
  if (found.size > 1) return { level: null, why: `conflicting Merge Risk blocks on ${short(head)}` };
  if (only === 'unreadable') return { level: null, why: `unreadable Merge Risk on ${short(head)}` };
  return { level: only as RiskLevel, why: `Merge Risk ${only}` };
}

/** Qodo flags an incomplete read with `qar_operation_result_truncated` anywhere in the output. */
function truncated(v: unknown): boolean {
  if (!v || typeof v !== 'object') return false;
  return Object.entries(v).some(([k, x]) => (k === 'qar_operation_result_truncated' && x !== false && x !== null) || truncated(x));
}

/** What makes the export unreadable as evidence: each one fails the gate on its own. */
function problems(o: unknown, g: GateInput): string[] {
  const out: string[] = [];
  if (!SHA.test(g.head)) out.push('the head is not a full commit SHA');
  if (!isObject(o)) return [...out, 'the qodo export is not a JSON object'];
  if (truncated(o)) out.push('the qodo read is truncated (an incomplete read)');
  if (o['pr_url'] !== `https://github.com/${g.slug}/pull/${g.pr}`) out.push('the qodo export is for another PR');
  const runs = o['review_runs'];
  if (!Array.isArray(runs)) out.push('review_runs is missing');
  else {
    for (const r of runs) {
      if (!isObject(r) || typeof r['commit_sha'] !== 'string' || typeof r['status'] !== 'string') out.push('a review run lacks commit_sha or status');
      else if (!RUN_STATUSES.has(r['status'])) out.push(`unknown review run status ${quoted(r['status'])}`);
      else if (r['commit_sha'] === g.head && r['status'] === 'completed' && !(typeof r['review_effort'] === 'string' && (EFFORTS.has(r['review_effort']) || r['review_effort'] === 'skip'))) {
        out.push(`unknown review_effort ${quoted(r['review_effort'])} on the head`);
      }
    }
  }
  const findings = o['findings'];
  if (!Array.isArray(findings)) out.push('findings is missing');
  else {
    for (const f of findings) {
      if (!isObject(f) || typeof f['id'] !== 'string' || !FINDING_ID.test(f['id'])) out.push('a finding has no plain id');
      else if (typeof f['action_level'] !== 'string' || !SEVERITY.has(f['action_level'])) out.push(`finding ${f['id'].slice(0, 8)} has unknown action_level ${quoted(f['action_level'])}`);
      else if (typeof f['attribution_status'] !== 'string' || !(OPEN.has(f['attribution_status']) || SETTLED.has(f['attribution_status']))) {
        out.push(`finding ${f['id'].slice(0, 8)} has unknown attribution_status ${quoted(f['attribution_status'])}`);
      }
    }
  }
  return out;
}

interface Run { run_id?: unknown; commit_sha: string; status: string; review_effort?: unknown; started_at?: unknown }
interface Finding { id: string; title?: unknown; action_level: string; attribution_status: string }

/**
 * The gate's verdict on `head`. Pass needs both: a run on the head that completed with an effort other
 * than skip, and no action_required (High) or remediation_recommended (Medium) finding still open in
 * Qodo; plus a High or unknown Merge Risk only with the human's `human-read` label. A run still going on
 * the head is pending. Everything else fails, each reason listed.
 */
export function evaluateGate(g: GateInput): GateResult {
  const risk = mergeRisk(g.comments, g.labels, g.events, g.head, g.slug);
  const read = humanRead(g);
  // The tier before "Qodo approved", which needs the head's review to vouch for it (below).
  let tier: Tier = risk.level === 'Low' ? 'low' : risk.level === 'Medium' ? 'medium' : 'high';
  let o: unknown;
  try {
    o = JSON.parse(g.findings);
  } catch {
    o = null;
  }
  const bad = problems(o, g);
  if (bad.length) return { verdict: 'fail', reasons: bad, tier, waiting: false };
  const q = o as { review_runs: Run[]; findings: Finding[] };
  const onHead = q.review_runs.filter((r) => r.commit_sha === g.head);
  const running = onHead.find((r) => r.status === 'started');
  if (running) return { verdict: 'pending', reasons: [`Qodo review run ${String(running.run_id)} is still running on ${short(g.head)}`], tier, waiting: true };

  const fails: string[] = [];
  const reviews = onHead.filter((r) => r.status === 'completed' && EFFORTS.has(r.review_effort as string));
  const reviewed = reviews[0];
  // Supporting evidence only: Qodo's own label, applied after its latest review of this head started, so a
  // label left from an older head never counts for this one (Qodo PR #409 3c90b0f8's sibling).
  const approval = g.labels.includes(QODO_APPROVED) ? application(g.events, QODO_APPROVED) : null;
  // Every completed review of the head must carry a readable start, or none can vouch: an undated newer one
  // could follow the label (Qodo PR #393 5732d4b7).
  const starts = reviews.map((r) => epoch(r.started_at));
  const reviewedAt = starts.length && starts.every(Number.isFinite) ? Math.max(...starts) : NaN;
  const approved = approval?.by === QODO_BOT && Number.isFinite(reviewedAt) && epoch(approval.at) >= reviewedAt;
  if (tier === 'medium' && approved) tier = 'low';
  const skipped = onHead.find((r) => r.status === 'completed' && r.review_effort === 'skip');
  if (!reviewed) {
    fails.push(skipped ? `Qodo skipped the review of ${short(g.head)} (run ${String(skipped.run_id)}): a skip covers nothing`
      : onHead.length ? `no completed Qodo review of ${short(g.head)} (${[...new Set(onHead.map((r) => r.status))].join(', ')})`
        : `no Qodo review run on the head ${short(g.head)}`);
  }
  const blocking = q.findings.filter((f) => SEVERITY.get(f.action_level) !== 'Low' && OPEN.has(f.attribution_status));
  for (const f of blocking) {
    // A title is Qodo's text: one line, no control characters, before it reaches a terminal.
    const title = typeof f.title === 'string' ? `: ${f.title.replace(/\p{Cc}+/gu, ' ').slice(0, 120)}` : '';
    fails.push(`${SEVERITY.get(f.action_level)!} finding ${f.id.slice(0, 8)} is unsettled (${f.attribution_status})${title}`);
  }
  // AGENTS.md: dismissing an action_required finding needs the human's approval (Qodo PR #393 988ae540).
  const dismissedHighs = q.findings.filter((f) => f.action_level === 'action_required' && f.attribution_status === 'dismissed');
  if (!read) {
    for (const f of dismissedHighs) fails.push(`High finding ${f.id.slice(0, 8)} was dismissed: the human approves that by reading this head and adding the ${HUMAN_READ} label`);
  }
  if (tier === 'high' && !read) {
    fails.push(`${risk.level === 'High' ? risk.why : `${risk.why}, treated as High`}: the human reads this head first and adds the ${HUMAN_READ} label`);
  }
  if (fails.length) return { verdict: 'fail', reasons: fails, tier, waiting: !reviewed && !skipped };

  const low = q.findings.filter((f) => SEVERITY.get(f.action_level) === 'Low' && OPEN.has(f.attribution_status)).length;
  const reasons = [`Qodo review run ${String(reviewed!.run_id)} (${String(reviewed!.review_effort)}) completed on ${short(g.head)}`, 'no unsettled High or Medium finding'];
  if (low) reasons.push(`${low} Low finding${low === 1 ? '' : 's'} open, listed for the human (never blocks)`);
  if (dismissedHighs.length) reasons.push(`${dismissedHighs.length} dismissed High finding${dismissedHighs.length === 1 ? '' : 's'}, approved by the human's read (${HUMAN_READ})`);
  if (tier === 'low') reasons.push(risk.level === 'Low' ? risk.why : `${risk.why}, counted Low by the "${QODO_APPROVED}" label Qodo applied after reviewing ${short(g.head)}`);
  else if (tier === 'medium') reasons.push(`${risk.why}: a pass, flagged for the lead`);
  else reasons.push(`${risk.level === 'High' ? risk.why : `${risk.why}, treated as High`}, read by the human (${HUMAN_READ})`);
  return { verdict: 'pass', reasons, tier, waiting: false };
}

// ----- `npm run factory -- gate --pr <N> [--json]` -----

export const GATE_USAGE = `usage: agent-runner gate --pr <N> [--json] [--github <owner/repo>] [--repo <path>]

The qodo gate's verdict for PR N's current head: Qodo's review of that commit, its findings and its
Merge Risk, and the PR's labels (AGENTS.md "Definition of done"). Reads Qodo and GitHub only.
Merge Risk comes from Qodo's summary comment on the head; its "Merge Risk: <Level>" label can only raise
it, never decide alone. Qodo's labels count only when Qodo's bot applied them. A High or unknown Merge Risk,
or a dismissed High finding, fails until the human has read the head: the ${HUMAN_READ} label as the repo
owner last applied it (only the human adds it) and its ${READ_RECEIPT} receipt on that commit, which the
workflow posts when the owner adds the label (re-add it after a push). Until the workflow runs from main,
the human posts that receipt themselves:
  gh api --method POST repos/<owner/repo>/statuses/<head> -f state=success -f context=${READ_RECEIPT}
"${QODO_APPROVED}" counts a Medium Merge Risk as Low, only as Qodo applied it after its latest review of
the head started.
exit 0 pass, 1 fail, 2 pending or bad usage
`;

export interface GateDeps {
  exec: Exec;
  env: NodeJS.ProcessEnv;
  cwd: string;
  home: string;
  print: (text: string) => void;
  printErr: (text: string) => void;
}

const EXIT: Record<Verdict, number> = { pass: 0, fail: 1, pending: 2 };

function parseArgs(argv: readonly string[]): { pr: number; json: boolean; github: string | null; repo: string | null } | string {
  const a = { pr: 0, json: false, github: null as string | null, repo: null as string | null };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i]!;
    const v = argv[i + 1];
    if (x === '--json') a.json = true;
    else if (['--pr', '--github', '--repo'].includes(x)) {
      if (v === undefined || v.startsWith('--')) return `${x} needs a value`;
      i++;
      if (x === '--pr') a.pr = /^[1-9][0-9]*$/.test(v) ? Number(v) : -1;
      else if (x === '--github') a.github = v;
      else a.repo = v;
    } else return `unknown argument ${JSON.stringify(x)}`;
  }
  if (a.pr < 1) return a.pr ? '--pr takes a PR number' : '--pr <N> is required';
  return a;
}

/**
 * The PR's current head, labels and the head's commit statuses (`statusCheckRollup`'s StatusContext
 * entries, as `{context, state}` with GitHub's REST casing), or null if it couldn't be read.
 */
function readPr(stdout: string): { head: string; url: string; labels: string[]; receipts: { context: unknown; state: unknown }[] } | null {
  try {
    const p = JSON.parse(stdout) as { headRefOid?: unknown; url?: unknown; labels?: unknown; statusCheckRollup?: unknown };
    if (typeof p.headRefOid !== 'string' || !SHA.test(p.headRefOid) || typeof p.url !== 'string') return null;
    if (!Array.isArray(p.labels) || !Array.isArray(p.statusCheckRollup)) return null;
    const labels = p.labels.map((l) => (isObject(l) ? l['name'] : undefined));
    const receipts = p.statusCheckRollup.filter((c) => isObject(c) && c['__typename'] === 'StatusContext')
      .map((c) => ({ context: (c as Json)['context'], state: typeof (c as Json)['state'] === 'string' ? ((c as Json)['state'] as string).toLowerCase() : null }));
    return labels.every((l) => typeof l === 'string') ? { head: p.headRefOid, url: p.url, labels: labels as string[], receipts } : null;
  } catch {
    return null;
  }
}
type Json = Record<string, unknown>;

/** `gh api --paginate --slurp` pages (comments, events), flattened; null if unreadable. */
function readPages(stdout: string): unknown[] | null {
  try {
    const pages = JSON.parse(stdout) as unknown;
    return Array.isArray(pages) && pages.every(Array.isArray) ? (pages as unknown[][]).flat() : null;
  } catch {
    return null;
  }
}

export async function gateCommand(argv: readonly string[], d: GateDeps): Promise<number> {
  if (argv.includes('--help') || argv.includes('-h')) {
    d.print(GATE_USAGE);
    return 0;
  }
  const a = parseArgs(argv);
  if (typeof a === 'string') {
    d.printErr(`agent-runner gate: ${a}\n${GATE_USAGE}`);
    return 2;
  }
  const exec = guarded(d.exec);
  const env = runnerEnv(d.env);
  const cwd = a.repo ?? d.cwd;
  let slug = a.github;
  if (!slug) {
    const url = await exec('git', ['remote', 'get-url', 'origin'], { cwd, env, timeoutMs: 30_000 });
    slug = url.code === 0 ? slugFromRemote(url.stdout) : null;
  }
  if (!slug || !/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(slug)) {
    d.printErr(`agent-runner gate: ${slug ? `bad GitHub repo ${JSON.stringify(slug)}` : 'origin is not a GitHub remote; pass --github <owner/repo>'}\n`);
    return 2;
  }
  const cfg = defaults(d.home, cwd, cwd, slug);
  const gh = (args: string[]) => exec(cfg.gh, args, { cwd, env, timeoutMs: cfg.timeouts.gh });
  const prArgs = ['pr', 'view', String(a.pr), '--repo', slug, '--json', 'headRefOid,url,labels,statusCheckRollup'];

  const report = (head: string | null, r: GateResult): number => {
    if (a.json) d.print(`${JSON.stringify({ pr: a.pr, head, ...r })}\n`);
    else d.print(`qodo-gate #${a.pr}${head ? ` ${short(head)}` : ''}: ${r.verdict} (tier ${r.tier})\n${r.reasons.map((x) => `  - ${x}\n`).join('')}`);
    return EXIT[r.verdict];
  };
  const unread = (head: string | null, why: string) => report(head, { verdict: 'fail', reasons: [why], tier: 'high', waiting: false });

  const first = await gh(prArgs);
  const pr = first.code === 0 ? readPr(first.stdout) : null;
  if (!pr) return unread(null, `could not read PR #${a.pr} from GitHub${first.timedOut ? ' (timed out)' : ''}`);
  // GitHub's own spelling of owner/repo (a remote or --github may differ in case), which Qodo's export,
  // its comment markers and the owner's login use.
  const canonical = /^https:\/\/github\.com\/([A-Za-z0-9-]+\/[A-Za-z0-9._-]+)\/pull\/([1-9][0-9]*)$/.exec(pr.url);
  if (!canonical || Number(canonical[2]) !== a.pr || canonical[1]!.toLowerCase() !== slug.toLowerCase()) return unread(pr.head, `GitHub gave PR #${a.pr} an unexpected URL`);
  slug = canonical[1]!;
  const [qodo, comments, events] = await Promise.all([
    exec(cfg.qodo, ['read', 'pr-review-session', 'findings', '--pr-url', pr.url, '--extended', '--json'],
      { cwd, env, timeoutMs: cfg.timeouts.qodo }),
    gh(['api', '--paginate', '--slurp', `repos/${slug}/issues/${a.pr}/comments`]),
    gh(['api', '--paginate', '--slurp', `repos/${slug}/issues/${a.pr}/events`]),
  ]);
  if (qodo.code !== 0) return unread(pr.head, `qodo read failed (${qodo.timedOut ? 'timed out' : qodo.error ? 'did not start' : `exit ${String(qodo.code)}`})`);
  const thread = comments.code === 0 ? readPages(comments.stdout) : null;
  if (!thread) return unread(pr.head, 'could not read the PR comments from GitHub');
  const history = events.code === 0 ? readPages(events.stdout) : null;
  if (!history) return unread(pr.head, 'could not read the PR events from GitHub');
  // The verdict is for the head both reads saw: a push in between makes it pending, never another commit's pass.
  const again = await gh(prArgs);
  const now = again.code === 0 ? readPr(again.stdout) : null;
  if (!now) return unread(pr.head, `could not re-read PR #${a.pr} from GitHub`);
  if (now.head !== pr.head) return report(now.head, { verdict: 'pending', reasons: [`the head moved from ${short(pr.head)} during the read`], tier: 'high', waiting: true });
  return report(now.head, evaluateGate({
    findings: qodo.stdout, head: now.head, labels: now.labels, events: history, receipts: now.receipts, comments: thread, slug, pr: a.pr,
  }));
}
