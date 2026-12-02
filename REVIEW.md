# REVIEW.md

Qodo already imports `AGENTS.md`: its Rules 1–7, with their "Applies to" paths and "Checked by" lines, are the
review standard. This file doesn't restate them. It says where review should look hardest, how much evidence a
claim needs, and the few things not to raise. Nothing here narrows Rules 1–2, a security issue or a bug. If an
item below seems to, ignore the item and report the finding.

## Focus

These are the project's costliest mistakes, the most expensive first.

1. **False reassurance (Rule 1).** Look for any path that ends in `human`, "charted", clear fog or a drawn link
   without the evidence the rule names. Look for every `continue`, `catch`, size cap or unreadable input that
   neither widens a blind span nor bumps a counter. On Day 1 the commit guarantee broke 12 ways, all of them
   silent drops or missing inputs.
2. **Privacy and local-first (Rule 2).** Report a log read outside the field allowlist, and any prompt, code or
   absolute path in an output. For every new or changed route, `fetch`, socket or child process, check four
   things: it binds loopback only; it sits behind the Host, same-origin and token checks; it makes no outbound
   request; and it never echoes input unescaped. Report a gap as a finding that cites the route.
3. **Nondeterminism (Rule 3).** Report a clock, unseeded randomness, `localeCompare` or a locale-dependent order
   that reaches a snapshot, a layout or a frame.
4. **Git output framing (Rule 7).** Report a path-listing git call without `-z`, a record split on a marker byte,
   or a path token that gets trimmed. When a fix lands, check its sibling calls in the same file too. The first
   framing fix missed one (#24).
5. **Pixel and palette (Rules 4–5).** Qodo can't see renders, so the diff is the only check. Report
   antialiasing, linear filtering, mipmaps, a stock lit material, an extra light, a post pass, easing on
   planetary motion, a colour literal outside a palette module, or pure black.
6. **Output rewards (Rule 6).** Report any score, streak, ranking, per-person count, or a per-session number
   used to rank or compare sessions. Also report any way to clear fog other than review.
7. **Siblings of a fix.** When a PR fixes a finding, check the same pattern everywhere else in the files the PR
   touches. On PR #199, round 2 found 3 new High findings, all of them siblings of round 1's fixes.
8. **Guards.** A guard that has to hold (`factory/guard.ts`, `.claude/hooks/agent-guard.mjs`) must be an
   allowlist. All 25 guard findings on #93, #150 and #237 hit denylist code, and none hit an allowlist
   (AGENTS.md, "Working efficiently").

## Requirements

The spec for a PR is the linked issue's `## Acceptance criteria` section, the issue it names with `Closes #N`.
Treat each criterion there as a requirement. In the review, cite each one as met or missing, with the file and
line that meets it or the gap. A criterion the PR description reports as met but the code doesn't meet is a
Requirement gap. If no issue is linked, or the issue has no `## Acceptance criteria` section, say so once
instead of guessing at requirements.

## Evidence bar

- **Formulas.** Before you call a numeric or shader formula inverted, shifted or out of range, work out its
  value at both ends of its input and quote those values in the finding. Two High findings were false
  positives for lack of this check, and the human approved dismissing both. On PR #225, f3c7c1f6 read the
  refog test backwards. On PR #230, 9761c8da took the jitter's −0.5 for a shift of the clump shares. Tests
  now pin both.

## Don't flag

Each item names the case that is still a finding, and the record behind it.

1. **A contract amendment the lead directed** in `docs/contracts/*.md` or `src/core/contract/*`. Don't flag it
   when the ticket or the PR description records the decision and the amendment is in its own commit. It can
   also be in the fix commit, when splitting it out wouldn't compile. **Still flag** a contract change that no
   ticket or PR description explains.
   *Record:* PR #167 3cf28853 (`intentional`: a contract-only commit would fail the typecheck); the #148 local
   review's 4b12cbc1 (dismissed); the human's Day 11 instruction (wiki `.pr_agent.toml` 6a02198, JOURNAL
   2026-11-22), moved into this file.
2. **`fibonacciCell` in `src/core/contract/layout.ts`.** It is the locked contract's one shared geometry helper,
   which `layout()` and the renderer both use, not logic leaking into a contract. **Still flag** any other
   function body in a contract file.
   *Record:* PR #93 24331ca0, an `action_required` finding the human waived as `intentional` on 2026-11-11
   (JOURNAL, gate 4).
3. **Golden text twins with a recorded reason.** `twinText()` regenerates the `test/golden/render/*.txt` twins
   from their PNGs. When a commit in the PR carries a `Golden-Update: <reason>` line, don't report the twins as
   hand-edited or unexplained. **Still flag** a golden that changes with no such line in any of the PR's
   commits, or a golden that no longer matches what the code renders.
   *Record:* PR #155 7629eab1 and PR #225 31ee527d, both `false_positive`. Each set of twins came from
   unchanged PNGs, and #225's reason line is in ca05791.
