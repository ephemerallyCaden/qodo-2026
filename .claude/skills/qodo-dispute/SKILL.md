---
name: qodo-dispute
description: Disputes a Qodo PR finding that looks wrong before anyone dismisses it. Build the evidence (a test that passes or fails, or a concrete code trace at the reviewed SHA), ask @qodo on that finding's own PR thread, and record the reply. Then dismiss with false_positive or intentional, or fix the finding with a test that fails first. A High (action_required) finding still needs the human's approval, recorded in JOURNAL. Includes how to find the finding's thread or comment id with gh api. Use it when a finding on the lead's own PR seems wrong, out of date or contrary to a recorded decision.
compatibility: Claude Code in a Commet checkout or worktree (gh signed in, Qodo CLI 2.x signed in). Posts one comment per question, on the lead's own PRs only.
metadata:
  project: commet
  version: "1"
---

# qodo-dispute: ask Qodo before dismissing

AGENTS.md says "if unsure, ask `@qodo`", but on the lead-driven path (91 of 95 merged PRs) nobody ever did. Findings
were dismissed on our own reading alone. This skill makes the question a step: evidence first, then `@qodo` on the
finding's thread, then the reply recorded beside the disposition.

**Never:**
- post on another session's PR, or on any PR the lead hasn't named;
- dismiss or mark-implemented an `action_required` (High) finding without the human's approval recorded in JOURNAL;
- put secrets, absolute paths, or agent-log or prompt text in a comment (Rule 2);
- post `/review` to refresh a finding (AGENTS.md).

**Who posts:** the lead, or an agent the lead names for that PR. If an agent's guard blocks `gh` writes, it hands the
question text and the comment id to the lead, who posts it.

**Its one GitHub write:** a question to `@qodo` on the lead's own PR (step 4), one per disputed finding. The
question holds the finding's title, its `file:line` and the evidence, and nothing else. AGENTS.md asks for exactly
this ("if unsure, ask `@qodo`", under "Working with Qodo"). It's the factory's PR process, not Commet:
CONSTITUTION principle 1's "nothing posted to GitHub" and AGENTS.md Rule 2 cover the product's data flows, and the
runner's PR comments sit under the same carve-out (AGENTS.md, "Agent runner"). It never posts anywhere else, and
it never edits or labels an issue.

## When
- A finding on the lead's PR looks wrong: its trace doesn't hold, it reads code that the head no longer has, or it
  contradicts a decision recorded in the ticket, JOURNAL or the PR's Review Notes (`qodo-notes`).
- **Not for:** findings you agree with (fix them), and `deferred` findings (open an issue instead). A finding that is
  already `implemented` or dismissed (check `attribution_status`) has nothing to dispute.

## Steps

### 1. Read the finding at the reviewed head
```sh
Q=$(command -v qodo || echo ~/.qodo/bin/qodo); D=$(mktemp -d "${TMPDIR:-/tmp}/qodo-dispute-<PR>.XXXXXX")   # private, new each run
$Q read pr-review-session findings --pr-url https://github.com/<owner/repo>/pull/<PR> --extended --json > $D/findings.json
gh pr view <PR> --json headRefOid
```
Note the finding's `id`, `title`, `action_level`, `attribution_status` (it must be `pending`), `git_sha` and
`location`. The review run's `commit_sha` must equal the PR head (AGENTS.md, "A skipped review looks like a clean
one"). If it doesn't, the finding may be stale: say so in the question.

### 2. Build the evidence
Use one of the following, saved in `$D/evidence.md`:
- **A test:** the test that would fail if the finding were right, run at the reviewed SHA, with its command, its
  reporter line and its `exit=`. Use `fix-proof`'s runner for a fix's tests, or `npx vitest run <file> -t "<name>"`.
- **A code trace:** each hop as `path:line` at the reviewed SHA (`git show <sha>:<file> | sed -n '<a>,<b>p'`),
  ending at the line that makes the finding's scenario impossible.
- **A recorded decision:** the issue's Decisions section, a JOURNAL line, or the PR's Review Notes revision. A
  decision explains `intentional`; it doesn't prove `false_positive`.

No evidence means no dispute. Fix the finding, or ask the human.

### 3. Find the finding's thread
Qodo posts some findings as inline review comments (on #391 only the High had one). The rest appear only in its
PR-level "Code Review by Qodo" comment.
```sh
O=<owner/repo>; PR=<n>
# inline threads: id, file:line, commit, url. Match the finding's location.file_path and end line, and its title in the body.
gh api repos/$O/pulls/$PR/comments --paginate \
  -q '.[] | select(.user.login == "qodo-code-review[bot]" and .in_reply_to_id == null) | "\(.id)\t\(.path):\(.line // .original_line)\t\(.commit_id[0:8])\t\(.html_url)"'
gh api repos/$O/pulls/comments/<id> -q .body | grep -c '<finding title>'      # 1 = this finding's thread
# the PR-level review comment, for a finding with no inline thread
gh api repos/$O/issues/$PR/comments --paginate \
  -q '.[] | select(.user.login == "qodo-code-review[bot]" and (.body | startswith("<h3>Code Review by Qodo"))) | "\(.id)\t\(.created_at)\t\(.html_url)"'
```

### 4. Ask `@qodo`
Qodo answers only a comment that **starts with** `@qodo` (or `/qodo`, or `qodo`), and replies in the same thread.
On an inline finding thread its answer is scoped to that finding; a PR comment is scoped to the whole PR
(docs.qodo.ai, "Chat with Qodo in pull requests", Beta; chat is on by default). Write the question to `$D/ask.md`:
```text
@qodo About "<finding title>" (<file>:<line>, reviewed at <sha8>): I think this is a <false positive | deliberate choice>.
Evidence: <the test: command, result; or the trace: path:line → path:line>. <The decision and where it is recorded, if any.>
Is there a path I missed that reaches <the finding's scenario>? If not, I'll dismiss it as <false_positive | intentional>.
```
```sh
# inline thread: a reply in the finding's own thread
gh api -X POST repos/$O/pulls/$PR/comments/<id>/replies -F body=@$D/ask.md -q .html_url
# no inline thread: a PR comment that names the finding by title and file:line
gh pr comment $PR --body-file $D/ask.md
```
Ask once per finding. Several wrong findings on one PR with no inline threads can share one PR comment, one numbered
question per finding.

### 5. Wait for the reply, in the foreground
Poll every 30 s for up to 10 minutes (AGENTS.md: a teammate waits in the foreground).
- **Inline:** a comment from `qodo-code-review[bot]` with `in_reply_to_id == <id>` in
  `gh api repos/$O/pulls/$PR/comments --paginate`.
- **PR comment:** a bot issue comment created after your ask, in `gh api repos/$O/issues/$PR/comments --paginate`.

The docs say a reply can be slow to show. If nothing comes after a couple of minutes, post the same question once
more in the same thread. Save the reply's body and URL to `$D/reply.md`. No reply in 10 minutes counts as no reply,
recorded as such, never as agreement.

### 6. Settle it
- **Qodo names a real path, or your evidence doesn't survive its reply:** the finding is real. Fix it with a test
  that fails first (AGENTS.md; `fix-proof`).
- **Qodo agrees, or adds nothing that changes the evidence:** dismiss it (Medium and Low: the agent may; High: step 7
  first), with a reason and an explanation of at most 2000 characters that cites the evidence and the thread URL:
  ```sh
  $Q pr-review-session dismiss --finding-ids <id>[,<id>…] --reason <false_positive|intentional> \
    --explanation "<evidence in one paragraph>; asked @qodo: <thread url>; reply: <one line, or 'no reply in 10 min'>" \
    --idempotency-key commet-pr<PR>-dismiss-<n> --json
  ```
  Use one call per PR for all its findings with the same reason. `false_positive` means the finding is wrong;
  `intentional` means the code is deliberate and correct as written.
- **No reply:** decide on the evidence alone and say "no reply" in the explanation.

### 7. A High needs the human
For an `action_required` finding, take the evidence, the question, Qodo's reply and the reason you propose to the
human. Dismiss only after their yes, with one JOURNAL line: `[date] PR #<n> finding <id8> (<title>): human approved
<reason>; evidence <where>; @qodo <url>`.

### 8. Report
For each finding, report its id, title and level, the evidence, the question's URL, Qodo's reply (quoted, one or
two lines), and the outcome: dismissed (with the reason), fixed (with the commit) or waiting for the human. Copy
`$D` into `<main>/.archive/docs/hackathon/evidence/pr<PR>-dispute-<id8>/` if the lead wants it kept.

## Demonstrated run: none (2026-12-02)
No live dispute was run, because none of the lead's PRs had a currently open finding that was plausibly wrong:
- **#308:** its only finding, `b645c84f` (High, "Spawned agents can alter review findings"), was already
  `implemented` at `f3b555cd`.
- **#391:** all 10 findings at `be35a603` were `pending`, and they were being fixed. The fix agent's sandbox had
  uncommitted changes to all 4 files the findings cite (`factory/{repeats,judge,cli,report}.ts`) and to their tests.
  For example, `matchAttempts` is now keyed by the judge's input, which answers `66a2a3a6` and `391b7519`.
  Disputing findings that are being fixed would contradict that work.

The read-only steps were checked on #391. Step 3 found the High's inline thread, `4777595025` at
`factory/repeats.ts:576` (its body holds the finding's title), and the PR-level review comment `7362000545`, which
holds the 9 Mediums. Steps 4 to 7 haven't been run yet. Whether `@qodo` replies on this repository is unproven.
