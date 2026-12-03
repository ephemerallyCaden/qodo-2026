// A teammate's AI summary in their crew panel (#208, U9): what the panel shows for an answer of POST
// /api/summary (checked as untrusted JSON by check.ts checkSummaryResult). Pure: no DOM. On demand only: the panel asks when the user presses
// "summarise", never on open, a rescan or a prefetch. The bullets are the agent's text, shown as plain text
// (textContent) and never parsed. Rule 6: the panel shows the commit range a summary covers, never a count of
// the person's commits, and nothing scores, ranks or compares them.
import type { AgentReason, NotSendableWhy, SummaryResult } from '../../../src/core/contract/agent.js';
import { SUMMARY_FOOTER } from '../../../src/core/summary-limits.js';
import { reasonText } from '../agent/reasons.js';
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

/** Pressing the button again can't help these: the day's cap, or nothing of theirs that may be sent. */
const FINAL: ReadonlySet<AgentReason> = new Set(['cap-reached', 'not-sendable']);
/** Their diffs, not a file, were refused, each for its own reason (the shared words, agent/reasons.ts, speak of a file). */
const NOT_SENDABLE: Readonly<Record<NotSendableWhy, string>> = {
  excluded: 'Nothing of theirs can be sent: only excluded, binary or unreadable files changed.',
  secret: 'Their changes hold a secret, so nothing of them is sent.',
  'too-large': 'Their changes are too large to send in one summary.',
  empty: 'Their changes have no text to summarise.',
};

/**
 * Each reason the agent can't help, in the plain words every AI feature shares (agent/reasons.ts), with the
 * next step. Pressing again re-asks the opt-in, so AI turned off ("unasked", "declined") can be turned on there.
 */
function reasonState(reason: AgentReason): Extract<SummaryState, { kind: 'failed' }> {
  if (reason === 'not-sendable') return { kind: 'failed', text: NOT_SENDABLE.excluded, retry: false };
  const r = reasonText(reason);
  return { kind: 'failed', text: `${r.text} ${r.next}`, retry: !FINAL.has(reason) };
}

const short = (sha: string) => sha.slice(0, 7);

/** The line under the bullets: who wrote it, the commits it covers (a range, never a count: Rule 6), cached or recorded. */
export function summaryFooter(r: Extract<SummaryResult, { ok: true }>): string {
  const f = SUMMARY_FOOTER;
  const span = `${f.covers} ${r.range.from === r.range.to ? short(r.range.to) : `${short(r.range.from)}…${short(r.range.to)}`}`;
  const how = r.recorded ? f.recorded : r.cached ? f.cached : null;
  return [f.by, span, ...(how ? [how] : [])].join(f.sep);
}

/** What an answer (or a failed request) shows. */
export function summaryState(got: SummaryResult | Error): SummaryState {
  if (got instanceof Error) return { kind: 'failed', text: got instanceof ViewError ? got.title : 'something went wrong', retry: true };
  if (got.ok) return { kind: 'ready', bullets: got.bullets, footer: summaryFooter(got) };
  switch (got.error) {
    case 'unknown-head': return { kind: 'failed', text: 'the repository was rescanned; summarise again after the update', retry: true };
    case 'not-found': return { kind: 'failed', text: 'no summary for this crew member', retry: false };
    case 'not-sendable': return { kind: 'failed', text: NOT_SENDABLE[got.why], retry: false };
    case 'unavailable': return reasonState(got.reason);
  }
}

/** The one line said when a summary arrives or fails; null while loading or idle. */
export function summaryAnnouncement(state: SummaryState): string | null {
  if (state.kind === 'ready') return `summary ready: ${state.bullets.length === 1 ? 'one point' : `${state.bullets.length} points`}`;
  if (state.kind === 'failed') return `no summary: ${state.text}`;
  return null;
}
