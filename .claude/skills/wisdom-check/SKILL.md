---
name: wisdom-check
description: Checks a ticket against the code before anyone builds it. Each claim the ticket makes about today's code, each acceptance criterion and each dependency is checked with Qodo's Codebase Wisdom read tools at the commit the work will start from. The output lists the wrong assumptions (each with file:line evidence), the missing acceptance criteria, and a verdict of ready, revise or unavailable. It never says ready without a completed check. Use it on every ticket before a feature agent is spawned for it. On revise, take the drafted revision to the human for approval before building.
compatibility: Claude Code in a Commet checkout or worktree (git, gh, Node 20+, Qodo CLI 2.x signed in). Read-only; network for gh and Qodo.
metadata:
  project: commet
  version: "1"
---

# wisdom-check: does the ticket match the code?

On #148, Codebase Wisdom found 5 wrong assumptions and 9 missing criteria before a line was written
(`<main>/.archive/docs/hackathon/day10-trace-148.md`, gate 1). After Nov 19 nobody ran the check again. This skill
makes it a standing step that the lead, or an agent the lead sends, runs on every ticket before build.
The autonomous runner is getting its own version of the check (open PR #395, `factory/`); this skill is for lead
sessions.

**Never:**
- call a Qodo write tool, `qodo review` or `qodo plan-review`;
- edit the GitHub issue, comment on it or label it;
- say `ready` for a claim nobody checked.

**Always:**
- run every Qodo call through `scripts/qread.sh`, which only runs `qodo read <codebase|pull-request|cross-repo> …`;
- name the commit everything was checked at.

## When
- **Every ticket, before build:** before the lead spawns a feature agent for it, and again only when the ticket's
  scope changes. (After a human-approved revision, #148 went straight to build without a second run.)
- **Not for:** a Qodo finding with a file and line (that goes to one agent with a failing test, AGENTS.md), or a
  docs-only change.

## Inputs
`$ARGUMENTS`: the issue number, plus an optional base branch. The default is the current session branch, the one
the feature agent's sandbox will start from.

## Steps

### 1. Preflight and pin the commit
```sh
Q=$(command -v qodo || echo ~/.qodo/bin/qodo); S=.claude/skills/wisdom-check/scripts/qread.sh
D=$($S init <N>)                              # a new private run directory; every later step writes only here
$Q --version                                  # 2.x needed
$Q read whoami --json                         # signed in; note the trace id it prints
git ls-remote origin refs/heads/<base>        # SHA: every code read names it with --ref <SHA>
gh issue view <N> --json number,title,state,body > $D/ticket.json
```
`init` prints a new directory each run (`mktemp -d`: mode 700, a random suffix, under `$TMPDIR` or `/tmp`), and
`qread.sh` refuses any directory that isn't one: a fixed `/tmp/wisdom-check-<N>` could be made first by another
local user, who could then read the answers. Keep `D` for the whole run, and name it in your report.
If the version is wrong, `whoami` fails, or the base branch isn't on origin, stop with verdict `unavailable` and
the reason. Don't log in or update the CLI from here; that's the human's call.

### 2. List what the ticket claims
Write each claim as one line in the report's working notes:
- **code claims:** "X does Y", "X is at file F", "the symptom is Z";
- **each acceptance criterion:** what it would test, and whether that test would fail today;
- **each dependency or order:** "#M first", "after #M", a branch or a SHA it names.

A ticket's line numbers and SHAs are claims too.

### 3. Check each claim with Qodo
```sh
$S $D <label> codebase grep      --repo <owner/repo> --ref <SHA> --pattern '<ERE>' [--path-glob '<glob>']
$S $D <label> codebase read-file --repo <owner/repo> --ref <SHA> --path <file> --start-line <a> --limit-lines <n>
$S $D <label> codebase get-issue --repo <owner/repo> --number <M>     # each ticket it depends on
$S $D <label> codebase get-pr    --repo <owner/repo> --number <M>     # each PR it names
$S $D <label> codebase list-prs  --repo <owner/repo> --state open     # who else is editing these files
$S $D <label> pull-request similar --repo <owner/repo> --query '<what the ticket does>'      # prior art
$S $D <label> pull-request review-history --repo <owner/repo> --file-path <file>             # past findings
```
- Narrow first (`grep`, `find`), then read only the lines you need.
- Every answer carries `sha` and `last_fetched_at`. The `sha` must equal the pinned SHA; if it doesn't, the mirror is
  stale: say so, and don't treat that read as evidence.
- Confirm each wrong assumption locally too, at the same SHA (`git show <SHA>:<file> | sed -n '<a>,<b>p'`). A
  finding is only as good as its line number.
- For open PRs that touch the same files, `gh pr view <M> --json files` and `gh pr diff <M>` are fine. They are
  local evidence, so say that in the report.
- Missing criteria come from the code the change will touch: every entry point to the behaviour, the tests that mock
  it, the contract and privacy tests it joins, AGENTS.md Rules 1, 2, 3 and 6, and past findings on those files.

### 4. Verdict
- **`ready`:** every claim was checked through a Qodo call that answered at the pinned SHA, all of them hold, and no
  acceptance criterion is missing.
- **`revise`:** at least one claim doesn't hold, or a criterion is missing. Claims left unchecked are listed too.
- **`unavailable`:** the preflight failed, or no claim is shown wrong but at least one couldn't be checked (a failed
  call, a stale mirror, a truncated result narrowed once and still truncated). Name each one.

A failed `pull-request` call on its own doesn't make a check unavailable when the code claims were all checked
through `codebase`. Record it under "Prior art and history" as **no review history**, never as "no prior findings".

### 5. Write the report
`$D/report.md`, in this order:
1. **Title, verdict and counts** in the first lines.
2. **Checked at:** the branch, the pinned SHA and the mirror's `sha` and `last_fetched_at`.
3. **Qodo:** the CLI version, the whoami trace, the call count and every failure with its `error_code`.
4. **Wrong assumptions:** each one quotes the claim, says what is true instead, and cites `path:line` with its call
   number (trace ids are in `calls.tsv`).
5. **Missing acceptance criteria.**
6. **Claims that hold.**
7. **Prior art and history.**
8. **Risks for later gates:** collisions with open PRs, findings Qodo is likely to raise.
9. **Not checked.**

Label code traces as traces, not reproductions (Rule 1). Use repo-relative paths only. Never copy prompt text or
agent-log text into the report (Rule 2).

### 6. Next step for each verdict
- **`ready`:** spawn the feature agent with the report's path in its prompt.
- **`revise`:** draft the revised ticket body at `$D/ticket-revised.md`, title unchanged, with
  the original body kept verbatim in `<details>`. List the decisions that need the human, each with a default. **Take
  it to the human.** After their approval the lead edits the issue (one GitHub edit) and records the decision in
  JOURNAL in one line. Build only then.
- **`unavailable`:** report it with its reasons. Building without the check is the human's decision, never a
  default.

The lead may copy the report into `<main>/.archive/docs/hackathon/evidence/wisdom-<N>.md`. Never overwrite an
existing file there.

## Gotchas
- **zsh doesn't split unquoted variables:** `R="--repo x"; qodo … $R` passes one argument, and the CLI says
  `unknown option '--repo x'`. Write the flags out.
- **The PR index holds only PRs merged into `main`.** `pull-request stats` showed 5 PRs on 2026-12-02, and none of
  the session-branch PRs. `review-history` and `by-file` answer `MT-NOT-FOUND` for most files. Use `codebase
  list-prs`, `get-pr` and `search-issues` for prior art on session-branch work.
- **`read-file` pages:** it returns `truncated: true` together with `next_start_line`. That's a page, and the
  script prints `more-from=<n>`. Only a `truncated` without it means a cut-off result.
- **The `pull-request` group has been down before** (`MT-UPSTREAM-DOWN` throughout #148's gate). Record the trace
  ids and go on with `codebase`.

## Demonstrated run (2026-12-02, #311)
Verdict `revise`: 3 wrong assumptions and 5 missing criteria in 24 calls (2 failed with `MT-NOT-FOUND`).

The ticket's symptom, "a planet click … would also answer the drill's planet step (`drill.focusChanged()`)", was
wrong. `focusChanged()` only re-renders the step text (`web/src/drill/panel.ts:132-134`); the step is answered by
the panel's own button (`:245-247`). Its third AC needed the chain panel, which exists only in open PR #299. The
report and the revised draft were left in `/tmp/wisdom-check-311/`.
