// The teammate summary's limits and defaults (#208; agent bridge §4, §5), in a module with no package
// imports: the view imports it (web/src/crew/), and the render stand-ins serve src/core unbundled, so
// nothing here may reach @noble or any other package (test/web/source.test.ts). agent-check.ts and
// teammate-summary.ts take theirs from here.

/** §5: a summary has 2 to 5 bullets of at most 160 characters each. */
export const MIN_BULLETS = 2;
export const MAX_BULLETS = 5;
export const MAX_BULLET = 160;

// ---- The summary's two defaults (lead, 2026-12-02; docs/contracts/agent-bridge.md §4) ----

/**
 * How many of a teammate's window commits a summary reads: the newest 60. Older ones are one line in the
 * agent's input only ("N older commits not shown"), never in the panel, and `range.from` is the oldest read.
 */
export const SUMMARY_COMMITS = 60;

/**
 * The panel's footer words. It names the range a summary covers (`covers abc1234…def5678`), never a count of
 * the person's commits (AGENTS.md Rule 6: no per-person total as a headline figure).
 */
export const SUMMARY_FOOTER = { by: 'summary by your agent', covers: 'covers', cached: 'cached', recorded: 'recorded', sep: ' · ' } as const;
