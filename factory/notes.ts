// The ticket's human decisions as Qodo PR Review Notes (the qodo-review-notes skill's "Decision"
// section), meant to keep Qodo from re-flagging settled decisions. Whether Qodo's reviewer reads
// published notes is undocumented and unconfirmed, so the run says only that they were published.
// Only for a ticket with a `## Decisions` section; nothing here can stop a run.
//
// The writes are `qodo review-notes save-pr` (saved and published at once, before the PR opens,
// for the verified head) and `bind-pr` (once it has a number): the only qodo writes
// factory/guard.ts allows, each with a fixed idempotency key per run. Every git field is given,
// and the CLI runs from HOME, so its local git capture never reads a checkout, least of all the
// agent's worktree.
import type { CheckResult } from './report.js';
import { firstJson, shortSha } from './review.js';
import type { Ticket } from './ticket.js';

export const PROVIDER = { provider: 'github', host: 'github.com' } as const;

export const resolveArgs = (slug: string) =>
  ['read', 'review-notes', 'resolve-repository', '--repo', slug, '--provider', PROVIDER.provider, '--provider-host', PROVIDER.host, '--json'];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Qodo's error code, if the output is one of its error envelopes. */
function qodoError(stdout: string): string | null {
  const o = firstJson(stdout) as { error?: { code?: unknown } } | null;
  return o?.error ? String(o.error.code ?? 'error') : null;
}

/** The registered repository id `resolve-repository` returns, or why there is none. */
export function repoRef(res: { code: number | null; stdout: string; timedOut: boolean }): string | { why: string } {
  if (res.timedOut) return { why: 'resolve-repository timed out' };
  const err = qodoError(res.stdout);
  const ref = (firstJson(res.stdout) as { repo_ref?: unknown } | null)?.repo_ref;
  if (err || res.code !== 0 || (typeof ref !== 'string' && typeof ref !== 'number')) return { why: `resolve-repository failed (${err ?? `exit ${res.code}`})` };
  return String(ref);
}

/** The notes id in a save receipt (searched a few levels down, as the receipt's shape isn't pinned), or why it failed. */
export function savedNotesId(res: { code: number | null; stdout: string; timedOut: boolean }): string | { why: string } {
  if (res.timedOut) return { why: 'save-pr timed out' };
  const err = qodoError(res.stdout);
  const o = firstJson(res.stdout);
  if (err || res.code !== 0 || !o) return { why: `save-pr failed (${err ?? `exit ${res.code}`})` };
  const find = (v: unknown, depth: number): string | null => {
    if (!v || typeof v !== 'object' || depth > 3) return null;
    for (const k of ['notes_id', 'notesId', 'record_id', 'recordId']) {
      const x = (v as Record<string, unknown>)[k];
      if (typeof x === 'string' && UUID.test(x)) return x;
    }
    for (const x of Object.values(v)) {
      const hit = find(x, depth + 1);
      if (hit) return hit;
    }
    return null;
  };
  return find(o, 0) ?? { why: 'save-pr gave no notes id' };
}

export function notesMarkdown(t: Ticket, decisions: string, head: string, checks: CheckResult[]): string {
  return [
    '## Intent',
    `Automated PR from the Commet agent runner for #${t.number}: ${t.title}.`,
    '',
    '## Decision',
    `The human owner made these decisions on #${t.number} (its \`## Decisions\` section) before the build, and the agent built to them.`,
    'They are settled: a finding that disagrees with a decision itself, rather than with how the code carries it out, is for the human, not a code change.',
    '',
    decisions,
    '',
    '## Validation',
    `The runner's own checks on \`${shortSha(head)}\`: ${checks.map((c) => `${c.check} ${c.ok ? 'passed' : 'failed'}`).join(', ') || 'none recorded'}.`,
  ].join('\n');
}

/** The `--args-file` object for `save-pr`: a new, published record for the verified head. */
export function saveArgs(o: {
  slug: string; ref: string; ticket: Ticket; decisions: string; branch: string; base: string; head: string; baseSha: string;
  checks: CheckResult[]; at: string; creationKey: string;
}): Record<string, unknown> {
  return {
    creation_key: o.creationKey,
    expected_revision: 0,
    publish: true,
    agent_name: 'commet-agent-runner',
    change_summary: `The human decisions on #${o.ticket.number}`,
    document: {
      provider: PROVIDER.provider, provider_host: PROVIDER.host,
      target_repo_ref: o.ref, head_repo_ref: o.ref, target_repo_path: o.slug, head_repo_path: o.slug,
      head_branch: o.branch, base_branch: o.base, commit_sha_at_update: o.head, base_commit_sha: o.baseSha,
      no_track_reason: 'One agent-runner ticket; the issue holds its context.',
      content_markdown: notesMarkdown(o.ticket, o.decisions, o.head, o.checks),
      validation_checks: o.checks.map((c) => ({ name: c.check, tested_commit_sha: o.head, performed_at: o.at, result: c.ok ? 'passed' : 'failed' })),
    },
  };
}

export const saveCommand = (file: string, key: string) => ['review-notes', 'save-pr', '--args-file', file, '--idempotency-key', key, '--json'];
export const bindCommand = (notesId: string, pr: number, key: string) =>
  ['review-notes', 'bind-pr', '--notes-id', notesId, '--pr-number', String(pr), '--idempotency-key', key, '--json'];

export type NotesResult =
  | { state: 'none' }
  | { state: 'recorded'; notesId: string; bound: number | null; bindError?: string }
  | { state: 'unavailable'; reason: string };

/** Why a `bind-pr` failed, or null if it bound. */
export function bindFailure(res: { code: number | null; stdout: string; timedOut: boolean }): string | null {
  if (res.timedOut) return 'bind-pr timed out';
  const err = qodoError(res.stdout);
  return err || res.code !== 0 ? `bind-pr failed (${err ?? `exit ${res.code}`})` : null;
}

export function notesLine(n: NotesResult | null): string {
  if (!n) return 'Review notes: not reached';
  if (n.state === 'none') return 'Review notes: none (the ticket has no `## Decisions` section)';
  if (n.state === 'unavailable') return `Review notes: unavailable (${n.reason})`;
  const bound = n.bound !== null ? `, bound to PR #${n.bound}` : `, not bound to the PR${n.bindError ? `: ${n.bindError}` : ''}`;
  return `Review notes: published (the ticket's decisions; notes \`${n.notesId.slice(0, 8)}\`${bound})`;
}
