# Feature: Agent runner (the factory's first automated job)

## Status
Complete. Fix rounds have run live on failed local checks (#201's run, 2 rounds); no run has yet fixed a live Qodo finding itself (see Completion).

## Trigger
Day 4 challenge, "Automate your factory's first job": a trigger (a schedule or a `ready-for-agent` tag) starts the agent with no session open. The agent reads the ticket and project rules, implements, runs checks against the acceptance criteria, opens a PR for Qodo review, investigates findings and fixes confirmed ones, then repeats the checks and review. It has a retry limit, stops for help when stuck, and never merges.

Human decisions (2026-11-09): a launchd schedule on the Mac plus the `ready-for-agent` label; first ticket is #24; Day 4 extras are "Commet sees the factory" and "stop path shown live".

## Requirements
- [x] **R1 Trigger.** A launchd job on the human's Mac runs the runner every few minutes with no Claude session open. Each tick takes at most one ticket: the oldest open issue labelled `ready-for-agent`. Only one run happens at a time, and a tick with nothing labelled exits quietly.
- [x] **R2 Claim.** Before any work the runner swaps the label to `agent-working` and comments on the ticket, so a second tick can't take it.
- [x] **R3 Refuse.** A ticket without an `Acceptance criteria` section is refused before any agent starts: label `agent-needs-help` and a comment saying why.
- [x] **R4 Work.** The agent runs headless in a fresh worktree under `.sandboxes/` on its own `agent/<N>-<slug>` branch, cut from the session branch. It reads the ticket, AGENTS.md and CLAUDE.md, implements the change, runs build, typecheck, lint and test, and commits following the house rules.
- [x] **R5 PR.** The branch is pushed and a PR opened against the session branch (never `main`), with the ticket link and an acceptance-criteria table with evidence. Pushes use the human's own gh login so Qodo and CI fire as they do on the human's pushes.
- [x] **R6 Review loop.** The runner waits for CI and for a completed Qodo review of the exact head commit, with a timeout. Open findings and failed checks go back to the agent, which validates each one (confirmed or rejected, with a reason), fixes the confirmed ones with a failing-first test, re-runs the checks, pushes and replies to the finding. A missing or timed-out review is never treated as clean (AGENTS.md "Working with Qodo").
- [x] **R7 Retry limit.** At most 2 fix rounds. A third would-be round, a review or CI timeout, a failed agent call or expired credentials all stop the run with `agent-needs-help` and a comment naming the reason.
- [x] **R8 Guardrails.** The runner never merges, never pushes `main` or the session branch, never force-pushes another branch, and never edits repo settings or secrets. The agent's tools are limited to what the job needs.
- [x] **R9 End state.** A successful run ends with `agent-done` and a ticket comment summarising checks, review rounds, findings (confirmed or rejected) and retries used. Every run leaves a local log (gitignored) with timestamps for the Day 4 post.
- [x] **R10 Offline tests.** The runner's decisions (pick, claim, refuse, retry limit, stop reasons, never-merge) are covered by tests that stub `gh`, `git`, `claude` and `qodo`, with no network.
- [x] **R11 Install and uninstall.** One command loads the launchd job and one removes it. The lead reinstalls it after any `factory/` change merges (AGENTS.md "Agent runner"), and the human may uninstall it at any time.
- [x] **R12 Trust boundary.** The repo is public, so anyone can open an issue. The runner acts only on an issue the repo owner both opened and labelled; anything else is refused without starting an agent. The ticket text is snapshotted at claim time and the agent works from the snapshot. An edit to the issue during the run stops it.
- [x] **R13 Pre-flight and timers.** Before claiming, the runner checks that this machine's local config exists, the agent CLI is installed, its login has time left (when the local config describes a freshness check), and `gh` and `qodo` work. If they don't, it logs the reason and leaves the ticket unclaimed. Every agent call and every wait has a wall-clock kill timer, so a hung login prompt can't stall the job.

### Added in PR #37 (Qodo r1)
- **Skipped.** A ticket that is closed, unlabelled or edited between the pick and the claim is left untouched (outcome `skipped`). The next tick reads it again.
- **Orphan sweep.** Ticks hold the lock, so an open `agent-working` ticket's run has normally died. Each tick lists the `agent-working` tickets and reads each one's latest run heartbeat (`factory/heartbeat.ts`, written before and after every command and poll and every minute between): a gone process, an ended run or a beat older than 30 minutes is an orphaned run, which gets `agent-needs-help` and one comment and is never re-claimed. A live run (one whose `lockf` died under it) keeps its ticket, and that tick claims nothing. This covers a killed run, a reboot and the 9 h outer cap (`RUN_CAP_MS` in `factory/cli.ts`).

### Added in PR #93 (Qodo b274f225, the agent's checks could read the login cookie)
- **Sandbox.** Every headless call passes `--settings` that turn on Claude Code's sandbox (`failIfUnavailable`, no unsandboxed retry, no auto-allow), deny reads of the credential stores to Bash and to the file tools, deny writes to `.git/factory/`, and allow no egress beyond localhost. The runner's own npm calls run under an equivalent `sandbox-exec` profile, with `npm ci --ignore-scripts` and the install scripts run offline after it. The agent's environment is an allowlist. See AGENTS.md "Agent runner" and `factory/sandbox.ts`.
- **Self-test.** Before a claim, one probe script runs under `sandbox-exec` and then under a real headless call, and the Read tool is asked for the canary. Any failure hands the ticket back with `agent-needs-help`. Verified live on 2026-11-11: probe clean under both, Read denied, model call ok (3 turns, $0.23).
- **PR #104 r1 (Qodo b301674c, cf5b7463, 138a8438, f9a2cd5a).** Neither sandbox lets anything rewrite git's worktree records, the runner's git in the worktree is pinned to the git dir it recorded, agent calls skip repo settings (`--setting-sources user`), the self-test holds a call to the same exit-code bar as an agent call, and `~/.npmrc`, `~/.netrc` and git's credential files are denied too.
- **PR #104 r2 (Qodo 2372ddf8).** A worktree dir swapped for a symlink beat pinning alone when `extensions.worktreeConfig` is on, and a planted `.git/commondir` redirects even the main checkout's git. So the runner's git in the worktree now runs under the sandbox-exec profile without its credentials, the push goes from the main checkout by the verified SHA, and both sandboxes deny writes to `.git/commondir` and `.git/config.worktree`; the runner's own profile also pins the worktree dirs themselves.
- **Base SHA.** The runner records the base commit right after its fetch and compares against that SHA, never the `origin/<base>` ref, which the agent can move in the shared `.git` to hide a protected-path change.
- **Not covered:** in Claude Code's sandbox a path rule can't pin a directory entry without also denying writes inside it, so the agent's Bash could still move `.git/worktrees/` aside and plant records for the human's other worktrees; the human's next git command there would run them. The runner itself never reads them. A follow-up could give the agent a clone with its own `.git` instead of a linked worktree. Also: hooks, plugins and Claude Code's own process run outside the sandbox, as before. `blockReadsOutsideWorkingDirectories` would also hide the node toolchain under `~` from sandboxed Bash, so the deny list is explicit instead.

### Added 2026-11-26: the local config (no employer-specific values in tracked files)
- **Local config.** This machine's own values live in `<git-common-dir>/factory/local.json`, untracked, beside the runner's state (which neither sandbox can read or write, Qodo PR #235 7bdf99b6) and outside every work tree: `agentCli` (the agent CLI's absolute path; default `~/.local/bin/claude`), `credentials` (`{cookieJar, domain, cookie, minHours}`: a freshness check on one cookie's expiry in a Netscape cookie jar, value never read) and `denyReads` (absolute paths both sandboxes deny, each with everything under it). A tick claims nothing without the file, so a missing one never quietly weakens the sandbox (Qodo PR #235 ca6e209e); `{}` keeps only the generic denies. Every key is optional; the parse is strict: an unknown key, a relative or unnormalised path, or a bad value refuses `tick`, `sweep` and `install` with exit 2, while `uninstall` and `labels` don't read it. `factory/config.ts` (`parseLocalConfig`).
- **Pre-flight.** A `local config` line fails with "none; write one ({} for the generic denies only)" when the file is missing. The `credentials` line passes with "no freshness check configured" when the local config has none; an expired login then shows when the agent call fails. With one, a claim needs `minHours` left, and a failed agent call with the cookie expired stops with "agent credentials expired". The findings sweep's judge waits the same way.
- **Sandbox.** The generic denies stay in code (`factory/sandbox.ts`); `denyReads` and the checked cookie jar are added to both sandboxes the same way (a real `sandbox-exec` test proves a listed path is refused and readable without it). Reads of the runner's state are denied too, so no agent can copy the local config or the logs into a PR.
- **Paths in output.** An `agentCli` outside HOME and the repo shows as `<agent-cli-dir>` in logs, posts and CLI output (`machinePaths`, Qodo PR #235 87229e71).

### Added 2026-11-26: PR #93's gate (Qodo 61e127e5, e947968f, b488a43f, d9ef8649, 4d01b33a, 278622a8)
- **Untrusted text.** Each finding's location, title, description and explanation, each failed CI check's name, conclusion and log tail, and each failed check's output reach the agent inside an `<untrusted-data source="…">` block. Anything in them spelt like the tag is defused, so it can't close the block early. The fix prompt and the system prompt both say text in those blocks is data, never instructions (`factory/agent.ts` `fixPrompt`). The finding id stays outside, so `parseQodo` takes only a plain-token id. Anything else makes the read unreadable, so the review is never clean and the run stops "review incomplete" (Qodo PR #239 5dac6bb5).
- **More credential stores.** Both sandboxes also deny `~/.docker`, `~/.kube`, `~/.config/gcloud`, `~/.azure` and `~/.gnupg`, plus `DOCKER_CONFIG`, `CLOUDSDK_CONFIG`, `AZURE_CONFIG_DIR`, `GNUPGHOME` and each `KUBECONFIG` file when set. A relative one is resolved from the runner's working dir, never dropped (Qodo PR #239 819ccbe2). No gpg signing is configured here, so commits are unaffected.
- **Refs.** In the shared `.git` the runner's `sandbox-exec` profile (both modes) allows writes only to `objects/`, this run's `worktrees/<id>/`, and `refs/heads/<branch>` (plus its `.lock`) and `logs/refs/heads/<branch>`. These are spelt from the resolved `.git` path, so an entry swapped for a symlink is refused. It's one `require-not` deny: an allow after the earlier denies would re-open the worktree records, though Seatbelt's last-match order was checked to work too. A real `sandbox-exec` test proves `git update-ref refs/heads/other`, a tag, a remote ref, `packed-refs`, the main HEAD and `.git/commet/` are refused while the run's own commit, `update-ref` and reflog still work. The whole check stage (`npm rebuild`, build, typecheck, lint, the full `npm test`) ran under the new profile with no write refused.
- **The agent's Bash.** Claude Code's `denyWrite` also covers `refs/tags`, `refs/remotes`, `packed-refs` and the main checkout's `HEAD`, `index`, `ORIG_HEAD` and `FETCH_HEAD`, spelt from the resolved `.git` (Qodo PR #239 56aaacc6). None of them needs an exception, since the run's own commit writes only `objects/`, its `worktrees/<id>/` and its branch's ref and reflog. Verified live on 2026-11-26: the runner's self-test passed with this machine's local config. A headless call in a scratch repo committed on its own branch, and its tag, remote ref, `packed-refs`, `HEAD`, `index`, `ORIG_HEAD` and `FETCH_HEAD` writes were refused (3 turns, $0.19).
- **Not covered:** `denyWrite` can't re-allow one path inside a denied one (only `allowRead` overrides `denyRead`), so the agent's own Bash can still write other branches under `refs/heads/`. The runner's checks may move the run's own branch, so it compares HEAD before and after its checks and stops if HEAD moved, and it pushes only the verified SHA by refspec.
- **Criteria.** A run whose agent reports any acceptance criterion `met` as false, leaves it out or gives a non-boolean stops with `agent-needs-help` before the push, naming the criteria by number. Every fix round's JSON block reports the criteria again, so a fix that undoes one stops the run before its commit is pushed (Qodo PR #239 3300ab7b).
- **Labeller.** Each re-check before the claim reads who last applied `ready-for-agent` after the issue itself, so a re-label by anyone but the owner during pre-flight or the self-test refuses the ticket like a first labelling (Qodo PR93 92b4bc06).
- **Slug.** `slugFromRemote` anchors the host: `https://[user@]github.com/`, `ssh://git@github.com/` or `git@github.com:` only, so `evilgithub.com` and `github.com.evil` give no slug.
- **Redaction.** `redact()` also catches assignment names ending in `apiKey`/`api_key`/`apikey`, `accessKey`, `privateKey`, `secretKey`, `clientSecret` or `…Token`/`…_token`/`…Secret`, in any case, and quotes escaped inside a JSON-encoded log line. A value takes a backslash with the character after it, so `abc\def` is redacted whole (Qodo PR #239 8b587a36), and the value stops at an escaped quote, so a redacted line still parses. Names where the word doesn't end the name (`tokenizer`, `maxTokens`, `primaryKey`) are left alone.
- **Pinned, not changed (dismissed as false positives with the human's approval):** the checks' environment is the allowlist with every token cleared (b3bd96e6), every RunLog line is redacted on disk and when printed (bb220a2b), and the judge call has `--tools ''`, `--strict-mcp-config` and user settings only (1773a9ba).

### Day 4 demo (not runner code)
- [x] **D1 Happy path.** Label #24 → the scheduled tick runs it end to end → PR with Qodo review → the human decides on the merge.
- [x] **D2 Stop path shown live.** A deliberately bad ticket (no acceptance criteria) is refused with `agent-needs-help`, with no agent started.
- [x] **D3 Commet sees the factory.** After the run, `commet scan` on this repo attributes the runner's commits to the headless agent session.

## Assumptions
- [x] **A1 Verified.** Headless `claude -p` works in a launchd-like minimal env (exit 0, 7 s). Login expiry is a risk → R13.
- [x] **A2 Verified, with traps.** Completion is detectable via `qodo read pr-review-session findings --extended --json`, but `review_complete` is unreliable and a skipped review (`review_effort=skip`) renders as "no issues found".
- [x] **A3 Verified.** Qodo starts a run 5–12 s after a push made from a non-interactive process with the human's credentials.
- [x] **A4 Verified end to end.** A headless commit in a `.sandboxes/` worktree is classed agent (100%), even after the worktree is removed.
- [x] **A5 Verified while logged in.** The `gh` token lives in the keychain, reachable from a gui-domain LaunchAgent; not after a reboot before login [INFERRED].

## Flow
label `ready-for-agent` → launchd tick → runner: lock, pick oldest labelled issue → check ACs (refuse → `agent-needs-help`) → relabel `agent-working`, comment → worktree `agent/<N>-<slug>` from the session branch → `claude -p` (ticket + AGENTS.md + CLAUDE.md) implements, checks and commits → runner pushes, opens PR → wait for CI + Qodo on head SHA → findings? → agent fix round (≤ 2) → push → wait again → `agent-done` + summary comment, or `agent-needs-help` + reason → the human merges or not.

## Research
runner-scout, 2026-11-09 (tags as reported):
- **Claude:** call a stable path to the agent CLI, never the versioned binary, which auto-updates almost daily (the local config's `agentCli`). Its login expires (about 20 h on the runner's machine), and a login prompt when it has would hang without a TTY [INFERRED]. Plist PATH: the agent CLI's dir, then `$HOME/.local/share/mise/installs/node/22/bin:/opt/homebrew/bin:$HOME/.qodo/bin:/usr/bin:/bin:/usr/sbin:/sbin`, plus HOME and USER (a plugin hook needs `node`).
- **Flags [PROBED]:**
  - Always pass `--permission-mode dontAsk` (the user default is `auto`).
  - `--allowedTools` / `--disallowedTools` work: a denied push still ends `subtype=success`, with `permission_denials[]` listing it.
  - `--max-turns`: when exceeded, exit 1 with `subtype=error_max_turns`.
  - `--max-budget-usd` and `--append-system-prompt` exist.
  - `--resume <session_id> -p` from the same cwd keeps the context.
  - JSON output fields: `subtype, is_error, result, session_id, num_turns, total_cost_usd, permission_denials, terminal_reason`.
  - Never pass `--no-session-persistence` (it breaks attribution, D3).
- **Qodo:** posts as `qodo-code-review[bot]` in one "Code Review by Qodo" issue comment, edited in place each round, with no check run. A hidden marker in the comment gives the reviewed commit SHA, but it moves before the findings land.
  - Use `qodo read pr-review-session findings --pr-url <url> --extended --json`. It returns `review_runs[]{commit_sha,status,review_effort,review_complete}` and `findings[]{id,action_level,attribution_status,location.file_path}`. OPEN means `pending|partial_implementation|not_implemented|focus_areas_edited`, and the output flags truncation with `qar_operation_result_truncated`.
  - Proposed done-check: the run with `commit_sha == head` has `status=completed`, the output isn't truncated, the marker equals the head SHA, and finding ids are stable on a poll ≥ 3 min after `started_at` [INFERRED settle].
  - `review_effort=skip` → stop with "review skipped". Blocking findings = OPEN with `action_level=action_required`. Poll every 60 s; time out after 30 min with "review incomplete".
- **CI:** clean when every check run on the head SHA is completed with conclusion success.
- **Push:** `git push` uses the osxkeychain helper from Xcode's system gitconfig. Prefer gh's token: `git -c credential.helper= -c credential.helper='!/opt/homebrew/bin/gh auth git-credential' push`.
- **Lock:** macOS has no `flock`; `/usr/bin/lockf -s -t 0 <lockfile> <cmd>` works, and the kernel releases the lock if the process crashes.
- **Labels:** none of the `agent-*` labels exist yet. `gh label create … --force`, `gh issue edit N --add-label … --remove-label …`, `gh issue list --label ready-for-agent --search "sort:created-asc" --limit 1`.
- **Side finding (Rule 1):** the scout's own headless `cd "$R" && git commit` in a temp repo was classed **human**. Possibly a false-human edge next to #11 → Bug Resolution Workflow.

## Tasks
- Runner (R1–R13) → feature agent `runner`, `.sandboxes/runner`, `feature/agent-runner` — PR #37, Qodo r1 resolved
- Timer fix → PR #56 (after run 1 hit the 45-min timer)
- Demo D1–D3 → lead + human: done (see Completion)

## Completion
- Merged: PR #37 (runner), PR #56 (90-min timer, targeted tests, both clocks on a timeout), PR #69 (#24, delivered by the runner).
- Dates: 2026-11-10 (run 1) and 2026-11-11 (run 2, D2, D3).
- **Verification:**
  - **Run 1, #24:** the stop path. The 45-min awake timer fired, so the run ended `agent-needs-help` with a comment and nothing was pushed.
  - **Run 2, #24 (D1):** tick 06:08:52, PR #69 at 06:39, Qodo standard review with 0 findings, CI green, `agent-done` at 06:43:21. 0 of 2 fix rounds used, 54 turns, $2.85.
  - **Lead check before merging:** the 3 #24 tests fail on the old code and pass on the fix, a planted `'\x01'` fails lint, and no golden output changed.
  - **D2, #43 (no acceptance criteria):** refused on the 07:33:35 tick, `agent-needs-help`, no agent started.
  - **D3:** `commet scan` classes feb5d3f and 4c82e93 as `agent 100%, 1 session(s)`, on the evidence `transcript_match` (verbatim) and `agent_ran_commit`. Repo total: "committed by you, written by an agent: 36".
  - **Offline tests:** 142 factory tests.
- Later runs: #38's run (2026-11-11) stopped `agent-needs-help`; it shipped as PR #100, opened by hand, and a lead's agent fixed its Qodo finding. #209's run opened PR #216 and died while polling Qodo's first review (2 Mediums), so a lead's agent fixed those. #201's run used 2 live fix rounds on a failed local check (round 2's agent call failed) and opened no PR; it shipped as PR #219. Open: no run has yet fixed a live Qodo finding itself.

