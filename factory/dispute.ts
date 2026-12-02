// Disputes through @qodo: when the agent rejects a Qodo finding with evidence, the runner replies
// in that finding's review thread on the run's own PR, addressed to @qodo, and records Qodo's
// answer, or that none came, in the run log. A rejected High still stops for the human; this
// only puts the evidence in front of Qodo where the finding lives, instead of a fix round.
import type { Disposition } from './agent.js';
import { isHigh, type Finding } from './review.js';
import { defuseMentions } from './ticket.js';

export interface ReviewComment {
  id: number;
  in_reply_to_id?: number | null;
  user?: { login?: string } | null;
  body?: string;
}

/** The pages of `gh api --paginate --slurp …/pulls/<n>/comments?per_page=100`, flattened; null if unreadable. */
export function reviewComments(stdout: string): ReviewComment[] | null {
  try {
    const v = JSON.parse(stdout) as unknown;
    const flat = (Array.isArray(v) ? v : [v]).flatMap((p) => (Array.isArray(p) ? p : [p])) as unknown[];
    return flat.every((c) => !!c && typeof c === 'object' && Number.isInteger((c as ReviewComment).id)) ? (flat as ReviewComment[]) : null;
  } catch {
    return null;
  }
}

/** Qodo's thread for each finding: its top-level comment links `app.qodo.ai/findings/<id>`. */
export function threadOf(comments: ReviewComment[], bot: string, findingId: string): number | null {
  const link = `app.qodo.ai/findings/${findingId}`;
  const root = comments.find((c) => c.user?.login === bot && !c.in_reply_to_id && (c.body ?? '').includes(link));
  return root ? root.id : null;
}

/** Qodo's first answer in `thread` after the runner's reply `after`, as one line. */
export function answerIn(comments: ReviewComment[], bot: string, thread: number, after: number): string | null {
  const a = comments.filter((c) => c.user?.login === bot && c.in_reply_to_id === thread && c.id > after).sort((x, y) => x.id - y.id)[0];
  if (!a) return null;
  const text = (a.body ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > 600 ? `${text.slice(0, 600)}…` : text || '(empty reply)';
}

/** Mentions in the agent's text would notify people: only the runner's own @qodo may. */
const defuse = defuseMentions;

export function disputeBody(f: Finding, d: Disposition, round: number, runId: string): string {
  const quote = defuse(d.reason.trim()).split('\n').map((l) => `> ${l}`).join('\n');
  return [
    `@qodo The agent runner's agent rejected this finding in fix round ${round}, with this evidence:`,
    '',
    quote,
    ...(d.fix.trim() ? ['', `Its note: ${defuse(d.fix.trim())}`] : []),
    '',
    'Does the finding still stand? If it does, please say what the evidence misses.',
    '',
    `<sub>Posted by the Commet agent runner (run \`${runId}\`).${isHigh(f) ? ' An `action_required` finding the agent rejects still goes to the human.' : ''}</sub>`,
  ].join('\n');
}

export interface Dispute {
  finding: string;
  /** Qodo's thread, or null when none links this finding (nothing was sent). */
  thread: number | null;
  /** The runner's reply, or null if it couldn't be posted. */
  reply: number | null;
  at: number;
  answer: string | null;
}

/** The comment the POST returned, or null. */
export function postedId(stdout: string): number | null {
  try {
    const id = (JSON.parse(stdout) as { id?: unknown }).id;
    return Number.isInteger(id) ? (id as number) : null;
  } catch {
    return null;
  }
}

export function disputesLine(ds: Dispute[], waitMin: number): string {
  if (!ds.length) return 'Disputes through @qodo: none';
  const one = (d: Dispute) => `\`${d.finding.slice(0, 8)}\` ${d.thread === null ? 'not sent (no Qodo thread for it)'
    : d.reply === null ? 'not sent (the reply failed)' : d.answer !== null ? 'answered (see the run log and the thread)' : `no reply in ${waitMin} min`}`;
  return `Disputes through @qodo: ${ds.map(one).join('; ')}`;
}
