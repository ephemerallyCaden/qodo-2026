// A teammate's summary in the crew panel (#208 AC 3, 5): the answer is checked as untrusted JSON, every
// refusal reads plainly with its next step, and the footer gives the range covered, never a count of the
// person's commits (Rule 6).
import { describe, expect, it } from 'vitest';
import { AGENT_REASONS, type NotSendableWhy, type SummaryResult } from '../../src/core/contract/agent.js';
import { checkSummaryResult } from '../../web/src/crew/check.js';
import { SUMMARY_IDLE, SUMMARY_LOADING, summaryAnnouncement, summaryFooter, summaryState } from '../../web/src/crew/summary.js';
import { reasonText } from '../../web/src/agent/reasons.js';
import { ViewError } from '../../web/src/data/client.js';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const OK: Extract<SummaryResult, { ok: true }> = { ok: true, bullets: ['Added a retry helper in the network client for failed calls.', 'Changed the menu copy to shorter words.'], range: { from: A, to: B, commits: 7 }, cached: false };

describe('checkSummaryResult', () => {
  it('takes a summary and every refusal with exactly their keys', () => {
    for (const v of [OK, { ...OK, cached: true }, { ...OK, recorded: true }, { ...OK, bullets: ['One point left after the check.'] },
      { ok: false, error: 'unknown-head', head: A }, { ok: false, error: 'not-found' }, { ok: false, error: 'not-sendable', why: 'secret' },
      ...AGENT_REASONS.map((reason) => ({ ok: false, error: 'unavailable', reason })), { ok: false, error: 'unavailable', reason: 'agent-error', detail: 'the agent exited 1' }]) {
      expect(checkSummaryResult(v), JSON.stringify(v)).toEqual({ ok: true, value: v });
    }
  });

  it('refuses anything else, with a reason', () => {
    const bad: unknown[] = [
      null, [], 'x', { ...OK, ok: 'yes' }, { ...OK, extra: 1 }, { ...OK, commits: 7 }, { ...OK, recorded: false }, { ...OK, bullets: [] },
      { ...OK, bullets: Array(6).fill('A point that is long enough to read.') }, { ...OK, bullets: ['x'.repeat(161)] }, { ...OK, bullets: ['  '] },
      { ...OK, bullets: ['line one\nline two'] }, { ...OK, bullets: ['bidi \u202e trick'] }, { ...OK, bullets: [7] },
      { ...OK, range: { from: A, to: B } }, { ...OK, range: { from: 'HEAD', to: B, commits: 1 } }, { ...OK, range: { from: A, to: B, commits: 0 } },
      { ...OK, cached: 'no' }, { ok: false, error: 'unknown-head' }, { ok: false, error: 'not-found', head: A }, { ok: false, error: 'not-sendable', why: 'big' },
      { ok: false, error: 'unavailable', reason: 'nope' }, { ok: false, error: 'unavailable', reason: 'timeout', detail: 'x'.repeat(201) },
      { ok: false, error: 'unavailable', reason: 'timeout', path: '/Users/me' }, { ok: false, error: 'boom' },
    ];
    for (const v of bad) {
      const r = checkSummaryResult(v);
      expect(r.ok, JSON.stringify(v)).toBe(false);
      if (!r.ok) expect(r.errors.length).toBeGreaterThan(0);
    }
  });
});

describe('summaryState', () => {
  it('shows the bullets with a footer of who wrote it and the range it covers, never a commit count', () => {
    const s = summaryState(OK);
    expect(s).toEqual({ kind: 'ready', bullets: OK.bullets, footer: 'summary by your agent · covers aaaaaaa…bbbbbbb' });
    expect(summaryFooter({ ...OK, cached: true })).toBe('summary by your agent · covers aaaaaaa…bbbbbbb · cached');
    expect(summaryFooter({ ...OK, recorded: true, cached: true })).toBe('summary by your agent · covers aaaaaaa…bbbbbbb · recorded');
    expect(summaryFooter({ ...OK, range: { from: B, to: B, commits: 1 } })).toBe('summary by your agent · covers bbbbbbb');
    expect(JSON.stringify(s)).not.toMatch(/\b7\b|commits/);
  });

  it('says each refusal plainly, with whether trying again can help', () => {
    const failed = (r: SummaryResult) => summaryState(r) as Extract<ReturnType<typeof summaryState>, { kind: 'failed' }>;
    const said = (r: Parameters<typeof reasonText>[0]) => `${reasonText(r).text} ${reasonText(r).next}`;
    // AI off: pressing again re-asks the opt-in, so it can be turned on there
    expect(failed({ ok: false, error: 'unavailable', reason: 'declined' })).toEqual({ kind: 'failed', text: said('declined'), retry: true });
    expect(failed({ ok: false, error: 'unavailable', reason: 'unasked' })).toEqual({ kind: 'failed', text: said('unasked'), retry: true });
    expect(failed({ ok: false, error: 'unavailable', reason: 'not-logged-in' }).text).toContain('Run `claude` in a terminal');
    expect(failed({ ok: false, error: 'unavailable', reason: 'timeout' }).retry).toBe(true);
    expect(failed({ ok: false, error: 'unavailable', reason: 'cap-reached' }).retry).toBe(false);
    expect(failed({ ok: false, error: 'not-sendable', why: 'excluded' })).toMatchObject({ retry: false, text: expect.stringContaining('Nothing of theirs can be sent') });
    expect(failed({ ok: false, error: 'unavailable', reason: 'not-sendable' })).toEqual(failed({ ok: false, error: 'not-sendable', why: 'excluded' }));
    expect(failed({ ok: false, error: 'unknown-head', head: A })).toMatchObject({ retry: true, text: expect.stringContaining('rescanned') });
    expect(failed({ ok: false, error: 'not-found' }).retry).toBe(false);
    for (const reason of AGENT_REASONS) {
      const s = failed({ ok: false, error: 'unavailable', reason });
      expect(s.text.length, reason).toBeGreaterThan(10);
      expect(s.text, reason).not.toMatch(/undefined|\[object/);
    }
  });

  it('says why their changes were refused, each for its own cause, never one for another (7ec2ff90, 7de38808)', () => {
    const said: Record<NotSendableWhy, string> = {
      secret: 'Their changes hold a secret, so nothing of them is sent.',
      excluded: 'Nothing of theirs can be sent: only excluded, binary or unreadable files changed.',
      'too-large': 'Their changes are too large to send in one summary.',
      empty: 'Their changes have no text to summarise.',
    };
    for (const [why, text] of Object.entries(said) as [NotSendableWhy, string][]) {
      const r: SummaryResult = { ok: false, error: 'not-sendable', why };
      expect(checkSummaryResult(r), why).toEqual({ ok: true, value: r });
      expect(summaryState(r), why).toEqual({ kind: 'failed', text, retry: false });
    }
  });

  it('turns a failed request into a plain failure that can be retried', () => {
    expect(summaryState(new ViewError("Couldn't reach the Commet server for /api/summary."))).toEqual({ kind: 'failed', text: "Couldn't reach the Commet server for /api/summary.", retry: true });
    expect(summaryState(new Error('/Users/me/secret'))).toEqual({ kind: 'failed', text: 'something went wrong', retry: true });
  });

  it('announces an answer in one line, and nothing while idle or loading', () => {
    expect(summaryAnnouncement(SUMMARY_IDLE)).toBeNull();
    expect(summaryAnnouncement(SUMMARY_LOADING)).toBeNull();
    expect(summaryAnnouncement(summaryState(OK))).toBe('summary ready: 2 points');
    expect(summaryAnnouncement(summaryState({ ok: false, error: 'unavailable', reason: 'timeout' }))).toBe('no summary: The agent took too long to answer. Try again.');
  });
});
