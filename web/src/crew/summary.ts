// A teammate's AI summary in their crew panel (#208, U9): what the panel shows for an answer of POST
// /api/summary (checked as untrusted JSON by check.ts checkSummaryResult). Pure: no DOM. On demand only: the panel asks when the user presses
// "summarise", never on open, a rescan or a prefetch. The bullets are the agent's text, shown as plain text
// (textContent) and never parsed. Rule 6: the panel shows the commit range a summary covers, never a count of
// the person's commits, and nothing scores, ranks or compares them.
import type { AgentReason, SummaryResult } from '../../../src/core/contract/agent.js';
import { ViewError } from '../data/client.js';

/** What the panel's summary section shows. */
export type SummaryState =
  /** The "summarise" button, before anything was asked. */
  | { kind: 'idle' }
  /** Asked; the agent takes about 30 s (agent bridge §7: a real haiku call took 33 s). */
  | { kind: 'loading' }
  | { kind: 'ready'; bullets: readonly string[]; footer: string }
  /** Why there's no summary, in plain words, and whether pressing the button again can help. */
  | { kind: 'failed'; text: string; retry: boolean };

export const SUMMARY_IDLE: SummaryState = { kind: 'idle' };
export const SUMMARY_LOADING: SummaryState = { kind: 'loading' };
export const SUMMARY_BUTTON = 'summarise their recent work';
export const SUMMARY_WAIT = 'your agent is reading their recent commits… (about 30 s)';
/** Said once beside the button: what pressing it does, so nothing is sent unasked. */
export const SUMMARY_NOTE = 'sends their recent diffs to your own coding agent, never names or commit messages';

/** Each reason the agent can't help, said plainly with the next step. */
const REASONS: Readonly<Record<AgentReason, { text: string; retry: boolean }>> = {
  unasked: { text: 'AI is off: turn it on in help', retry: false },
  declined: { text: 'AI is off: turn it on in help', retry: false },
  'not-installed': { text: 'no coding agent found: install Claude Code, then try again', retry: true },
  'not-logged-in': { text: 'your agent is not logged in: run `claude` once in a terminal, then try again', retry: true },
  'too-old': { text: 'your agent is too old for this: update Claude Code, then try again', retry: true },
  'cap-reached': { text: "today's AI calls for this repo are used up; the cap is in help", retry: false },
  timeout: { text: 'your agent took too long; try again', retry: true },
  'invalid-output': { text: "your agent's answer did not check out, so it is not shown; try again", retry: true },
  'agent-error': { text: 'your agent stopped with an error; try again', retry: true },
  'not-sendable': { text: 'nothing of theirs can be sent: only secret, excluded or binary files changed', retry: false },
};

const short = (sha: string) => sha.slice(0, 7);

/** The line under the bullets: who wrote it, the commits it covers (a range, never a count: Rule 6), cached or recorded. */
export function summaryFooter(r: Extract<SummaryResult, { ok: true }>): string {
  const span = r.range.from === r.range.to ? `covers ${short(r.range.to)}` : `covers ${short(r.range.from)}…${short(r.range.to)}`;
  const how = r.recorded ? 'recorded' : r.cached ? 'cached' : null;
  return ['summary by your agent', span, ...(how ? [how] : [])].join(' · ');
}

/** What an answer (or a failed request) shows. */
export function summaryState(got: SummaryResult | Error): SummaryState {
  if (got instanceof Error) return { kind: 'failed', text: got instanceof ViewError ? got.title : 'something went wrong', retry: true };
  if (got.ok) return { kind: 'ready', bullets: got.bullets, footer: summaryFooter(got) };
  switch (got.error) {
    case 'unknown-head': return { kind: 'failed', text: 'the repository was rescanned; summarise again after the update', retry: true };
    case 'not-found': return { kind: 'failed', text: 'no summary for this crew member', retry: false };
    case 'not-sendable': return { kind: 'failed', text: REASONS['not-sendable'].text, retry: false };
    case 'unavailable': return { kind: 'failed', ...REASONS[got.reason] };
  }
}

/** The one line said when a summary arrives or fails; null while loading or idle. */
export function summaryAnnouncement(state: SummaryState): string | null {
  if (state.kind === 'ready') return `summary ready: ${state.bullets.length === 1 ? 'one point' : `${state.bullets.length} points`}`;
  if (state.kind === 'failed') return `no summary: ${state.text}`;
  return null;
}
