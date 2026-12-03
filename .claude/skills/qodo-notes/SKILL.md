---
name: qodo-notes
description: Carries a ticket's human decisions into Qodo's review as PR Review Notes (Intent, Decision, Review focus, Validation, Known gap), so the reviewer has the settled decisions beside the diff. Saves the note, publishes it, binds it to the PR (or prepares it before the PR exists), and reads it back. Records "notes published" and nothing more, because nobody has shown that Qodo's reviewer reads them. Use it when a PR's ticket carries decisions the human made, or design choices the lead made, that a reviewer could re-flag. Also says when to offer Agent Session Review.
compatibility: Claude Code in a Commet checkout or worktree (git, gh, Qodo CLI 2.x signed in, with review-notes save-pr localGitCapture). Writes only to Qodo's notes store; no git or GitHub writes.
metadata:
  project: commet
  version: "1"
---

# qodo-notes: give the reviewer the decisions

A reviewer that hasn't seen a ticket's decisions can flag them as bugs. Before #148 was built, the human settled
five decisions, and the plan was to dispute any Qodo finding on the per-session counts, because Qodo's Rule 6 rule
predated the amendment that allowed them (`day10-trace-148.md`, gate 1). PR Review Notes let the author attach those
decisions to the PR. This skill writes them through the Qodo CLI. The vendor's own `qodo-review-notes` skill covers tracks, paging
and recovery; this one is the house routine for one PR.

**What isn't known:** PR notes aren't documented on docs.qodo.ai (its index has no page on them, 2026-12-02), and
nobody has shown that Qodo's PR reviewer reads them. Record only what the receipts say ("notes published, revision
N, bound to #M"). Never claim that a review used them, or that a finding stayed away because of them.

**Never:**
- tell the reviewer to skip a check, suppress a finding, approve, or ignore other evidence;
- write a decision the human or the lead didn't make;
- put secrets, absolute paths, or agent-log or prompt text in a note (Rule 2).

**Who writes:** the lead, or an agent the lead names, for the lead's own PRs only. A note is a Qodo write, so it
needs the lead's go-ahead for that PR. Never write notes on another session's PR.

**Opt-in, dev tooling:** a note uploads the PR's own decisions to Qodo's notes store, so it is opt-in: only on the
lead's explicit go-ahead for that one PR, never by default. Qodo already holds this repository's code and
reviews, and a note carries only decisions with `path:line` references (no prompts, secrets or absolute paths,
above). This is the factory's tooling, not Commet. CONSTITUTION principle 1 and AGENTS.md Rule 2 ("Not
`factory/**`: dev tooling") govern the product's data flows.

## When
- A PR's ticket has a "Decisions" section, or a human decision in JOURNAL, that a reviewer could read as a bug.
- A design choice made on purpose that looks like an omission: "a garbled answer is no decision", "the count is
  left out on purpose".
- After a push that changes a decision or what was validated: save a new revision (step 2, editing).

## Steps

### 1. Identity and existing notes (read-only)
```sh
Q=$(command -v qodo || echo ~/.qodo/bin/qodo); D=$(mktemp -d "${TMPDIR:-/tmp}/qodo-notes-<PR>.XXXXXX")   # private, new each run
$Q tools help review-notes save-pr --json | grep -o '"localGitCapture":true'   # must print it
$Q read review-notes resolve-repository --repo <owner/repo> --provider-host github.com --json   # repo_ref
$Q read review-notes find-tracks --repo-provider github --repo-host github.com --repo-ref <repo_ref> --json
$Q read review-notes get-pr --provider github --provider-host github.com --target-repo-ref <repo_ref> --pr-number <PR> --json
```
- If `get-pr` answers `MT-NOT-FOUND`, there are no notes yet: create them. If it returns notes, edit them: read with
  `--draft` and keep the other authors' text.
- With no track (`find-tracks` returns `items: []`), use `no_track_reason`.

### 2. Save the note
Write the args to `$D/save-args.json`, never inline: Markdown and quotes don't survive the shell.
```json
{ "agent_name": "<who is writing>", "creation_key": "commet-pr<PR>-notes-1", "expected_revision": 0, "publish": false,
  "change_summary": "<one line>",
  "document": { "target_repo_path": "<owner/repo>", "base_branch": "<PR base>",
    "no_track_reason": "<why no track>", "content_markdown": "## Intent\n…\n\n## Decision\n…\n\n## Review focus\n…\n\n## Validation\n…\n\n## Known gap\n…",
    "validation_checks": [ { "name": "CI check (22)", "tested_commit_sha": "<40-hex>", "performed_at": "<job completedAt>", "result": "passed", "evidence_ref": "<job URL>" } ] } }
```
- **Intent:** what the PR is for, in two or three lines.
- **Decision:** each settled decision, who made it (human / lead / agent) and where it is recorded (issue, PR body,
  JOURNAL date), with the `path:line` that implements it at the head SHA, and its reason (a Rule, a measurement).
  Say what a reviewer can still challenge (its consequences), so the note doesn't read as a request to suppress.
- **Review focus:** concrete questions for the reviewer to answer.
- **Validation:** only checks that actually ran, at the SHA they ran on. Put CI jobs in `validation_checks` (from
  `gh run view <id> --json jobs`); a queued or skipped job goes in the prose. Checks you didn't run yourself are
  described as "reported by …", never as passed.
- **Known gap:** what is open: unsettled findings, deferred work.

**Run `save-pr` from a checkout of the PR's head branch at the PR's head SHA.** The CLI reads `HEAD`, the branch
and `origin` there (three read-only git commands) and refuses a `head_branch` that doesn't match. Check first:
```sh
git -C <checkout> rev-parse HEAD; git -C <checkout> symbolic-ref --short HEAD; gh pr view <PR> --json headRefOid
cd <checkout> && $Q review-notes save-pr --args-file $D/save-args.json --idempotency-key commet-pr<PR>-save-r<R> --json
```
- The receipt gives `id` (the notes id) and `latestRevision`; `commitShaAtUpdate` must equal the PR head.
- `<R>` is the revision this save makes, `expected_revision` + 1: `save-r1` for the first save.
- Editing: add `notes_id`, set `expected_revision` to the latest revision, and drop `creation_key`. The key's `<R>`
  goes up with it, so every revision gets its own key.

### 3. Publish, then bind (or prepare before the PR exists)
```sh
$Q review-notes publish-pr --record-id <id> --revision <latestRevision> --idempotency-key commet-pr<PR>-publish-r<latestRevision> --json
$Q review-notes bind-pr --notes-id <id> --pr-number <PR> --idempotency-key commet-pr<PR>-bind-1 --json
```
- Before the PR exists, use `prepare-pr` with the same args file (it saves and publishes in one call, and returns
  `ready_to_open_pr`). Bind after the lead opens the PR.
- **Keys carry the revision.** A new revision always gets a new save key and a new publish key; reusing
  `publish-1` for revision 2 would replay revision 1's publish (Qodo PR #404 1963ae5e). The bind key stays
  `bind-1`, because the request (notes id, PR) doesn't change.
- **A key replays its first answer, errors included** (`qodo review-notes save-pr --help`). Reuse a key only to
  retry a call whose answer never arrived (a timeout, a dropped connection). After an error, fix the cause and add
  `-retry<n>` to the key.
- `MT-CONFLICT` means someone saved in between: re-read the draft, merge, and save again.

### 4. Read it back
```sh
$Q read review-notes get-pr --provider github --provider-host github.com --target-repo-ref <repo_ref> --pr-number <PR> --json
$Q read review-notes for-pr --provider github --provider-host github.com --target-repo-ref <repo_ref> --pr-number <PR> --current-head-sha <head> --json
```
- `get-pr` must show `publishedRevision` = the revision you published, `prNumber` = the PR, and your
  `contentMarkdown`.
- `for-pr` must show `lookupStatus: "ready"`, with `validationApplicability` true for each check at the current
  head. After a new push, the old checks show `false`: save a new revision.
- Report the notes id, the published revision, the bound PR, the captured SHA and the trace ids, in the words
  "notes published". Keep the receipts in `$D`.

## After the PR is open: offer Agent Session Review
After the lead opens a substantive PR, or pushes a material change to one, the lead asks the human whether to open
Agent Session Review for it, and opens it only on a yes. The global `qodo-agent-session-review` skill covers the how.
- Never open it unasked.
- Skip it for docs-only or version-only PRs and for fix-up pushes for CI or findings.
- Feature agents and the runner never offer it; they report to the lead.

## Demonstrated run (2026-12-02, PR #391)
Notes `0ea7c797-0eb3-4e22-a58b-3d05cf9bd0ba` were saved as a draft (revision 1), published and bound to #391,
captured at `be35a603`. The Intent is the learning loop, and the Decision is "The judge treats a garbled answer as no
decision, by design" (`factory/repeats.ts:720-751`).

`get-pr` read back `publishedRevision: 1, prNumber: 391`. `for-pr` answered `lookupStatus: "ready"`, with all 4 CI
checks applicable at the head. Receipts are in `/tmp/qodo-notes-391/`. Whether Qodo's next review of #391 uses
them is unknown.
