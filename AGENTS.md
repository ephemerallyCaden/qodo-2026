# AGENTS.md: Commet house rules

For every coding agent, reviewer and Qodo. Everyone follows Setup, Testing and PRs, then the rules for their work:
- **Coding rules (1–3, 7–15):** changes to `src/**`, `test/**` or CI. Rule 12 also covers every doc that says what CI, lint or a test enforces.
- **Art rules (4–5):** anything that renders: renderer, shaders, mockups.
- **Design rules (6):** anything that shapes what the user sees or how Commet motivates them.

## What we're building
**Commet** is a local-first, pixel-art 3D explorer for developers who work with AI coding agents. `commet scan` reads a git clone and the machine's agent session logs (Claude Code today) to find which commits an agent wrote, even under a human's account. Each directory becomes a system of planets, one per file. Code a session creates starts hidden; you chart it by reviewing the change or answering one question about it.

## Setup
Node ≥ 20.19, npm. From the repo or worktree root:
```sh
npm ci && npm run build      # CLI entry: dist/cli.js
```

## Testing
CI runs `npm ci` → build → typecheck → lint → test on Node 20 and 22, plus render and goldens, in about a minute on every PR and session-branch push. **CI is the full gate** by convention: no ruleset or branch protection requires any check. Locally, check only what you touched:
```sh
npx vitest run test/<file>.test.ts     # the tests you touched or added
npm run typecheck && npm run lint      # fast; before you report
node dist/cli.js scan --out /tmp/snap.json   # manual smoke test in any clone
```
- Don't run the full `npm test` or `test:render` locally when a PR will follow: the lead pushes the branch, opens the task PR, and CI runs everything. If CI fails, the task goes back to the agent. (On 2026-11-11, 8 full suites queued behind the shared lock at load average 28, while CI took a minute.)
- A full local run is for work that gets no PR (a debugger's reproduction) or when CI is down. Use `lockf -k /tmp/commet-fullsuite.lock npm test` then, and never put targeted runs under that lock.
- If a file times out under load, re-run that file alone, not the suite.
- One test: `npx vitest run -t "<name>"`.
- **Never run `commet scan`, `commet chart`, `commet open` or `commet hook` against this repo from a worktree or sandbox** without a throwaway clone. `--out` writes nothing under `.git/commet` (#115, #154); still never run commet against the shared state from a sandbox without a temp clone, because a scan without `--no-ingest` reads agent logs. Every worktree shares the main repo's `.git/commet/`, which is the human's own state (saved roots, chart progress, events). Check `git rev-parse --git-common-dir` first; use a temp repo or a clone for experiments.
- Test temp dirs come only from `tempDir()` / `realTempDir()` in `test/fixtures/tmp.ts` (ESLint bans named `mkdtemp` and `mkdtempSync` imports from `fs` under `test/`; a namespace or default `fs` import isn't caught). Each file's dirs are removed after it, pass or fail; a run fails if any is left (in CI, also on any other new `commet-*` dir). The hook timeout is a 300 s hard cap (`vitest.config.ts`).
- Goldens (`test/golden/`) change only on purpose: `UPDATE_GOLDEN=1 npm test`, plus a `Golden-Update: <reason>` commit line.
- **One local `qodo review` round before reporting a task that gets a PR** (agents the lead spawns; the agent runner's sandboxed tasks can't reach Qodo and skip it, see "Agent runner"): `~/.qodo/bin/qodo review --base "$(git merge-base HEAD origin/<session branch>)" --fast --json`, in the foreground with a 10-minute timeout, redirected to a temp file. Fix its valid High and Medium findings with a failing test first, and copy the export to the main checkout's `.archive/docs/hackathon/evidence/`, named as in "Working with Qodo", so the sweep counts it. One round only: no second round to re-check the fixes, since the PR review is still the gate. Work that gets no PR, or a PR whose review came back `skip`, gets its one round under the definition of done. (On #16, six local rounds took over 2 hours. One round costs minutes, and each PR fix round costs a 10–20 minute re-review; Rules 8–12 hold the classes that kept coming back.)
- `commet scan` exit codes: 0 ok, 1 internal, 2 usage, 3 shallow clone, 4 not a repo / no HEAD, 5 state error.

## Working efficiently
For the lead and every agent. Each rule replaced a measured cost (triage, 2026-11-11).
- **No warmup turns.** Put the task in the spawn prompt. Warmups wait for MCP tools to load, and these agents use the `gh` and `qodo` CLIs. On Day 6 each one cost a 2–3 minute round-trip and a duplicate report.
- **Point, don't paste.** Spawn prompts name files and line ranges. Agents read the last ~40 lines of `JOURNAL.md`, or `grep` it for their ticket, never the whole file. The lead keeps it to the current day and moves older entries to `.archive/journal/`. (It had grown to 196 KB, about 50K tokens a read.)
- **One report.** Send the final report once with SendMessage, then end the turn with one line: the idle notice repeats your last message.
- **Sandboxes without the network.** If `package-lock.json` matches the session worktree's, `cp -cR <session-worktree>/node_modules .` (5.6 s, no extra disk on APFS) instead of `npm ci`. Network outages stalled agents mid-install on 11-07, 11-09 and 11-11, and 11 sandboxes left about 5 GB free.
- **No review sweeps inside a task.** Skip `/simplify`, `/code-review` and other multi-agent reviews: each one starts four more agents on an already loaded machine, and Qodo reviews the PR anyway.
- **One agent per Qodo finding.** A finding with a file and line goes to one agent, which proves it with a failing test and fixes it in the same sandbox. A separate debugger is for symptoms with no known cause, like a human's bug report or a failure nobody can explain.
- **The lead trusts CI after a fast-forward.** A `--ff-only` merge publishes the commit CI already tested on the PR, so the lead doesn't re-run the suite locally; the session-branch CI run covers it. Re-run locally only after the lead rebased or resolved a conflict.
- **Close in one step.** When a completion report says nothing is pending, the lead merges and sends the shutdown in the same turn. Later corrections are a new task.
- **Journal entries are one or two lines.** 174 entries ran over 400 characters.
- **Agent bans are hooks, not just prompt text.** `.claude/agents/{feature-agent,debugger,scout,bar-raiser}.md` run `.claude/hooks/agent-guard.mjs` before every Bash (and the debugger's Edit/Write) call: feature agents can't push (`send-pack` too), run a git alias, move or delete a branch (`update-ref`, `branch -f|-m|-d`, `checkout -B`, `fetch . HEAD:main`), or publish (`npm pub` too), and run gh only from the scouts' read-only list (otherwise a denylist). Scouts and bar-raisers run only a listed set of read-only commands, subcommands and options, and write only by redirect into a temp dir; debuggers add test runs, `test/probes/` scripts and test-path commits, and write only under `test/` or temp. Anything off the list, an abbreviated option too, is blocked. It reads the command line only, so what an allowed program does by its own code or config (a test, a probe, git config) isn't covered; the lead's diff review still is.
- **A guard that has to hold is an allowlist** of the exact command shapes its code makes, refusing anything else, as the read-only roles' hook and `factory/guard.ts`'s `gh api` and `gh issue edit` do. A denylist of known-bad spellings, like the feature role's hook, is only an accident guard; the OS sandbox is the boundary. (Day 19: all 25 Qodo guard findings, on #93, #150 and #237, hit denylist code and none an allowlist, so #240's list of spellings was rejected.)

## Dev tips
- `JOURNAL.md` and `.archive/` are gitignored and missing from worktrees. Use the main checkout: `$(git rev-parse --path-format=absolute --git-common-dir)/..`.
- Reproduce bugs on the commit the human is running, not your branch.
- Render tests must fail on a blank frame. One once passed after a shader compile error.
- Local servers bind `127.0.0.1` and read their port from `PORT` (VS Code often holds 5181).
- `CLAUDE_CONFIG_DIR` points `commet scan` at fixture transcripts.

## Working with Qodo
- Qodo can't see images. Report visual results in PRs as text: test output, pixel and colour counts.
- A skipped review looks like a clean one. Before merging, confirm the head commit was reviewed: `qodo read pr-review-session findings --pr-url <url> --extended` must list a `review_runs[]` entry with `commit_sha` equal to the head, `status: completed` and `review_effort` other than `skip`. `review_complete` is not a signal. PR #9 and PR #27 were merged on `skip` runs.
- Keep `ignore_bot_pr = false`, or agent PRs go unreviewed.
- A teammate waits for its own Qodo review (local or PR) in the **foreground**: one blocking poll loop, checking every 30 s, with up to a 10-minute timeout. If the timeout hits, it re-checks the status. A background poll that finishes doesn't wake an idle teammate; on Day 8–9 two finished reviews sat unread for 25–60 minutes.
- Fix every finding from one review round in one push. Each push starts a new PR review (10–20 minutes), so fixing findings one at a time costs a review each.
- Don't post `/review` to refresh a finding that's already fixed. Record the evidence and ask the human for a waiver (PR #67: two re-runs repeated the stale text).
- **Run the review loop after every push to a PR.** Start a background watcher for Qodo's review of the exact head SHA (`gh pr view <N>`, or `get-pr-review-findings` via `qodo read`). Give it a 30-minute timeout. On a timeout or a failed command, report "review incomplete", never "clean". An empty findings list counts only once the review is confirmed complete on that SHA. Then, for each finding:
  1. **Validate it first.** Qodo is sometimes wrong. Confirm it with a failing test or a concrete trace through the code (the `qodo-review-resolver` workflow does this with citations).
  2. **Real:** fix it with a test that fails without the fix, amend the PR's commit, and `git push --force-with-lease` to the same PR.
  3. **Wrong or out of scope:** record a reason and the evidence (`false_positive`, `intentional`, `deferred`, `rejected`); deferred findings get an issue, and if unsure, ask `@qodo`. Agents may dismiss recommendations themselves. Dismissing an `action_required` finding needs the human's approval, recorded in JOURNAL.
  4. Repeat until the latest head's completed review meets the definition of done below, then report. `action_required` is High and `remediation_recommended` is Medium, so both must be fixed or disputed with evidence; only `informational` (Low) is optional.
- Export findings to `.archive/docs/hackathon/evidence/pr<N>-qodo-review-r<round>-comments.json`.
- **A repeated finding becomes a rule proposal; the human decides.** Each runner tick records the Qodo findings on the owner's PRs and the local `qodo review --json` exports in `.archive/docs/hackathon/evidence/`, and groups them by the mistake they make. Name an export `t<N>-local-r<round>.json` for ticket N, or `<branch>-local-r<round>.json`, so it counts as its ticket's. When one mistake reaches 3 findings from at least 2 tickets, the runner opens one `rule-proposal` issue: the findings, the shared mistake, a draft rule, any Qodo rule that already covers it, and acceptance criteria for the AGENTS.md change. Later findings of that mistake comment on it. The human adopts it by labelling it `ready-for-agent` (the runner then writes the change as a PR) or rejects it by closing it. An agent whose local review repeats a mistake it has already seen here still says so in its report.

### Definition of done (the saved quality gate)
Applies to every coding task, in the PR review loop above and in any local `qodo review`. A `skip` review covers nothing: if Qodo skips a PR (it does for docs-only diffs), the lead runs one local `qodo review` of the PR's diff and applies the gate to that. The runner can't, so it stops with "review skipped" (not done) and the lead takes over. Qodo types: Bug, Rule violation, Requirement gap. Qodo's findings carry `action_level` and no separate High/Medium/Low field, so our mapping is: `action_required` = High, `remediation_recommended` = Medium, `informational` = Low. (The mapping is ours: the tools return `action_level` only, while Qodo's PR comments show the severity. Any other `action_level` value means stop and ask the human.)
- **Must settle before "done":** every valid High and Medium finding, Medium Bugs included. Settle = fixed with a test that failed first, or disputed with evidence recorded in Qodo (`false_positive`, `intentional`, `deferred`, `rejected`; deferred gets an issue). The runner records its dispositions in its run log and PR comment instead; the lead copies them into Qodo before merging. Dismissing an `action_required` (High) finding still needs the human's approval, recorded in JOURNAL.
- **Never blocks, always reported:** Low findings are listed for the human; a Low Rule violation is left unchanged unless the human says otherwise.
- **The report accounts for everything:** each finding as fixed / disputed (with evidence) / Low flagged, the checks run and their results, and the latest completed review. For a PR it states the reviewed commit and the current head, and they must match.
- **Report "not done", with the blocker, when:** a High or Medium finding is unresolved; the review is incomplete or covers an older head; a check failed, or a local check the task needed was skipped (a CI job skipped by its own `if:`, like `goldens` on push runs, is not a failure); or the same finding comes back twice with no progress (stop, don't buy more passes); or, after 2 fix rounds, a re-review or a full local review still finds new valid High or Medium findings. The loop isn't converging, so stop and hand the list to the human, who decides the next round (#148 stopped twice this way).
- Where a task PR follows, the gate applies to the PR review (Review Resolver), not a local one. CONSTITUTION gate 4 still governs `main`.

## Agent runner (`factory/`)
Dev tooling, not Commet: Rule 2's "no GitHub posts" covers the product, not this or the project skills in `.claude/skills/**` (their GitHub writes are on the lead's own PRs: `@qodo` disputes, and Review Notes are opt-in per PR; the human, 2026-12-03). The runner's only GitHub writes, all made with the human's own gh login:
- labels on issues the owner opened and last labelled, re-checked just before the claim (`ready-for-agent` → `agent-working` → `agent-done` / `agent-needs-help`);
- comments on that issue and on the PR the run opened;
- pushes to `agent/<N>-<slug>` and one PR per run against the session branch;
- `rule-proposal` issues for repeated findings (the only issues it creates) and comments on them (see "Working with Qodo").

It never merges, pushes `main` or a session branch, force-pushes, or edits repo settings or secrets. It never edits AGENTS.md or Qodo rules, never closes a proposal or removes its `rule-proposal` label, and never adds `ready-for-agent` to anything; a proposal the human labels `ready-for-agent` is a ticket like any other (runtime guard: `factory/guard.ts`). It keeps Rule 2's local-data rules: no absolute paths in output or posts, an agent's Bash commands kept only as regex categories, logs only under `.git/factory/`.

The agent runs sandboxed (`factory/sandbox.ts`). Its Bash commands, and everything they start, run in Claude Code's sandbox, passed with `--settings`. The runner's own `npm ci`, install scripts and checks get the same limits under `sandbox-exec`. Both deny:
- reads of `~/.aws`, `~/.ssh`, `~/.qodo`, the gh config dir, `~/.docker`, `~/.kube`, `~/.config/gcloud`, `~/.azure`, `~/.gnupg` (and wherever their env vars move them), `~/.npmrc`, `~/.netrc`, git's credential files, Claude Code's credential and account files, the runner's state (`.git/factory/`, with its local config and logs), and any machine-specific paths in the local runner config;
- network access except localhost (`npm ci` runs with `--ignore-scripts`, so no repo code runs while the registry is reachable);
- writes outside the worktree, temp dirs and the shared `.git`, and always to `.git/factory/` (the runner's state and installed copy), the worktree's `.git` file, the shared `.git`'s `commondir` and `config.worktree`, and each worktree's `commondir`, `gitdir` and `config.worktree` (which would point git at a config the agent wrote).

Under `sandbox-exec` the shared `.git` is narrower still: only the object store, this run's own `worktrees/<id>/` and its own branch's ref and reflog, so install scripts and checks can't move another branch, a tag, a remote ref, `packed-refs` or the main checkout's HEAD. The agent's own Bash can't write those tags, remote refs, `packed-refs` or the main checkout's HEAD, index, `ORIG_HEAD` and `FETCH_HEAD` either. But Claude Code's `denyWrite` can't carve one path out of a denied one, so it can still write other branches under `refs/heads/`. The runner pushes only the commit it verified, by SHA, and stops if HEAD moves while its checks run.

The file tools have Read deny rules for the same paths and can't write outside the worktree. Agent calls load only the user's own settings, none from the worktree. So does the findings sweep's judge, a tool-less call run from HOME, never from the temp dirs agent-run code can write. The runner's own git in the worktree runs sandboxed too, pinned to the git dir it recorded before the agent ran. Only the push runs outside the sandbox: from the main checkout, of the verified commit by SHA. The agent gets an allowlisted environment, with no tokens, keys or agent sockets. Before claiming a ticket, the runner proves both sandboxes with a canary file it creates. If that self-test fails, or an agent call can't start its sandbox, the ticket gets `agent-needs-help` and a reason; nothing ever runs unsandboxed.

Machine-specific values live in the local runner config, `<git-common-dir>/factory/local.json`: untracked, beside the runner's state (which neither sandbox can read or write), never in a work tree. A tick claims nothing without it (pre-flight fails with "local config: none"), so a missing file never quietly weakens the sandbox; `{}` keeps only the generic denies. Every key is optional. `agentCli` is the agent CLI's path (default `~/.local/bin/claude`). `credentials`, `{cookieJar, domain, cookie, minHours}`, is a freshness check: a claim needs `minHours` left on that cookie in that Netscape cookie jar, and the jar itself is denied to both sandboxes. Without `credentials`, pre-flight skips the check and an expired login shows when the agent call fails. `denyReads` lists extra paths both sandboxes deny, each with everything under it. `checkTimeoutMinutes` overrides the check timers by check (`npmCi`, `build`, `typecheck`, `lint`, `test`), in minutes above 0 and at most 120 (defaults 10, 10, 10, 10 and 20). `wipLimit` is the WIP limit in open PRs into the base, a whole number (default 0, off). An agent CLI outside HOME and the repo shows as `<agent-cli-dir>` in logs, posts and output. Paths must be absolute and normalised; an unknown key or a bad value refuses `tick`, `sweep` and `install` (exit 2), never `uninstall` or `labels`. Write it before installing: the installed copy reads it on every tick.

Installing it is the lead's job, without asking the human. Whenever a change to `factory/` merges into the session branch, the lead runs `npm run factory -- install --interval 900 --base <current session branch>` from an up-to-date checkout of that branch (with `npm ci` first). The job ticks every 15 minutes, and `--base` is the only week-specific setting: when work moves to a new session branch, reinstall with the new `--base`. The installed copy in `.git/factory/bin` only updates on install, so skipping this leaves an old runner ticking. The human may still uninstall it at any time.

What a run does besides build and fix (defaults in `factory/config.ts`, the logic in `factory/runner.ts`):
- **Wisdom first.** Before any worktree or agent, a Codebase Wisdom check reads the ticket's claims and criteria against the code at the fetched base: up to 20 `qodo` reads in 8 minutes, then one tool-less judge call of at most $1. Wrong assumptions or missing criteria go on the issue and stop the run with `agent-needs-help`; a tool error or a timeout is "unavailable" and the run goes on, never "passed".
- **WIP limit.** With `wipLimit` open PRs into the base, a tick claims nothing and logs `idle: wip`. It is 0, off, unless the local config sets `wipLimit`.
- **Check timers.** Each of the runner's checks has a hard timer: `npm ci` and `npm rebuild`, build, typecheck and lint 10 minutes each, `npm test` 20 (the local config's `checkTimeoutMinutes` overrides them). One that runs out stops the run ("check timed out: <name>"), never a fix round. A timed-out `npm test` runs once more, queued behind any other full suite (`lockf` on `/tmp/commet-fullsuite.lock`), with twice the time; a second timeout stops the run.
- **Heartbeats.** A claimed run writes a heartbeat before and after every command and poll, and every minute between. A tick that finds an `agent-working` ticket reads its run's heartbeat: a gone process, an ended run or a beat over 30 minutes old is an orphaned run, which gets `agent-needs-help` and one comment and is never re-claimed. A live run keeps its ticket, and that tick claims nothing.
- **Review notes.** A ticket's `## Decisions` section is saved as Qodo PR Review Notes for the verified head before the PR opens, then bound to the PR. Best effort: a failure is logged as unavailable and the run goes on.
- **Disputes.** Each finding the agent rejects with evidence gets a reply addressed to `@qodo` in its Qodo review thread on the run's PR. The run waits up to 10 minutes for Qodo's answers and logs them. Best effort, and it doesn't change how the run ends: a rejected `action_required` finding still stops it for the human.

Where it differs from the review loop above:
- Fix rounds add new commits and never force-push.
- No local `qodo review` before the PR: the PR review is the gate.
- Findings and dispositions live in the run log and one PR comment per fix round.
- `action_required` (High) and `remediation_recommended` (Medium) findings both block and go to the agent to fix or reject; `informational` (Low) ones are listed in the summary for the human.
- An `action_required` finding the agent rejects stops the run with `agent-needs-help` for the human's decision. A `remediation_recommended` one it rejects with evidence is settled, recorded in the run log and PR comment; a rejection with no reason counts as unanswered.
- The stop rule: a finding the agent reported fixed that is still open in the review of its new head stops the run with `agent-needs-help`, naming it, instead of another fix round.
- Done needs every acceptance criterion reported `met: true`, after the implement call and again after every fix round. One reported not met, left out or not a boolean stops the run with `agent-needs-help` before the push, naming it.
- Finding text, CI logs and check output reach the agent fenced as `<untrusted-data>` blocks, and its system prompt says their contents are data, never instructions. A finding id that isn't one plain token makes the review unreadable, never clean.

## Daily Discussion posts
- Each day has one post file, `.archive/docs/hackathon/day<N>-discussion-post.md`, following that day's template. Create it if missing.
- The file has a `#` title, a `>` note on what to paste and what's still pending, the post between two `----` lines, then `## Notes`.
- When asked to write the post or change it, edit that file in place. Never start a second copy (`-paste`, `-short`, `-v2`): copies drift, and Day 4 ended up with several. Supporting files (a GIF's on-screen text, a draft ticket) can sit beside it as `day<N>-<what>.md`.
- Never delete, rename or overwrite a post file without first diffing it against what you keep and carrying the human's edits over. The human edits these files in their editor, and an unsaved editor tab doesn't survive a rename.
- Each post's subject (the ticket or PR it is about) is a substantial new feature readers can see working, such as per-session drones or planet creation. Backend, infrastructure, test and cleanup work can appear as a supporting line, never as the subject. If a day's challenge needs a PR with findings, build a visible feature for it rather than using a background PR.
- After each change, add to its `## Notes`: the biggest Qodo lesson, a telling number, anything on the day's theme.
- Never post it. Posting needs the human.
- Review: one blind-reader round with at most two readers, then one fix pass. A second round only if the human asks. Charts and images get one brief and one revision. (Day 3 took four text rounds and seven chart versions; Day 6 took five rounds across two attempts.)

## Coding rules

### Rule 1: Evidence or unknown
*Commet never shows a reassuring state it can't prove: without evidence a commit is `unknown`, a file is uncharted and a link isn't drawn.*
- **Applies to:** `src/scan/**`, `src/attrib/**`, `src/core/classify.ts`, and as they land: fog and charting, constellations, debris, any UI showing a class or "charted" state.
- **Rule:**
  - Only `classify()` produces `human`, and only when all hold: the author is you; a session log covers the time; that log fully parsed; not a merge; no agent ran the commit; under 30% of lines matched agent edits.
  - A file is charted only after its diff was opened or its question answered. Any later change refogs it.
  - Constellations and "usually changes with X" flags need their documented threshold.
  - No silent drops: every `continue`, `catch`, size cap or unreadable input widens a blind span or bumps a visible counter.
  - New inputs go through the deciding function and get a row in its test table.
- **Why:** a false reassurance clears fog over code nobody reviewed, the worst bug Commet can have. On Day 1 the commit guarantee broke 12 ways (Qodo 3, bar-raiser 3, Qodo on the fix 6), every one a silent `continue` or a missing input.
- **Checked by:** `test/classify.test.ts`, `test/never-human.test.ts`; in review, any unrecorded drop or bypass of the deciding function.

### Rule 2: Private by construction
*Read agent logs only through the field allowlist, output no prompts, code or absolute paths, and send nothing off the machine.*
- **Applies to:** `src/attrib/parsers/**` and any new log reader, all output (snapshot, stdout, stderr, status messages), and the future `src/server/**`. Not `factory/**` or `.claude/skills/**`: dev tooling, not Commet. See 'Agent runner' below.
- **Rule:**
  - Read only named fields. Never read, store, hash or output prompt or message text, `originalFile`, `last-prompt`, `history.jsonl`, `file-history/`, `attachment` or `api-request*`. Bash commands may only be regex-tested, then discarded.
  - Refuse symlinks before reading; re-check the realpath against the deny list.
  - No absolute paths in any output.
  - No telemetry, uploads, remote servers or GitHub posts. GitHub API calls are read-only and opt-in. The only server, `commet open`, binds 127.0.0.1 with a Host check, a per-launch token and no CORS.
  - Every new log field gets a privacy canary.
  - **Containment registry (#459).** A change that adds or alters a way agent or untrusted code runs (a spawn or env builder, a sandbox profile or deny list, an agent definition, a hook matcher, an MCP connection, a browser page under test) adds or updates its row and canaries in the containment test in the same PR; an escape finding gets a canary that reproduces it first. This bullet also covers `factory/**` and `.claude/**`: the dev tooling that launches agent and untrusted code, despite the dev-tooling exemption above. This bullet also covers `factory/**` and `.claude/**`: the dev tooling that launches agent and untrusted code, despite Rule 2's dev-tooling exemption above.
- **Why:** the logs hold prompts, secrets and whole files; Commet is only trustworthy if provably local. Qodo's first review found two leaks: a symlink exposing denied logs, and metadata carrying an absolute path.
- **Checked by:** `test/privacy.test.ts` (canaries, absolute paths); from R14, a server security suite. The containment registry is not enforced yet (#459): the containment test isn't written.

### Rule 3: Same input, same output
*No clocks, unseeded randomness or locale ordering in pipeline, layout or render code: same input, same bytes, same pixels.*
- **Applies to:** `src/core/**`, `src/scan/**`, `src/attrib/**`, and layout and render code as it lands.
- **Rule:**
  - No `Math.random`, `Date.now`, `new Date()`, `performance.now` or `localeCompare`. Use the seeded PRNG; sort by codepoint.
  - Same repo and logs → byte-identical snapshot. Same snapshot, camera and frame → identical pixels.
- **Why:** the factory verifies the product with goldens, and a planet that moves between runs breaks the user's mental map.
- **Checked by:** ESLint bans in `src/core`, `src/scan`, `src/attrib`, `web/src` and the render stand-in, golden byte compares, render goldens (`npm run test:render`), and a scan-twice SHA-256 test.

### Rule 7: NUL-framed git output
*A repository path can hold any byte except NUL, so git output that lists paths is read with `-z` and parsed by position on `\0`, never framed by another byte; patch text, which can hold NUL too, is parsed by its hunk counts.*
- **Applies to:** the scanner and attribution code (`src/scan/**`, `src/attrib/**`): every git call whose output lists repository paths (`--name-only`, `--name-status`, `--numstat`, `--raw`, `ls-tree`, `ls-files`, `grep`) or carries patch text (`-p`).
- **Rule:**
  - A path-listing git call passes `-z` and separates `--format` fields with `%x00`; no `%x01`, `%n` or other byte frames a record or a field that can hold a path.
  - The NUL tokens are parsed in order, a commit header recognised by its position (such as an empty token where a status or path would be) and each status taking its one or two paths, never by first splitting the output into commit chunks on a marker byte.
  - A path token is never trimmed, stripped or rewritten; the only byte dropped is the one newline git writes after a format line's closing NUL, before its first path or status.
  - Only a final header field may lack its closing NUL (an empty last commit has no paths after it), and only when it is complete and well-formed (e.g. a full 40-hex SHA); a malformed final header or any other unterminated token is a cut-off record, refused or counted under Rule 1, never half-read.
  - Patch text (`-p`) can't be NUL-framed, because a text diff can itself hold NUL (past git's 8,000-byte binary check, or under a `diff` attribute) and U+0001: it is read line by line and the `@@` hunk counts tell content from headers. Paths come from the NUL-framed `--raw -z` listing, paired with the patch's sections in order (`src/scan/diff.ts`), or from the C-quoted `+++ b/…` header via `headerPath` (`addedLines`, `src/scan/repo.ts`); the `--- a/…` header is never read. A deleted file (`+++ /dev/null`) needs no path there: `addedLines` keeps only added lines and a deletion has none, and an added line with no path marks its commit incomplete (Rule 1).
  - Each new parser of path-bearing output gets a failing-first test whose filename contains U+0001, a newline and a tab.
- **Why:** git-output framing broke parsing 5 times in 3 days, all caught by Qodo: three U+0001 splits (PR #3, #16 local r2 and r4), a stripped leading newline (#16 local r1) and a dropped final record (PR #20 r2). The first fix missed its sibling in the same file (#24), and two new parsers copied the `%x01` pattern two days later.
- **Checked by:** the U+0001 fixtures in the scan tests; `npm run lint`, which bans a U+0001 string, template or regex (`'\x01'`, `'\u0001'`, the raw byte) and a `%x01` format in `src/scan` and `src/attrib` (`test/lint.test.ts`); in review, any path-listing git call without `-z`. A lint for a path-listing git argv without `-z`, and the U+0001 ban over all of `src/**` and `factory/**`, are on the unmerged branch feature/rule-enforcement-7-10-12 (#142, closed not planned; tracked in #424).

### Rule 8: Async state survives a retry
*Persist before you change state, never let optional work block required work, wire cancellation before you start, and keep missing, partial and failed apart from empty, whole and done.*
- **Applies to:** request handlers, jobs and sweeps, view loaders, and any code that reads saved state, an optional route or dataset, a truncated read or a child process's output, including recovery and adoption paths: `src/server/**`, `src/state/**`, `src/scan/**`, `src/cli/**`, `src/agent/**`, `web/src/**`, `factory/**`.
- **Rule:**
  - **Durable write first (#292).** Await the durable write before changing in-memory state (advancing, flagging, deleting), so a retry with the same id still works. An external send (a comment, an issue) is made idempotent with a marker, or recorded only after delivery is confirmed. A recovery marks done only what the recovered artefact actually contains. (`factory/repeats.ts` in PR #99, `src/server/quiz.ts` in PR #288; also PR #296.)
  - **Optional never blocks required (#282).** An optional request or step never sits in a required `Promise.all` and is never awaited before required data is passed on. It has a timeout, its own rejection handling, and its own `try/catch` around every throwing call, setup included (opening a repo, reading config, planning). (`loadOnce()` waiting on fog in PR #93, fog in the demo title's `Promise.all` in PR #249, `offerHooks` outside its `try/catch` in PR #274; also PRs #273, #285.)
  - **Cancellation before start (#289).** Every subprocess and long async read gets the governing `AbortSignal` or deadline before any other `await`. Work started early or in parallel is aborted or awaited on every failure path, a sibling's rejection included. A timeout reaches every descendant, settles on the deadline itself (never on `'close'`) and destroys the pipes. (`fetchQodo` in PR #35, `readDiff` and `realExec` in PR #93, `readImports` in PR #281; also PR #286.)
  - **Failed is not empty (#253).** A read of saved state, an optional dataset or route, or a command's output returns a separate absent, legacy or failed case (`undefined` vs `[]`, a status union, `needsRescan`, an `unreadable` count). Never fold `null` or a failure into `[]` or a default at the read boundary; only a documented unset signal (git's exit 1) maps to empty. (Legacy roots, co-change in the demo in PR #249, debris's config reads in PR #248; also PRs #275, #280, #281, #286, #295.)
  - **Truncated means unread (#291).** Check the `truncated` flag or limit before using a result. Only items that end strictly before the cut are read. The item at the cut is labelled cut or left out, and items past it are unread. A placeholder field (`binary: false`, empty hunks) is never filtered as if it were known: refuse it and count it. Nothing partly read passes, clears or is summarised as whole. (`readSections` in `src/state/teammate-summary.ts`, #208, PR #286; `startFile` and `startDebrief` in `src/server/quiz.ts`, PR #288.)
  - **Positive state only on complete evidence (#303).** Seen (haze), clear, charted, debriefed and passed need proof that the user saw every relevant change up to the revision shown; without it the file stays fogged. A file with no chart, open or quiz record is fogged. An untraceable lineage gap after the last evidence keeps it uncertain. A mode-only or empty-hunk diff doesn't count as seeing a change. A session is debriefed only when every file it changed is clear at the current HEAD. (`src/core/fog/index.ts` and `web/src/model/review.ts`, #201, PR #219; `web/src/drones/controller.ts`, #213, PR #300.)
  - **Read the record, don't infer it (#278).** Whether something exists or was decided (first run, a baseline, a granted or declined consent) comes from the persisted record that owns it, never from snapshots, windowed lists, flags on items in view or session arrays that start empty. Every stored value is handled (`declined` stops a re-prompt as `granted` does), and seeded demo state survives the client's start. (`baselineState`, #75, PR #108; `fogNow` in PR #249; `ensureAgentConsent`, #202, PR #276; also PRs #288, #300.)
- **Why:** 38 Qodo findings in 19 PRs by 2026-12-02. A crash could post duplicate GitHub comments (PR #99), and a failed write lost a user's quiz pass or flag (PR #288). A stalled fog request kept a loaded map from drawing (PR #93), and a hook-planning error stopped the map opening (PR #274). A failed scan left import reads running (PR #281). A git config read failure listed a custom default branch as debris, with a `git branch -d` command (PR #248). A half-read diff reached the agent as whole (PR #286). Sessions read as debriefed with files still fogged (PR #300), and a declined consent card kept reopening (PR #276). Each is Rule 1's false reassurance arriving through timing or a dropped case.
- **Checked by:** not enforced by a tool. Each change adds its own tests for these cases: a throw or hang at each `await`, a failed and a legacy read, the item at the cut, and each negative evidence case. In review, at each `await`: if the process dies or this throws here, what does the next attempt see? And if this optional call never resolves, does the required path still finish?

### Rule 9: One rule, one place
*An input check, a model-output contract and a failure category each live in one place that every layer uses; model output and egress pass the full check before they are stored, shown or sent.*
- **Applies to:** any input checked in more than one layer (server guard and core parser, response builder and client checker, UI limits and server text rules, reader and loader of saved data); every parser of model or agent output; every egress path (network calls, `gh`, `qodo`, `claude -p` or any network-capable CLI, its stdin, a child's env); and every mapping of a lower-layer failure to a user-facing category, message or exit code.
- **Rule:**
  - **One check, one module (#171).** Write an input check once and have every layer import or derive it. A layer that must keep its own (a browser `maxLength`) matches it exactly: ranges, length unit (code points, not UTF-16 units), optional and legacy fields, uniqueness. Changing a check means finding its other copies in the same change. (File ids in `src/server/guard.ts` vs `parseChartAction` and legacy `source.roots`, PR #93; beacon `maxLength`, #79; duplicate file ids, #148, PR #167; also PRs #227, #273, #276, #288, #299.)
  - **Model output fully checked (#277).** Enforce every constraint the schema states (counts, ranges, lengths, characters), and ground every cited file or path in the diff or repo, bare as well as backticked, before the value is stored, cached, shown or published. Only the checked value moves on, never the raw output. (`parseDraft()` in `factory/judge.ts`, PR #99; `checkSummary` and the bridge's cache, #202, PR #276; also PRs #273, #288, #295.)
  - **Egress gated at the call site (#287).** Consent is checked at the exact call. Content and diffs, caller-provided ones included, are checked by path against the scan exclusions and secret-path rules, not only by content patterns. A child's env is built from an allowlist: no `ANTHROPIC_*`, `AWS_*`, `GOOGLE_APPLICATION_CREDENTIALS` or proxy variables unless the feature documents why. "Nothing leaves the machine" is printed only when no egress-capable path can run; otherwise say what will be contacted. (Quiz, debrief and summary sends and forwarded env vars, PR #273; `teammateSummary` and a `.env` diff, #202, PR #276; `--with-qodo`, PR #274; also PR #285.)
  - **One cause, one category (#293).** Map each distinct failure cause to the documented category whose recovery advice fits, and carry the upstream `why` or `detail` through to the code that picks the message. No catch-all that gives every failure one specific category: an unexpected crash is an internal error (exit 1). A cause with no category gets one, or a generic message with the detail. (A crashed take as `scene-unreachable`, PR #199; every `not-sendable` as `excluded`, PR #288; every refusal as `unavailable`, PR #286; also PRs #295, #296.)
- **Why:** 27 Qodo findings in 16 PRs by 2026-12-02. The server guard took 12–64 hex file ids while the core parser took exactly 12, and a layout check required `source.roots` that older layouts lack (PR #93). A beacon field's `maxLength` counted UTF-16 units against a code-point rule and cut emoji notes short (#79). Drone detail allowed duplicate file ids its checker refuses (PR #167). A draft with 1–6 criteria passed a 2–4 schema (PR #99), a summary bullet could name a file that was never changed, and the bridge cached the agent's raw answer (PR #276). A `.env` diff could reach the agent because only content patterns were checked (PR #276), and `--with-qodo` started `gh` and `qodo` while the CLI said nothing leaves the machine (PR #274). An oversized debrief told the user the file was excluded (PR #288). Each time two copies drifted, or the real cause was there and was dropped.
- **Checked by:** not enforced by a tool. Each change adds a test that sends boundary and legacy values through every layer and asserts they agree, and one test per failure cause asserting its category and message. Existing: `src/core/agent-check.ts` as the single check for model output. For what may be sent, `src/core/send-rules.ts` holds the shared pieces (`secretPath`, `secretContent`, `SEND_LIMITS`), but the bridge's `sendable()` asks the core's `blobRefusal()`, the one verdict, checked across both layers by `test/send-verdict.test.ts` (#307). In review, flag any new check, parser, send or category mapping that copies another instead of importing it, and compare each output parser's limits with its schema.

### Rule 10: State files go through `src/state`
*Every read and write of local state goes through the guarded helpers in `src/state/io.ts` and `src/state/lock.ts`: one atomic call, no symlinks followed, bounded, validated where it is read, and published as a set.*
- **Applies to:** everything that reads or writes `.git/commet/`, `.git/factory/`, agent logs, caches and lock files; every output path from a flag, env var or config (`--out`, `DEMO_OUT`); and installers and build scripts that write or delete under git's dirs, `.claude/` or an output folder. In `src/**` that means the `src/state` helpers themselves. `factory/**` and `web/demo/**` don't import them yet (the runner is built separately), so they follow the same patterns in their own code.
- **Rule:**
  - **Read through the guarded reader (#134).** No direct `readFileSync`, `readFile` or `statSync` on a discovered or existing path. Use `readStateBytes`, or its pattern: open with `O_NOFOLLOW | O_NONBLOCK`, `fstat` the opened descriptor, require a regular file under a size cap, and read from that descriptor. Deny and allow filters see the realpath. For a discovered, optional input (agent logs, transcripts, caches), ENOENT, EACCES, ELOOP, a non-regular file and an oversized one are per-file outcomes: skip and count them (as unknown where the file could have held relevant data), never abort the whole scan. A required state file (config, chart, snapshot, layout) that is unreadable, a symlink, not a regular file or oversized is a state error (exit 5, a 500 in `commet open`), never read as absent; only ENOENT means it was never written.
  - **Validate at the read boundary (#123).** Check a loaded file's shape where it is read: element types, non-empty required fields, internal consistency such as nested roots. A pair or set (snapshot and layout, fog and layout) is compared on its shared identity and refused on a mismatch, as damaged state. Before replacing a file, read and validate the old one, and refuse if it is damaged or a symlink. A recovery an error message advertises never re-reads the damaged file.
  - **One atomic call, never check-then-act (#126).** Create, claim or fail in one call: `mkdir` with `recursive` or a caught `EEXIST`, `open` with `wx` for a lock, `writeAtomic` to replace, the mode set at creation or by `fchmod` on the handle (never `chmodSync(path)` after `lstat`). A stale lock is taken over only by a step that verifies the inode or token it inspected. A step that can't be atomic handles the race outcome explicitly.
  - **Publish related files as one unit (#133).** Files that must agree are written under one lock with one publish id (a per-run nonce, not a commit hash) stored in each, renamed in a fixed order and restored from backups on failure. Readers load them together and refuse a set whose ids differ. A read error is not "absent": a rollback never deletes a file it didn't prove was missing.
  - **Resolve before every destructive write (#254, #252).** Before writing, replacing or deleting under a path from git, the worktree, config, a flag or an env var, realpath it and confirm it is inside the allowed root. Refuse a symlinked component anywhere along it that leads out, and re-check the parent (or work from a no-follow handle) right before each `rmSync`, rename or write. Do this on install, removal and apply alike, with the same resolved path in plan and apply. An output path is also compared with every other path the run writes, locks or removes, and with the repo's source folders, and refused on a collision before any destructive step. A lexical prefix check never proves containment. (`src/cli/hook.ts`'s install and removal, #77, PR #105; `siteOut()` and `DEMO_OUT=web` in `web/demo/site.ts`, PR #249; `--out` over the Qodo cache, #17, PR #35; `--out .git/commet/chart.lock`, #58, PR #66; also PR #269.)
- **Why:** 84 Qodo findings in 32 PRs by 2026-12-02, the most of any class. A symlink got past the denied-log filter (PR #3), and a FIFO lock file hung scans. Parallel first scans threw `EEXIST`, and stale-lock reaping let two scans into `writePair` together. Fog was mapped with another scan's layout, and explicit flags overwrote a damaged config. `--out .git/commet/chart.lock` let lock cleanup remove the output the user asked for (#58). `DEMO_OUT=web` let `build:demo` delete the web source tree, and a symlinked parent let it delete a folder outside `dist` (PR #249).
- **Checked by:** `test/state.test.ts` and each state module's own tests (a symlink, a FIFO, a damaged file and a mismatched pair per reader). Not enforced by lint on `main`: an ESLint ban on `fs` writes in `src/**` outside `src/state/` (reads aren't covered) is on the unmerged branch feature/rule-enforcement-7-10-12 (#126, closed not planned; tracked in #424). Until it lands, review flags any `fs` call on a state, lock or output path outside `src/state/`, and any output path accepted without a collision test.

### Rule 11: Latest result wins
*An async result changes state, UI or announcements only if it is still current.*
- **Applies to:** client and server code that awaits and then writes shared state or UI: live refresh and SSE handlers, layout loads, panel selection and diff opening, and write-then-refresh callbacks (`web/src/**`, and `src/server/**` where it applies).
- **Rule:**
  - Each state stream has one ticketed apply function, with a generation counter taken when the request starts. Every write to that state goes through it; nothing assigns directly.
  - After every `await`, compare the ticket and drop superseded results.
  - Bump the counter on any context change that invalidates in-flight work (a selection change, clearing or closing a view, a layout reload), not only on a new request.
  - A callback, such as an ok handler, re-checks that the context that started it is still showing.
  - Announce an outcome only if it was applied. A dropped or rejected result never reports success.
  - **One operation, one version (#310).** An operation that pins a version (a commit, a scan head, a starting layout) reads everything that feeds its result at that version. Blob and file readers get the pinned commit, choices come from the stored layout, and related state comes from one snapshot read. A read that can't be pinned compares the live version after each `await` and aborts or retries when it moved. (Drill, debrief and quiz flows: PRs #288, #295, #300.)
- **Why:** 51 findings in 28 PRs by 2026-12-02, counting the comments on #125 (its body lists the first 8). Its first 8, from #64, #75 and PR #93, are the cases below. Stale fog replaced newer fog. Old diffs reopened under a new planet after the selection changed. A write callback closed a newer diff. A layout load bypassed the apply path. Success was announced after a rejection.
- **Checked by:** not enforced yet: a deferred-promise race harness per stream that resolves requests out of order (#125, closed not planned; tracked in #424). Until then, review only: any `await` followed by a state write outside that stream's apply function.

### Rule 12: Docs and checks say only what's enforced
*A doc line about what CI, lint or a test enforces matches the config, or says plainly that it isn't enforced yet; and every check that enforces something can be shown to fail.*
- **Applies to:** AGENTS.md, CLAUDE.md, README.md, `docs/**`, and any PR that changes CI, lint config, package scripts or CLI options.
- **Rule:**
  - Check every "Checked by", "CI runs" and "run before commit" line against its source (`.github/workflows/*`, `eslint.config.js`, `package.json` scripts, the CLI's option parsing), naming the exact steps, paths and commands.
  - If enforcement isn't live, or covers only part of the stated scope, say so and link the tracking issue, or leave the claim out.
  - A PR that changes a script, flag, lint scope or CI step updates the docs that describe it in the same PR. A PR that breaks a rule amends that rule in the same PR.
  - **A rule's check can fail (#135, #131).** A test, lint or threshold that enforces a rule covers every form a violation takes (every syntax, every channel of a value, such as alpha as well as RGB) and asserts its output is non-trivial (a blank frame fails). It ships a fixture that breaks the rule and must fail. A threshold looser than the rule's stated value changes the rule in the same PR.
  - **A fix fails on revert (#183).** Each behaviour a fix changes gets a test that fails with only the fix reverted (`/fix-proof`). No stub or mock may skip the fixed branch, and an old test that passes without the fix is rewritten, not left beside a new one.
- **Why:** 51 findings in 23 PRs by 2026-12-02, across #139 and the proposals folded into it (#179, #163, #302, #151, #188). CI was said to run a check it skips; an ESLint "checked by" line covered paths the rule doesn't reach; a ban was described as live before it landed. Agents trust these lines, so they assume protection that doesn't exist.
- **Checked by:** not enforced on `main`: a test that every backticked path, glob, script and CI job named in a "Checked by:" line exists (prose items such as "in review, …" are allowed) is on the unmerged branch feature/rule-enforcement-7-10-12 (#139). Not enforced anywhere yet: a violating fixture for every rule's check (#405), and CI running `/fix-proof` on `fix:` commits (#408). All three issues are closed not planned and tracked in #424. Until then, `/fix-proof` by hand before a fix PR (CLAUDE.md).
- **Why (checks):** 23 findings in 17 PRs (#135, #131): a colour regex missed unquoted hex, the palette check ignored alpha, a blank fade frame passed. 6 findings in 3 PRs (#183): fixes on #30 and #180 had tests that passed with the fix removed.

### Rule 13: Derived values follow their source
*Anything computed from other data covers every input it reads, and anything that tests what the user sees uses what is actually drawn.*
- **Applies to:** change detection (signatures, watchers, polled hashes, memo and equality keys, refresh and reframe triggers), selection and focus state with the displays that depend on it, and every picker, hit radius, occluder, orbit bound and label placement in the view (`web/src/**`, the scan's change detection in `src/**`).
- **Rule:**
  - **Every input counts (#259).** A signature, watcher, memo or equality key covers every input its consumer reads (indirect readers included) and every path that mutates them, checked after the mutation takes effect. An input left out says why.
  - **One setter per selection (#144).** A selection or focus change, automatic ones included (focus loss, a reload, a rescan, keyboard cycling), goes through one setter. It updates every dependent display, clears any other kind's selection, and re-renders when any shown field changed, even if the id didn't.
  - **Pick what is drawn (#157, #220, #258, #233).** Pick spheres, hit radii, occluders, orbit bounds and label positions come from the data the renderer draws with: the layout's membership and sizes, the animated world position, the visible extent (halos and coronas included), every opaque body, in one coordinate space (CSS pixels against the canvas's CSS rect). Fog logic is one shared definition across every layer that draws or counts it.
- **Why:** 57 Qodo findings in 32 PRs by 2026-12-03 (#259 with #144: 26 in 17; #157 with #220, #258 and #233: 31 in 17). The incidents are in each proposal's findings table: change signatures that missed an input, panels that skipped a re-render because an id was unchanged, and picks or labels computed from a body's orbital centre or a copied size instead of what was drawn.
- **Checked by:** not enforced by a tool. Each change adds a test that changes only one rarely touched input and expects the refresh. Pick-vs-draw parity: `test/web/dom/view-pick-debris.test.ts` covers debris in front of a drone or a porthole (#370); a general overlap probe isn't built (#406, closed not planned; tracked in #424). In review: what does this key, or this pick, leave out?

### Rule 14: Work is bounded before it happens
*Scan and view work is capped by input size before or during the costly step, never filtered after it, and one bad input never sinks the rest.*
- **Applies to:** the scan over history, files and import syntax (`src/scan/**`, `src/core/imports/**`, `src/core/cochange*`), and view work over lists and scene objects (`web/src/**`).
- **Rule:**
  - Work out how time, memory and recursion depth grow with commits, files per commit, file length and nesting depth. Superlinear work (all pairs, rebuilding prefixes, recursion per nesting level) gets a cap applied before or during the costly step. Prefer linear algorithms, explicit stacks or a depth limit.
  - View work scales with what is visible and what changed, not with everything there is (#217).
  - A shared limit serves required items first and spends what is left on optional ones (#283).
  - One input's failure never discards the others' results: count it (Rule 1).
- **Why:** 15 findings in 10 PRs by 2026-12-03 (#284 with #217 and #283). Co-change kept every file pair before applying its five-partner cap (#211). Java import resolution rebuilt each dotted prefix quadratically, and unbounded recursion through nested Rust braces overflowed the stack and marked every file unread (#212).
- **Checked by:** not enforced yet: a budget test on a large generated repo (#407, closed not planned; tracked in #424). In review: how does this grow with commits, files, length and depth?

### Rule 15: UI state survives a re-render
*Focus, drafts and dialog semantics survive every refresh, overlays that share the screen are coordinated, and the text views carry what the graphics show.*
- **Applies to:** every panel, dialog, overlay and text view in `web/src/**`.
- **Rule:**
  - **Focus (#146).** Before any path that can detach the focused element (`replaceChildren`, `innerHTML`, hide, close, deselect, a full re-render), check whether focus is inside, before changing the state the render uses. Afterwards, move focus to the equivalent element, the control that opened the panel, or the release path. A routine refresh keeps focus and any draft text.
  - **Dialogs (#297).** Every modal overlay has full dialog semantics: a role and a label, focus trapped and restored, Escape, and the rest of the page inert.
  - **Shared screen (#301).** Fixed overlays that share screen area or stacking are placed through one coordinator, and none covers another's controls at 1280×720.
  - **Text parity (#168).** The text views (the directory tree, the info lines, labels) carry every fact a graphic shows.
- **Why:** 20 findings in 15 PRs by 2026-12-03 (#146 with #297, #168 and #301). Escape from a diff lost focus to the page body (#75), a live refresh removed the drone panel's focused close button (#30), and the mission and drill panels can open stacked in one spot (#311, by code trace).
- **Checked by:** not enforced yet: a focus-survives-refresh check, axe on every dialog and the 720p overlap probe (#406, closed not planned; tracked in #424). `test/render/panels-720.spec.ts` covers part of the shared-screen case: the review, debris and drone panels against the HUD controls at 1280×720. In review: where does focus go when this element leaves the DOM?

## Art rules
These cover the main 3D view; the 2D map, terminal mode and status card have their own specs.
Source of truth: `docs/design/art-direction.md`. These rules summarise it and change only after it does. Don't revive anything in its §11 (rejected directions) without new evidence and the human's sign-off; `art-direction-history.md` is a record, not a menu.

### Rule 4: Pixel honesty
*Render at low resolution, upscale nearest-neighbour, light in our own banded shaders, and skip the usual "make it pretty" defaults.*
- **Applies to:** three.js and GLSL rendering code for the main 3D view: everything under `web/` and `mockups/`, and GLSL anywhere, in `.glsl` files or inline shader strings (`web/**`, `mockups/**`, `**/*.glsl`).
- **Rule:**
  - The scene renders into a low-resolution target (320×180 by default) that is upscaled by a whole-number factor with nearest-neighbour only, such as CSS `image-rendering: pixelated` or a `NearestFilter` blit.
  - The `WebGLRenderer` is created with `antialias: false` and `setPixelRatio(1)`.
  - Every texture and render target samples with `NearestFilter` and `generateMipmaps = false`, never `LinearFilter` or a mipmap filter (three.js's texture defaults).
  - No outlines and no dithering: no `OutlinePass` or edge-detection outline, no `dithering: true` on a material, and no ordered or noise dither in a shader.
  - No sprite sheets: scene objects are drawn live by meshes and shaders.
  - No stock lit material: `MeshStandardMaterial`, `MeshPhysicalMaterial`, `MeshPhongMaterial`, `MeshLambertMaterial` or `MeshToonMaterial`.
  - No shadow maps: `renderer.shadowMap.enabled`, `castShadow` and `receiveShadow` stay off.
  - Our shaders light surfaces from the one key-light direction, with no extra lights (`AmbientLight`, `HemisphereLight`, `PointLight`, `SpotLight`, `RectAreaLight` or a second `DirectionalLight`).
  - Planetary motion (spin, orbits, moons, rings, clouds) runs at constant rates, its phase a fixed rate times time, never through an easing curve, a tween (tween.js, GSAP) or a spring or damping (`MathUtils.damp`); camera motion isn't covered by this rule.
  - Stars never twinkle: a star's brightness and size never vary with time.
  - No post-processing beyond the nearest-neighbour upscale: no `EffectComposer` pass or full-screen shader for bloom (`UnrealBloomPass`), blur, FXAA or SMAA, SSAO, vignette, chromatic aberration or film grain.
  - Surface colour comes in quantised bands: a shader picks one band of its ramp per pixel and never blends smoothly between ramp colours.
  - Drawn lines, such as cracks, fissures and crevasses, are at least 2 internal px wide; stars and ring dots are exactly 1 internal px.
  - Every animated layer completes a whole number of cycles per loop (48 s, human, 2026-11-19, #174), so the loop has no seam. **Exception:** the planets' orbits round the star, one turn per 12 minutes (15 loops), off the loop (human, 2026-11-10, #60; #174).
  - **Exception:** the per-pixel depth fade toward the depth tint is the one gradient.
  - **Exception:** debris (R13) has a 1 px red silhouette outline (`#d83843`, dimming to `#872a38` with age), although outlines are banned everywhere else: an inverted-hull shell, back faces only, in the z-buffer, debris only (human, 2026-11-10; art-direction §6 "Debris", `docs/features/space-debris.md` A3).
  - **Exception:** labels and UI render outside the pixel pass, in the bitmap font, never into the low-resolution target (no `TextGeometry` or font-rendered canvas text in the scene). A reader may opt in to a reading font (OpenDyslexic or the system sans-serif) for UI text, at native resolution and still outside the pixel pass; the bitmap font stays the default (human, 2026-12-02; art-direction §3, `docs/features/readable-fonts.md`).
  - **Exception:** the Commet wordmark and comet emblem are the one piece of UI drawn on the scene's grid: one wordmark pixel is one internal pixel at the current upscale, code-drawn in palette colours, never a font or an image file (human, 2026-12-02; art-direction §3 "Wordmark", `docs/features/title-logo.md`).
- **Why:** three.js defaults and polish passes give smooth gradients and soft edges, which is a blurry 3D render, not pixel art.
- **Checked by:** the render specs `test/render/*.spec.ts`, run by `npm run test:render` in CI's `render` job: loop seams in `test/render/star.spec.ts` and `test/render/standin.spec.ts`, orbits in `test/render/orbits.spec.ts`, a blank or broken frame in `test/render/negative.spec.ts`. The asset viewer's line-width, depth and loop tests are on the feature/asset-library branch, not on `main` or in CI. In review, any AA, filtering, stock material, planetary easing, post-pass or in-pass text.

### Rule 5: Palette consistency
*Every rendered colour comes from a named palette, never an inline literal, and nothing is pure black.*
- **Applies to:** the same rendering code as Rule 4 (everything under `web/` and `mockups/`, and GLSL anywhere), except palette modules: files whose only job is to define the named colours (e.g. `src/core/palette.ts` and the asset viewer's `planet-ramps.js` and `palette-map.js`).
- **Rule:**
  - Render code and shaders hold no colour literal (a `'#rrggbb'` string, a `0xRRGGBB` number, `rgb()`, or a literal `vec3`, `vec4` or `new Color(…)` used as a colour); colours are read from a palette module by role.
  - World colours (planets, clouds, rings, space, stars) come from the v2 ramps (`V2_PLANET_RAMPS`).
  - Crew colours come from BLK 36 (`mapPalette('blk-36')`), used exactly and never retuned.
  - The only accent is [OIII] teal (`#004538` `#007c66` `#00bc9c` `#00ffd5`), used for code-layer events only and on under 10% of the frame's pixels.
  - Rings and clouds use only their planet family's colours, never pink, violet or yellow.
  - Nothing is pure black: no `#000000`, `0x000000`, `rgb(0, 0, 0)` or `black`, including `setClearColor`, `scene.background` and the page background; space is `#0d0b16`.
  - Code-layer glitch cells only reuse the colour they cover (a darker or lighter step, inverted lightness, a channel slip, a posterise), and the only colour they may add is teal.
  - **Exception:** lava glow is unlit, but its colours still come from the v2 lava ramp.
  - **Exception:** debris (R13) metal is a neutral grey off BLK 36 (`#3d3d3d` `#616161` `#8e8c8a` `#b4b2b0`, `palette.debris.metal`), debris only; its outline and nav-light reds are BLK 36 (human, 2026-11-10; art-direction §6 "Debris", `docs/features/space-debris.md` A3).
  - **Exception:** the depth fade is the only off-palette output.
- **Why:** Qodo can't see renders, but it can see a colour literal in a diff. One stray magenta reads as pasted on.
- **Checked by:** in review, any colour literal outside palette modules, a new palette, or `#000000` / `0x000000`.

## Design rules

### Rule 6: Understanding, not output
*Commet rewards understanding code, never producing it.*
- **Applies to:** every feature, UI surface and piece of copy, including fog, status messages, debris, teammates and recaps.
- **Rule:**
  - Nothing awards XP, points, levels, badges or streaks for commits, PRs, lines or sessions.
  - No leaderboard, ranking, or per-person score or count (such as commits or lines per person) appears anywhere; repo totals are fine. The exceptions are a session's own detail view and a teammate's own astronaut panel, below: their numbers describe one session or one teammate, never a ranking.
  - An agent session's own detail view may show what that session did: the files it edited, with edit counts, and when it edited them (human decision, 2026-11-16, for the drone panel). This never applies to pseudo-sessions (`inferred`, a person's own commits grouped by time), whose numbers would be a per-person count. Never rank or sort sessions by those numbers, never compare sessions in one list by them, never sum them per person, and never turn them into a score, badge or reward.
  - A teammate's own astronaut panel (#207) may show what that person touched in the scan window: the planets and files, with a touch count each, and when they were last active (human decision, 2026-11-25). Never rank, sort or compare crew members by those numbers, never show them for more than one person at a time, never show a person's total as a headline figure, and never turn them into a score, badge or reward. The crew is ordered by person id, never by activity.
  - Fog clears only on review, when a file's diff is opened or its question answered; no timer, elapsed time, new commit or button (such as "chart all") clears it.
  - No guilt mechanics: nothing decays, nags or punishes a break (no state that worsens with time away, no repeated reminders, no penalties).
  - Commet is not a task tracker: it reads intent from sources that already exist and never stores, assigns or edits tasks.
- **Why:** rewarding output is what makes agent-written code pile up unread. Output rewards get gamed, and scoring people turns a tool into surveillance.
- **Checked by:** in review, any score, streak, ranking, per-person count, a per-session number used to rank or compare sessions, or a non-review way to clear fog.

## PRs and commits
| Type | Title | Base |
|---|---|---|
| Day | `Day <N>: <what it delivers>`, one per day | `main` |
| Feature | `feat(<area>): <behaviour>` | session branch |
| Fix | `fix(<area>): <what was wrong>`, linking the issue or review | session branch |
| Design | `design: <decision>`, no product code | session branch |
| Docs / chore | `docs: …` / `chore: …` | session branch |

- Feature, fix and design PRs reach `main` inside that day's Day PR. One type per PR.
- Every PR body lists `Fixes #N` for each issue it fixes (the runner's `Closes #N` is the same keyword), with the ticket's acceptance criteria so Qodo checks ticket compliance. A PR that only partly fixes an issue says `Part of #N` and leaves it open.
- GitHub closes those issues only on a default-branch merge, so when a PR merges into a session branch, `.github/workflows/close-fixed.yml` closes each issue its body names (fixes, closes or resolves #N) with a comment linking the PR; a `rule-proposal` issue stays open until the merge lead closes it when the rule lands. Checked by: `test/close-fixed.test.ts`.
- After a Day PR lands on `main`, merge `main` back into the session branch, so agents branching from it see the same rules (AGENTS.md was once missing from `session/week1`).
- Conventional commits (`feat`, `fix`, `design`, `docs`, `test`, `chore`), small and focused. Stage explicit paths; never `git add -A` (other sessions share this checkout).
- Never merge into or push `main`; the human merges.
- Justify new dependencies in one line in the PR.
- Bug fixes include a test that fails without the fix; reproduce before changing app code.
