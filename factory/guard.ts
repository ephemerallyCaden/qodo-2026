// Runtime guardrails (R8). `guarded` wraps the runner's Exec, so every gh, git and qodo command
// it runs is checked before it starts: a bug elsewhere can't merge, push a protected branch,
// force-push, touch repo settings and secrets, or make a Qodo write. Every runner test goes through it too.
import { basename } from 'node:path';
import { LABELS } from './config.js';
import type { Exec } from './exec.js';

export class GuardError extends Error {}

const GH_ALLOWED = new Set([
  'issue list', 'issue view', 'issue edit', 'issue comment', 'issue create',
  'pr create', 'pr view', 'pr comment', 'pr list',
  'run view', 'label create', 'api',
]);
const GH_EDIT_FLAGS = new Set(['--add-label', '--remove-label', '--repo']);

export function assertGhAllowed(args: readonly string[]): void {
  const [a = '', b = ''] = args;
  const sub = a === 'api' ? 'api' : `${a} ${b}`;
  if (!GH_ALLOWED.has(sub)) throw new GuardError('gh: not a subcommand the runner uses');
  if (a === 'api') (b === '--method' ? assertApiReply : assertApiRead)(args.slice(1));
  if (sub === 'issue edit') assertRelabel(args.slice(2));
  if (sub === 'issue create') assertProposalCreate(args.slice(2));
}

/** Every move runner.ts's relabel() makes. Only the human approves a ticket or a proposal, and a proposal stays one (repeat-findings R7). */
const RELABELS = new Set([
  `${LABELS.ready} → ${LABELS.working}`, `${LABELS.working} → ${LABELS.done}`, `${LABELS.working} → ${LABELS.help}`, `${LABELS.ready} → ${LABELS.help}`,
]);

/**
 * The runner's only issue edit, its relabel: `<n> --repo <slug> --remove-label <l> --add-label <l>`,
 * each flag spelled out once in any order. The number comes first, so no flag can sit in its place.
 */
function assertRelabel(rest: readonly string[]): void {
  const [n = '', ...pairs] = rest;
  if (!/^[1-9][0-9]*$/.test(n)) throw new GuardError('gh issue edit takes one issue number first');
  const seen = new Map<string, string>();
  for (let i = 0; i < pairs.length; i += 2) {
    const [flag = '', value] = [pairs[i], pairs[i + 1]];
    if (!GH_EDIT_FLAGS.has(flag) || seen.has(flag) || value === undefined) {
      throw new GuardError(`gh issue edit may only relabel, with --repo, --remove-label and --add-label once each (argument ${i + 4})`);
    }
    seen.set(flag, value);
  }
  if (seen.size !== GH_EDIT_FLAGS.size) throw new GuardError('gh issue edit needs --repo, --remove-label and --add-label');
  // One whole label each way, never a list: gh reads these as CSV, so '"ready-for-agent"' would add it.
  if (!RELABELS.has(`${seen.get('--remove-label')} → ${seen.get('--add-label')}`)) {
    throw new GuardError(`gh issue edit only moves a ticket ${[...RELABELS].join(', ')}: the runner never adds ${LABELS.ready} or removes ${LABELS.proposal}`);
  }
}


// GitHub's owner and repo name characters; a repo of only dots would walk up the path.
const SLUG = '[A-Za-z0-9-]+/(?!\\.\\.?/)[A-Za-z0-9._-]+';
/** The only endpoints the runner reads: its login, an issue's events or comments, a commit's check runs, a PR's review comments. */
const GH_API_ENDPOINTS = [
  /^user$/,
  new RegExp(`^repos/${SLUG}/issues/[1-9][0-9]*/(?:events|comments)$`),
  new RegExp(`^repos/${SLUG}/commits/[0-9a-f]{40}/check-runs\\?per_page=100$`),
  new RegExp(`^repos/${SLUG}/pulls/[1-9][0-9]*/comments\\?per_page=100$`),
];
const GH_API_REPLY = new RegExp(`^repos/${SLUG}/pulls/[1-9][0-9]*/comments/[1-9][0-9]*/replies$`);

/**
 * The runner's one `gh api` write: a reply in a review thread of a PR (a dispute to @qodo on its
 * own PR; the runner names only its own), exactly `--method POST <endpoint> --input <file.json>`.
 * No other method, field flag or endpoint, so it can't edit, resolve or delete anything.
 */
function assertApiReply(rest: readonly string[]): void {
  const [m, method, endpoint = '', input, file = ''] = rest;
  if (rest.length !== 5 || m !== '--method' || method !== 'POST' || input !== '--input' || !RUN_FILE.test(file)) {
    throw new GuardError('gh api writes only as --method POST <review comment replies> --input <file.json>');
  }
  if (!GH_API_REPLY.test(endpoint)) throw new GuardError('gh api POST only replies to a review comment of a PR (repos/<o>/<r>/pulls/<n>/comments/<id>/replies)');
}
const GH_API_OPTIONS = new Set(['--paginate', '--slurp', '--jq']);

/**
 * `gh api` only in the shapes the runner makes (Qodo PR93 5543bffc): a GET of one listed endpoint
 * with at most `--paginate`, `--slurp` and `--jq <expr>`, each spelled out once. An allowlist, because
 * gh also takes `-XPOST`, `-X=POST`, `-fbody=x` and a leading slash, which a list of write flags missed.
 * Errors name the reason, never an argument, which could hold a token.
 */
function assertApiRead(rest: readonly string[]): void {
  const seen = new Set<string>();
  const endpoints: string[] = [];
  for (let i = 0; i < rest.length; i++) {
    const x = rest[i]!;
    if (!x.startsWith('-')) {
      endpoints.push(x);
      continue;
    }
    if (!GH_API_OPTIONS.has(x)) throw new GuardError(`gh api takes only --paginate, --slurp and --jq <expr>, spelled out (argument ${i + 2} is another option)`);
    if (seen.has(x)) throw new GuardError(`gh api takes ${x} once`);
    seen.add(x);
    if (x === '--jq' && rest[++i] === undefined) throw new GuardError('gh api --jq needs an expression');
  }
  if (endpoints.length !== 1) throw new GuardError(`gh api takes exactly one endpoint (got ${endpoints.length})`);
  if (!GH_API_ENDPOINTS.some((re) => re.test(endpoints[0]!))) {
    throw new GuardError("gh api reads only user, an issue's events or comments, a commit's check runs or a PR's review comments (?per_page=100), with no leading slash");
  }
}

const CREATE_FLAGS = new Set(['--repo', '--title', '--body-file', '--label']);

/**
 * The runner's only issue: a rule proposal (repeat-findings R7). Exactly `--repo`, `--title`,
 * `--body-file` and `--label rule-proposal`, each once: no other label, assignee, milestone or project.
 */
function assertProposalCreate(rest: readonly string[]): void {
  const seen = new Map<string, string>();
  for (let i = 0; i < rest.length; i += 2) {
    const [flag = '', value] = [rest[i], rest[i + 1]];
    if (!CREATE_FLAGS.has(flag) || seen.has(flag) || value === undefined) throw new GuardError(`gh issue create may only open a ${LABELS.proposal} issue (argument ${i + 3})`);
    seen.set(flag, value);
  }
  if (seen.size !== CREATE_FLAGS.size) throw new GuardError(`gh issue create needs ${[...CREATE_FLAGS].join(', ')}`);
  if (seen.get('--label') !== LABELS.proposal) throw new GuardError(`gh issue create may only add the ${LABELS.proposal} label`);
}

/** config.ts's session branch rule (`--base`), and the branch and ref names built from it. */
const SESSION = String.raw`session\/(?!\.)(?!.*\.\.)(?!.*\.$)(?!.*\.lock$)[A-Za-z0-9._-]+`;
const AGENT = String.raw`agent\/\d+-[a-z0-9]+(?:-[a-z0-9]+)*`;
const SHA = String.raw`[0-9a-f]{40}`;
const re = (body: string) => new RegExp(`^${body}$`);

/**
 * Every git call factory/ makes, as its call site spells it (#246), one argument per position: no
 * leading options such as `-c` (config the runner needs goes in GIT_CONFIG_* env), no extra flag,
 * remote, refspec or range. A denylist of subcommands let `fetch . HEAD:main`, `fetch --refmap=…`
 * and `worktree add -B main` through. A new call needs its shape here.
 */
const GIT_CALLS: (string | RegExp)[][] = [
  ['rev-parse', '--path-format=absolute', '--git-common-dir'], // cli: the git common dir
  ['remote', 'get-url', 'origin'], // cli: the GitHub slug
  ['fetch', 'origin', re(SESSION)], // runner work: the base, nothing else, into nothing local
  ['rev-parse', re(`origin\\/${SESSION}\\^\\{commit\\}`)], // runner work: the fetched base
  // runner work: the run's worktree, on a new agent branch, under .sandboxes, at the base by SHA.
  ['worktree', 'add', '--no-track', '-b', re(AGENT), /^\/[^\0\n]*\/\.sandboxes\/agent-[1-9][0-9]*(?:-[2-9])?$/, re(SHA)],
  ['rev-parse', '--absolute-git-dir'], // runner work: the worktree's git dir
  ['ls-remote', '--heads', 'origin', re(`refs\\/heads\\/${AGENT}\\*`)], // runner chooseBranch
  ['rev-parse', '--verify', '--quiet', re(`refs\\/heads\\/${AGENT}`)], // runner chooseBranch
  ['push', 'origin', re(`(?:HEAD|${SHA}):refs\\/heads\\/${AGENT}`)], // runner verifyAndPush: never main or a session branch, no +, no flag
  ['rev-list', '--count', re(`${SHA}\\.\\.HEAD`)], // runner verify
  ['merge-base', '--is-ancestor', re(SHA), 'HEAD'], // runner verify
  ['diff', '--name-only', '-z', '--no-renames', re(`${SHA}\\.\\.\\.HEAD`)], // runner verify (NUL-framed, #420)
  ['status', '--porcelain', '-z', '--ignore-submodules=all'], // runner verify (NUL-framed, #420)
  ['log', '--reverse', '--format=%s', re(`${SHA}\\.\\.HEAD`)], // runner openPr
  ['rev-parse', 'HEAD'], // runner revHead
  ['ls-remote', 'origin', re(`refs\\/heads\\/${SESSION}`)], // wisdom preview: the base's head, no fetch
];

const fits = (shape: (string | RegExp)[], args: readonly string[]) =>
  shape.length === args.length && shape.every((s, i) => (typeof s === 'string' ? s === args[i] : s.test(args[i]!)));

/** Refusals name the reason, never an argument, which could hold a token or a planted path. */
export function assertGitAllowed(args: readonly string[]): void {
  if (GIT_CALLS.some((shape) => fits(shape, args))) return;
  throw new GuardError(`git: not one of the runner's own ${args[0] === 'push' ? 'pushes (origin <HEAD or SHA>:refs/heads/agent/<N>-<slug>)' : 'calls'}, argument for argument`);
}

/** A JSON file the runner wrote: absolute, any characters but NUL and newlines. */
const RUN_FILE = /^\/[^\0\n]+\.json$/;

/** The only qodo writes: a run's PR Review Notes (factory/notes.ts), each flag once and nothing else. */
const QODO_WRITES: Record<string, Record<string, RegExp>> = {
  // Any absolute path, spaces included (Qodo PR #395 7405332f): the run dir sits under the checkout.
  'review-notes save-pr': { '--args-file': RUN_FILE, '--idempotency-key': /^[\w.:-]{8,128}$/ },
  'review-notes bind-pr': {
    '--notes-id': /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, '--pr-number': /^[1-9][0-9]*$/, '--idempotency-key': /^[\w.:-]{8,128}$/,
  },
};

/**
 * qodo through its read gateway (`qodo read …` runs only tools Qodo proved non-mutating), plus
 * the run's review notes: never `review`, `plan-review`, a dismissal, a rule or skill change, or a
 * forge write.
 */
export function assertQodoAllowed(args: readonly string[]): void {
  if (args[0] === 'read') return;
  const sub = args.slice(0, 2).join(' ');
  const flags = QODO_WRITES[sub];
  if (!flags) throw new GuardError("qodo: not allowed; the runner only reads (qodo read), and writes a run's review notes");
  const rest = args.slice(2);
  if (rest.at(-1) !== '--json') throw new GuardError(`qodo ${sub} must end with --json`);
  const seen = new Set<string>();
  for (let i = 0; i < rest.length - 1; i += 2) {
    const [flag = '', value = ''] = [rest[i], rest[i + 1]];
    if (!flags[flag] || seen.has(flag) || !flags[flag].test(value)) throw new GuardError(`qodo ${sub} takes only ${Object.keys(flags).join(', ')}, once each (argument ${i + 3})`);
    seen.add(flag);
  }
  if (seen.size !== Object.keys(flags).length) throw new GuardError(`qodo ${sub} needs ${Object.keys(flags).join(', ')}`);
}

/** Checks every gh, git and qodo command before it runs, also one sandbox-exec runs; anything else passes through. */
export function guarded(exec: Exec): Exec {
  return async (cmd, args, opts) => {
    const [name, inner] = basename(cmd) === 'sandbox-exec' ? [basename(args[2] ?? ''), args.slice(3)] : [basename(cmd), args];
    if (name === 'gh') assertGhAllowed(inner);
    if (name === 'git') assertGitAllowed(inner);
    if (name === 'qodo') assertQodoAllowed(inner);
    return exec(cmd, args, opts);
  };
}
