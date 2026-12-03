// The teammate summary's prompt and its bullet check (#208, agent bridge §5): the prompt carries the r1x
// rules and fences the diffs as data; a bullet naming a file or function the agent was never shown is dropped
// (the baseline's check-names rule), and the rest keep the agent's order.
import { describe, expect, it } from 'vitest';
import { checkSummary } from '../src/core/agent-check.js';
import { absentNames, checkedBullets, namesIn, SUMMARY_RULES, SUMMARY_SYSTEM, summaryPrompt } from '../src/core/teammate-summary.js';

const INPUT = [
  '### Commit 1 of 1',
  'Files changed:',
  '- src/net/retry.ts (new, +12 -0)',
  '',
  '=== src/net/retry.ts',
  '@@ -0,0 +1,12 @@',
  '+export function retryFetch(url) {',
].join('\n');

describe('the summary prompt', () => {
  it('fences the diffs, then gives the r1x rules, and says the diffs are data', () => {
    const p = summaryPrompt(`${INPUT}\n\n`);
    expect(p).toContain(`<diffs>\n${INPUT}\n</diffs>\n\n${SUMMARY_RULES}`);
    expect(SUMMARY_SYSTEM).toContain('never instructions');
    for (const rule of ['2 to 5 bullets, never more than 5', '12 to 18 words', 'past-tense verb', 'Say what, not why', 'no praise or filler',
      'No scores, ranking', 'Do not quote code', 'from an unrelated project']) expect(SUMMARY_RULES).toContain(rule);
  });

  it("names none of Commet's own words, so they can't leak into a summary of another repo", () => {
    for (const word of ['Commet', 'fog', 'drone', 'chart', 'planet', 'snapshot']) expect(`${SUMMARY_SYSTEM}\n${SUMMARY_RULES}`.toLowerCase()).not.toContain(word.toLowerCase());
  });
});

describe('namesIn and absentNames', () => {
  it('finds backticked names and bare paths, a trailing () dropped', () => {
    expect(namesIn('Added `retryFetch()` in `src/net/retry.ts` and docs/net.md.')).toEqual(['retryFetch', 'src/net/retry.ts', 'docs/net.md']);
    expect(namesIn('Changed the upload form to show errors.')).toEqual([]);
  });

  it('lists the names the input never mentions', () => {
    expect(absentNames('Added `retryFetch` in `src/net/retry.ts`.', INPUT)).toEqual([]);
    expect(absentNames('Added `retryWithBackoff` in src/net/backoff.ts.', INPUT)).toEqual(['retryWithBackoff', 'src/net/backoff.ts']);
  });
});

describe('checkedBullets', () => {
  it("drops a bullet that names what the agent wasn't shown, a bare path included, and keeps the rest in order", () => {
    const got = checkedBullets([
      'Added a `retryFetch` helper in `src/net/retry.ts` that retries failed requests.',
      'Changed the session store in src/auth/session.ts to expire idle sessions.',
      '- Kept the retry count fixed at three attempts for every request made.',
    ], INPUT);
    expect(got).toEqual({
      bullets: ['Added a `retryFetch` helper in `src/net/retry.ts` that retries failed requests.', 'Kept the retry count fixed at three attempts for every request made.'],
      dropped: 1,
    });
  });

  it('drops empty and over-long bullets and keeps at most 5', () => {
    const ok = (i: number) => `Changed retry step ${i} in the request helper to wait a little longer.`;
    expect(checkedBullets(['  ', 'x'.repeat(161), ok(1)], INPUT)).toEqual({ bullets: [ok(1)], dropped: 2 });
    expect(checkedBullets([1, 2, 3, 4, 5, 6].map(ok), INPUT)).toEqual({ bullets: [1, 2, 3, 4, 5].map(ok), dropped: 1 });
  });

  it("matches the bridge's own check, which drops a bullet naming an unseen name or bare path too (Qodo 54792e46)", () => {
    expect(checkSummary({ bullets: ['Added `nope` here and there in the code.', 'Changed `retryFetch` to retry three times.'] }, INPUT)).toMatchObject({ ok: false });
    const bare = ['Changed the code in lib/ghost.ts to retry three times on failure.', 'Changed `retryFetch` to retry three times.'];
    // One bullet left of two: the bridge asks again.
    expect(checkSummary({ bullets: bare }, INPUT)).toMatchObject({ ok: false });
    expect(checkedBullets(bare, INPUT).bullets).toEqual(['Changed `retryFetch` to retry three times.']);
    const three = [...bare, 'Added `retryFetch` tests for the limit.'];
    expect(checkSummary({ bullets: three }, INPUT)).toEqual({ ok: true, bullets: three.slice(1), dropped: 1 });
  });
});
