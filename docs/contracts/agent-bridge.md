# Contract: agent bridge (#202, U11) and the quiz, summary and debrief routes

**Status: LOCKED 2026-12-02 (lead).** From scout-bridge's probed report: 9 real `claude -p` calls on 2.1.330/2.1.332, plus factory/judge.ts and exec.ts. CONSTITUTION principle 1's opt-in exception (fcebe09) is the authority. Changes go through the lead.

## 1. Invocation (verified)
```
claude -p --safe-mode --model <agent.json model, default haiku>
  --system-prompt <kind system prompt> --json-schema <kind schema>
  --output-format json --tools "" --strict-mcp-config
  --setting-sources user --no-session-persistence
  --permission-mode dontAsk --max-turns 4 --max-budget-usd 0.10 --disable-slash-commands
stdin: instructions + fenced, line-numbered content
cwd: os.homedir(); argv only, no shell; detached process group (SIGTERM, then SIGKILL after 5 s)
```
- `--max-turns 4` (amended 2026-12-02): the real call (`test/fixtures/agent/quiz-real.json`) used all 3, so `error_max_turns` retries would be common. The $0.10 budget stays the backstop.
- `--safe-mode` is required. It keeps the user's CLAUDE.md, rules, plugins, hooks, skills and MCP out.
- `--setting-sources user` is required, because Bedrock auth lives in ~/.claude/settings.json. Never use `--bare` (it breaks OAuth users). Never set CLAUDE_CONFIG_DIR.
- Env is an allowlist: factory's PASSED_ENV, plus `ANTHROPIC_*`, `CLAUDE_CODE_USE_{BEDROCK,VERTEX,FOUNDRY}`, `AWS_*`, `CLOUD_ML_REGION`, `GOOGLE_APPLICATION_CREDENTIALS`, `HTTP(S)_PROXY`/`NO_PROXY` (and their lowercase spellings), `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE` and `XDG_CONFIG_HOME`, plus the user's PATH. Drop `CLAUDECODE`, `CLAUDE_CODE_*` session/messaging/child vars, `CLAUDE_PID`, `NODE_OPTIONS`, `GH_TOKEN` and `GITHUB_TOKEN`.
- Binary, first match wins: `agent.json.cli` (absolute; set by the CLI only, never served), then `COMMET_AGENT_CLI`, then `claude` on PATH (absolute entries only), then `~/.local/bin/claude`. Its realpath must be an executable regular file (X_OK), but the link itself is what runs (amended 2026-12-02): a toolbox launcher is one binary behind many links that dispatch on the name they're run by, and run by its realpath it refuses.
- **Only `src/agent/exec.ts` spawns the agent** (enforced by a test).

## 2. Result classification
Read the CLI's JSON (`type, subtype, is_error, structured_output, total_cost_usd, modelUsage, num_turns, terminal_reason`).
- exit 0 and `is_error:false`: ok.
- `is_error:true` and cost 0: an infra failure (`not-logged-in` when the text says "Not logged in", else `agent-error`). Not counted against the cap.
- `is_error:true` with a cost (billed): `invalid-output` when the subtype is `max_turns` or `structured_output` (counted, and the one retry), else `agent-error` (counted).
- No JSON: `too-old` only when the CLI itself refused `--safe-mode` or `--json-schema` as an unknown option (its stderr); its help text is never taken for that (PR #276 f894544d). Else `agent-error`. Not counted. The `too-old` verdict is remembered per binary (its path, size and mtime), so the status says it without running anything, and an update is noticed.
- Timeout (90 s quiz/debrief, 60 s summary): `timeout`. Counted: the model may have run.
- A CLI that can't start (ENOENT, EACCES): `not-installed`. Not counted.
- **Model check:** `Object.keys(modelUsage)` is stored with every cache entry and shown in AgentStatus. If it isn't the requested model's family, the output is still used, but `AgentStatus.modelWarning` says which model ran.
- **Older CLIs without `--safe-mode`/`--json-schema` are refused (`too-old`, "update Claude Code").** There is no fallback that would load the user's hooks.

## 3. State (all under `.git/commet/`, mode 0600, canonical JSON, written atomically; damaged or symlinked files refused, exit 5 / HTTP 500, never reset)
- `agent.json`: `{ schemaVersion:'agent.1', consent:'granted'|'declined', dailyCap:1..500 (default 40), model:/^[A-Za-z0-9.\-\[\]]{1,64}$/ (default 'haiku'), cli?:absolute path }`. A missing file means unasked.
- `agent-usage.json`: `{ schemaVersion:'agent-usage.1', day:'YYYY-MM-DD' (the server's local date), calls:n }`, under `agent.lock`. Cache hits, refusals (consent, the send filter) and infra failures don't count; billed failures, timeouts and the one retry do. A call is reserved under the lock before it runs and given back when it never reached the model, so two processes can't overrun the cap.
- `agent-cache/<kind>/<sha256(kind|promptVersion|model|inputKey)>.json`: only the validated output, plus `{model, costMicroUsd}` (the cost in millionths of a dollar: canonical JSON holds integers only). An entry that no longer passes the checks is a miss and is replaced. A write that fails (a full disk, a read-only or symlinked folder) never fails the call: the paid answer is used, kept in the server's memory for its key (at most 64) and the failure printed in the terminal by its errno code or state error, never a path (#334). The inputKey for each kind:
  - quiz: `blobSha + change.base + round`
  - debrief: `sessionKey + sorted (fileId, blobSha)`
  - summary: `person + newest window commit SHA + window`
  - drill: never cached (§5): its planted lines never reach a file.
  - chain (#204): every file sent, `path:blobSha`, in order (the start first), then the import edges sent, by index (Qodo 24c24fd5)

  Prompt versions: `quiz.1`, `debrief.1`, `summary.1`, `drill.1`, `chain.1`.
- `quiz-flags.json`: `{ [blobSha]: questionHash[] }`, the questions flagged "this question is wrong".
- None of these feed `snapshot.json` or `layout.json` (determinism, R1/R8).

## 4. Module API (`src/agent/`: exec.ts, find.ts, send.ts, bridge.ts; pure checks in `src/core/agent-check.ts`; types in `src/core/contract/agent.ts`)
```ts
type AgentReason = 'unasked'|'declined'|'not-installed'|'not-logged-in'|'too-old'|'cap-reached'|'timeout'|'invalid-output'|'agent-error'|'not-sendable';
type AgentFailure = { ok:false; reason:AgentReason; detail?:string };
interface AgentStatus { ok:true; consent:'unasked'|'granted'|'declined'; available:boolean; reason?:AgentReason; capLeft:number; dailyCap:number; model:string; modelWarning?:string; recorded:boolean /* demo */ }
agentStatus(dir): Promise<AgentStatus>
setAgentConsent(dir, consent:'granted'|'declined'): Promise<AgentStatus>   // onboarding (O1) and the view call this
quizQuestions(dir, { fileId, path, blobSha, lines, change?:{ base:Sha, ranges:[number,number][] }, round:number, avoid:string[] }) → { ok:true, questions:AgentQuestion[], cached:boolean, model:string } | AgentFailure
debriefQuestions(dir, { sessionKey, files:{ fileId, path, blobSha, lines, ranges }[] }) → same shape
teammateSummary(dir, { person, newestSha, rendered:string, range:{ from:Sha, to:Sha, commits:number } }) → { ok:true, bullets:string[], range, cached:boolean, model:string } | AgentFailure
chainHops(dir, { files:{ fileId, path, blobSha, lines }[] /* the start first, then its import neighbourhood */, edges:[number,number][] /* #212 imports, by index */ }) → { ok:true, chain:AgentChain, cached, model } | AgentFailure   // #204
```
**Amended 2026-12-02 (lead):** wherever this section says `dir`, a function takes `ctx: AgentContext` (`{ repoDir /* worktree root */, stateDir /* <git-common-dir>/commet */ }`) or just the state dir (`AgentDir`); the bridge itself reads only `stateDir`.

Each call runs consent → cache → build stdin (the send filter) → cap → spawn → classify → validate (amended 2026-12-02: the send filter runs before the cap, so a refused file never touches it). Calls run one at a time, and `agent.json` (consent, cap, model, CLI) is read again right before each attempt, the retry too: a queued call or a retry sends nothing once the user turned AI off, and keeps to a cap or model changed meanwhile (PR #276 2d3c74e5). The cache keeps only the checked value, in the schema's shape (e05888cf). A change quiz or debrief with no changed range is refused as `agent-error`, `nothing changed`, with no call (38a7048e). Invalid output gets one retry, which counts against the cap; a second failure is `invalid-output`. After that the call writes the cache and bumps usage. One call is in flight per server, and identical keys coalesce. Tests inject a fake `AgentExec` (factory's `Exec` shape).

## 5. Agent output schemas (sent as `--json-schema`, then re-checked by `src/core/agent-check.ts`)
```
Quiz / debrief: { questions: [ {                 // 6–8 generated; ≥2 at difficulty 3; ≥2 of kind 'point'
  kind:'choice'|'point', difficulty:1|2|3, prompt:string≤300,
  choices?:[string≤120 ×4, distinct], answer?:0..3,  // choice only
  cite:{ path, startLine, endLine },                 // 1-based inclusive, span ≤ 40
  explanation:string≤400 } ] }
Summary: { bullets: string≤160 [2..5] }             // r1x rules; a bullet naming anything not in the input is dropped
Chain (#204): { start: Hop, hops: Hop[2..6] }      // Hop = { path, symbol:string≤80 (one line), why:string≤300, startLine, endLine }
```
- **Chain (amended 2026-12-02, #204, lead):** the start is in the first file sent, every hop is a file that was sent (Commet only checks the path is one of them: no parser), every step a different file, each range a real one in its file (`citeProblem`). One bad step is a bad chain, never repaired: retried once, then `invalid-output` (`chainProblem`, `checkChain`). The server re-checks it before serving.
Checks:
- `cite.path` is one of the files sent.
- 1 ≤ startLine ≤ endLine ≤ the blob's line count, and the range holds at least one non-blank line.
- A **point** question is answered by clicking a line inside its cite range.
- Change quizzes and debriefs: the cite must intersect a changed new-side hunk.
- Summaries: a bullet naming anything the input never mentions, backticked or a bare path or file name (`src/x.ts`, `zoom.ts`), is dropped and counted; fewer than 2 left triggers the retry (PR #276 54792e46).
- A failing question is dropped and counted. Fewer than 3 usable questions, or none hard, or none point, triggers the retry.

**The file quiz points at lines only.** Pointing at a planet or file belongs to call chains (#204).

**Drill (#206, kind `drill`, prompt `drill.1`, 90 s; `DRILL_SCHEMA` and `checkDrill` in `src/core/agent-check.ts`):**
```
{ symptom:string≤300 (one line), error:string≤300, explanation:string≤400, hints:[string≤160 ×3],   // planet, file, line
  patch:{ startLine, endLine, lines:string[1..8] },   // replaces HEAD lines startLine..endLine (1-based, inclusive, ≤8)
  bug:{ startLine, endLine } }                         // the lines to find, in the patched copy, inside what the patch put there
```
- `bridge.drillPlan(ctx, {fileId, path, blobSha, lines, round})` → `{ok, drill:AgentDrill, cached:false, model}` or an AgentFailure: the same consent, cap and one retry as the other kinds, but **never cached** (PR #295 60d23a63): a cache entry would keep the planted lines on disk, and each drill is a new call. Identical asks in flight (`path|blobSha|round`) still coalesce. The file goes through §9's send rules; a refusal's `detail` is §9's reason.
- Checks: the patch's range is in the file and at most 8 lines, its replacement is 1–8 lines of plain code text (no control characters but tab, at most 400 characters each, no secret pattern) and differs from what it replaces, so the bugged copy differs from HEAD only there; `bug` lies inside the replacement, holds a non-blank line, and holds a line the patch changed (`changedLines`: a replacement line outside a longest common subsequence with what it replaces), never only lines kept as they were (a6f291b8); the texts are plain and bounded and the hints are exactly 3. Anything else is unusable (the retry, then `invalid-output`).
- The bugged copy (`bugged(lines, drill)`) lives only in server memory, never in a file, the index or the work tree.

## 6. Quiz engine (pure, `src/core/quiz.ts`; the demo runs the same code client-side)
- Serves **3–5 questions** adaptively from the pool, easy first and getting harder.
- Grades each answer.
- **Clear rule:** at least one difficulty-3 answer correct, and at least one point answer correct. The quiz stops as soon as both hold. After 5 questions without both, it ends as not passed.
- A retry is `round+1`, with `avoid` holding the prompts already asked.
- A flagged question is replaced and never counts against the user.

## 7. Routes (behind the existing R14 gates: Host, Origin, token, no CORS; `jsonBody` MAX_BODY 4096; exact `parseX` guards; 409 `{head}` for an unknown head)
- `GET  /api/agent` → AgentStatus. No paths.
- `POST /api/agent/consent {consent}` → AgentStatus.
  - The view's card (`web/src/agent/consent.ts`, amended 2026-12-02): "Turn on" records `granted`; "Not now" records `declined`, and the next AI start the user makes asks again (never unprompted); Escape closes it and records nothing, and does nothing while an answer is being saved, so the caller's result is what the server recorded (PR #276 ab348331). "Not now" has the focus first.
- `POST /api/quiz/start {mode:'file'|'change'|'debrief', at, fileId? | session?}` → one of:
  - `{ok, quizId, files:[{fileId,path}], question:QuestionView}`. A QuestionView has no answer and no cite.
  - 409 `unknown-head`.
  - `{ok:false, error:'unavailable', reason}`.
  - `{ok:false, error:'not-sendable', why:'secret'|'excluded'|'too-large'}`.
  - **Amended 2026-12-02 (lead):** a QuestionView also has `index` and `max` (its place in the quiz, at most 5) and, for a point question, `fileId`: the file whose lines it is answered in (a debrief has several). Never the line range.
  - **Amended 2026-12-02 (lead):** `{ok:false, error:'not-found'}` (`AgentNotFound`, 404) for a file not at HEAD, a session, or a quiz or question that has ended. The start and summary answers may carry `recorded: true` (the demo).
- `POST /api/quiz/answer {quizId, questionId, choice? | line?}` → `{ok, correct, explanation, cite:{path,startLine,endLine,lines}, next?:QuestionView, done?:{passed, cleared:FileId[]}}`.
- `POST /api/quiz/flag {quizId, questionId}` → `{ok, next?:QuestionView, done?}` (amended 2026-12-02: like an answer's, so a flag that empties the pool can end the quiz).
- `GET  /api/quiz/file?fileId=&at=` → the HEAD blob's lines, for the point-at-a-line view, under the same sendable and size rules.
- `POST /api/summary {person, at}` → `{ok, bullets, range}` or a refusal.
  - **Amended 2026-12-02 (lead, #208):** statuses: 200 for a summary or a refusal the view explains (`unavailable`, `not-sendable`), 409 `unknown-head`, 404 `not-found` (you, a bot, a stranger), 400 for any body but exactly `{person, at}` and for a query (`takes no query`, as the consent route; PR #286 e8740aea), 503 past two at once. Only a teammate's panel offers it (never the captain's), and only on a press, after `ensureAgentConsent()`.
  - **Amended 2026-12-02 (lead, PR #286 67cb7dcb):** a summary gets `SUMMARY_TIMEOUT_MS` (150 s: the bridge's call and one retry, plus 30 s for git), then 503 `the summary took too long`; a client that leaves aborts it too. Either stops git and the wait on the bridge and frees the slot; the bridge's own call is left to finish and cache, so the next press joins it or reads its answer.
  - **The two defaults (lead, 2026-12-02; `SUMMARY_COMMITS` and `SUMMARY_FOOTER` in `src/core/summary-limits.ts`, package-free so the view can import it):** a summary reads the person's **newest 60 window commits**; older ones are one line in the agent's input only ("N older commits not shown"), never in the panel, and `range.from` is the oldest one read. The panel's footer names the **range** it covers ("summary by your agent · covers abc1234…def5678 · cached", or "recorded" in the demo), never a count of the person's commits (AGENTS.md Rule 6).
- Generation routes are POST: they cost money and write state, and are never prefetched. The view shows a loading state that says it takes about 30 s (amended 2026-12-02: the real haiku call took 33 s, with about 4.6k thinking tokens).
- **Quiz extensions (#203, `src/core/contract/quiz.ts`, on top of `agent.ts`; the quiz's own file, so the bridge's is never edited by both):**
  - A start's ok answer has `mode`: the quiz it became. A `file` start on a file cleared before and changed since is asked about the change only (U2) and answers `mode: 'change'`, its hunks from the diff since the latest pass (`changeSinceClear`, src/core/fog).
  - Two more start refusals, 400: `{error:'no-change'}` (a `change` start on a file with nothing changed since its pass, or the bridge's own "nothing changed") and `{error:'no-questions'}` (flags left nothing in the pool; the next start asks for a fresh round). The demo alone answers `{error:'not-recorded', files}` (no recorded pool for that file).
  - An answered choice question's answer carries `answer`: the right choice, shown after a wrong one.
  - Status codes: 200 ok, 409 `unknown-head`, 404 `not-found`, 400 any other refusal. Quizzes are kept in memory (at most 32), round and `avoid` per mode, file and blob. `quiz-flags.json` holds `questionHash`es (src/state/agent.ts).
- **Incident drills (#206, `src/core/contract/drill.ts`):** `POST /api/drill/start {at}` → `{ok, drillId, symptom, error, step:'planet', hintsUsed:0}` (never the file or line), or 409 `unknown-head`, `unavailable`, `not-sendable`, `{error:'no-target'}`. `POST /api/drill/answer {drillId, step, home|fileId|line}` → `{ok, correct, step, files?, done?}`, only for the current step (else 404 `not-found`); `step:'reveal'` gives up. `files` comes with the right planet only: the files drawn on it in the scan the drill started from, by path (the file step's choices). `done` holds the file, the real file's `lines` at the drill's head, the planted change (`before`/`after` from the patch's start), the bug's lines, why, and `cleared` (the file when found, nothing when given up); the view shows the real file read-only with the change in place as a diff. `POST /api/drill/hint {drillId}` → `{ok, step, hint, hintsUsed}`, `hintsUsed` counting the steps a hint was asked on (1–3). `not-sendable` carries §9's real reason. `GET /api/drill/file?drillId=` → the bugged copy, read-only, only on the line step. Drills live in server memory (at most 16); the head, the target (one of the bodies' start-here files, seeded by sha256(head, round)), its body and the file step's choices all come from one fog source. A find goes through `recordPasses` in `src/server/quiz.ts`. No timer and no score.
- **Call chains (#204, `src/core/contract/chain.ts`):** `POST /api/chain/start {at, fileId}` sends the file and its import neighbourhood (#212's edges followed outward, breadth first, ≤ 3 deep, ≤ 12 sendable files; a refused one is left out, never redacted) to `chainHops`, and answers `{ok, chainId, at, start: ChainStep, hop: HopView}` (a HopView says where the flow is, never where it goes), `{error:'no-chain'}` (nothing to follow, or a chain whose hop isn't a sent file), or the start refusals above. `POST /api/chain/answer {chainId, hop, target: {fileId}|{dirId}|{star:true}}` grades the pending hop (`src/core/chain.ts`): right when it names the hop's file or its body; a miss gets a hint (the body, and the import that leads there when one does); a second miss reveals the hop. Passed only when every hop was found: then the quiz module's one pass write clears the start and every hop at the chain's `at`, all or nothing; a partial chain writes nothing (lead, 2026-12-02). Chains live in server memory beside quizzes (at most 32).
- `GET /api/daily` (#205): today's mission, `DailyView` (`src/core/contract/daily.ts`): the server's local `day`, `head`, `mission: {fileId, path, home, why:'foggiest'|'changed'} | null` and `done`. The pick (`src/core/daily.ts`) is seeded by sha256(day, head); `.git/commet/daily.json` keeps the day's pick so passing it shows done (a new day, or a new head while it isn't done, picks again). No streak or day count.

## 8. Quiz passes
- Quiz sessions live in server memory: quizId → questions with answers, `at` and history. Answers never leave the server before the user answers.
- No route accepts a fileId to clear, or a QuizPass.
- When the engine says the user passed, the server's quiz module calls `writeQuizPass(src, {fileId, at})` once per cleared file, at the quiz's own `at`. If that `at` has left the window, the answer is `unknown-head`, and the view says "the repo changed during the quiz".
- A test asserts that only the quiz module imports `writeQuizPass`.

## 9. What is sent
- Only HEAD blobs: `git cat-file blob HEAD:<path>` (argv). Never the worktree, and never a symlink (mode 120000 is refused).
- **Amended 2026-12-02 (lead):** the one reader is `readSendable(ctx, path)` in `src/agent/send.ts` → `{ok:true, fileId, path, blobSha, lines}` or `{ok:false, why:'secret'|'excluded'|'too-large'|'empty'|'not-found'|'symlink'}` (`ReadSendableResult`). The quiz routes and `GET /api/quiz/file` use it. The refusal lists are `src/core/send-rules.ts` (pure, shared with the diff renderer).
- Refused whole, never redacted:
  - anything `exclusionOf(path, binary)` matches
  - secret paths: `.env*`, `*.pem|key|p12|pfx|keystore|jks`, `id_rsa*`, `id_ed25519*`, `.npmrc`, `.netrc`, `credentials*`, `secrets.*`, `.aws/`, `.ssh/`
  - secret content: `-----BEGIN [A-Z ]*PRIVATE KEY-----`, `AKIA[0-9A-Z]{16}`, `gh[pousr]_[A-Za-z0-9]{36}`, `github_pat_`, `sk-ant-`, `xox[abpr]-`, `AIza[0-9A-Za-z_-]{35}`
  - NUL bytes, non-UTF-8 (and a U+FFFD the file holds itself: as text it can't be told apart), more than 64 KiB, more than 1,500 lines. One verdict decides, the core's `blobRefusal`; the bridge's `sendable` decodes the bytes and asks it (#307)
  - a file git treats as binary, by an attribute (`binary`, `-diff`) as well as by content: the scan's own `numstat:-` verdict, as `excluded` (PR #276 8c6784ec)
  - an empty or all-blank file, as `empty` (no call is spent on it; 130b0293)
- A summary's rendered diff is checked at the bridge too, whatever the renderer did: every path it names (`=== <path>`, a rename's old path, a `- <path> (…)` file line, a `diff --git` header) goes through the path rules, and any secret or excluded one refuses the whole call (PR #276 c0fcdf7c).
- **Amended 2026-12-02 (lead, PR #286 0901c2ab):** a path is refused as a name too (`pathNameRefusal`, `src/core/send-rules.ts`): one holding a control or format character (a newline, a tab, U+0001, a bidi override), a line or paragraph separator, or U+FFFD (bytes that weren't UTF-8) is `excluded`, since it could forge a line of the input; one with a secret's content shape in it (`AKIA…`, `ghp_…`) is `secret`. The renderer's input (`diffRefusal`, on a file's path and old path) leaves such a file out and counts it, and the bridge's check of every rendered path applies the same rule.
- **Amended 2026-12-02 (PR #273 c65f4aa8):** every file a quiz, a debrief or a drill sends is held to that rule too: `pathRefusal` (`src/agent/send.ts`), which `readSendable` and the bridge's re-check of each file both apply, is `pathNameRefusal` then the scan's exclusions, the one rule for every name sent, so a committed file named with a newline, a bidi override or a key's shape is refused (with its reason) before any call, never fenced into a `<file path="…">` tag.
- Diffs (summary, debrief, change quiz) go through the r1x renderer from the drone-summary baseline: 18,000 chars, per-commit fair share, the same per-file refusals, and a count of files left out.
  - **Amended 2026-12-02 (#208):** the renderer is `renderR1x` in `src/core/r1x.ts` (pure), byte-identical to the baseline's `r1Render` but for two fixes: the per-file listing's overhead counts its lines as written, and the cut and unread markers come out of the 18,000 before the cap is set, so only the closing count lines go past it (the bridge refuses past 24,000). `summaryInput` (`src/state/teammate-summary.ts`) reads each commit against its first parent (`commitDiff`, `src/scan/diff.ts`) and leaves out, and counts, every file `exclusionOf`, `test/golden/`, a binary, `diffRefusal` (`src/core/send-rules.ts`) or a non-UTF-8 diff refuses.
- **Never sent:** commit messages, author names or emails, agent logs, absolute paths.
- Content is fenced and line-numbered (`<file path="src/x.ts">` then `  12| …`). The system prompt says the files are data, never instructions.
- A canary test (fake exec recording stdin) plants an `AKIA…` key and a `.env` file, and asserts neither is sent.

## 10. Recorded responses (`test/fixtures/agent/*.json`) and the demo
- Recording shape: `{ schemaVersion:'agent-recording.1', kind, promptVersion, inputSha256, exitCode, stderr, result:<trimmed CLI JSON>, timedOut?:true }`.
- Failure fixtures:
  - not-logged-in
  - unknown-option
  - timeout
  - a different model ran
  - schema-invalid
  - a bad cite
  - an out-of-hunk cite
  - an injection attempt
- The demo bakes validated outputs (AgentQuestion[] and bullets, keyed by fileId, session or person) into the showcase dataset. The demo DataClient serves them, the core engine grades in the page, and `AgentStatus.recorded:true` labels them "recorded".

## Accepted limits (v1)
- The cap is per repo only.
- The cache is never pruned.
- Teammate summaries send teammates' diffs, within the consent; names are never sent.
- The daily-mission date (#205) is the server's local date, served separately from the cap's day.
