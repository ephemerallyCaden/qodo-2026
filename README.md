# Commet

[![CI](https://img.shields.io/github/actions/workflow/status/ephemerallyCaden/qodo-2026/ci.yml?style=flat&label=CI)](https://github.com/ephemerallyCaden/qodo-2026/actions/workflows/ci.yml)

Commet is a local-first, pixel-art 3D map of your codebase, for developers whose AI coding agents now write much of their code: the repo is a star, its folders are planets, and its files are settlements on their surface. Fog of war covers the code you haven't reviewed, in three levels (fogged, misted, clear), each agent session that edited the repo flies as a drone, and your teammates from git history ride along in a crew spaceship.

<img width="960" alt="Pixel-art crew spaceship, red with white bands, flying past the star with an astronaut at each porthole" src="https://github.com/user-attachments/assets/d5b90741-f868-4f8e-b535-696d2917e1b9" />

**Contents**

- [Getting started](#getting-started)
- [What you see](#what-you-see)
- [Commands](#commands)
- [Privacy](#privacy)
- [Status](#status)
- [The software factory](#the-software-factory)
- [Daily hackathon posts](#daily-hackathon-posts)
- [Who wrote what](#who-wrote-what)
- [Docs](#docs)
- [License](#license)

## Getting started

Requires Node 20.19+, npm, git and a browser with WebGL. In any git clone with full history, run:

```sh
npx github:ephemerallyCaden/qodo-2026
```

npx fetches Commet from this repository and builds it (under a minute the first time; npm first asks "Ok to proceed? (y)", or pass `npx --yes`). Then the guided start checks the repo, scans it, asks three questions and opens the map. A first run on a small repo looks like this:

```text
Commet maps this repo from its local git history and your agents' session logs; nothing leaves this machine.
Scanning main at 77f8016 (the last 24 months)…
src holds 53% of the code.
Use src as the system root? [Y/n/other]
roots: src (saved; change with --root <dir>, --no-root or `commet scan --ask`)
Scanned 6 files and 2 commits: 4 planets, 0 agent sessions (the full summary: `commet scan`).
Agent hooks keep the map current after each commit and merge, and record which lines your agent's edits add,
as hashes only. They would write:
  <git-common-dir>/hooks/post-commit: new hook
  <git-common-dir>/hooks/post-merge: new hook
  .claude/settings.local.json (this worktree): new file with one PostToolUse hook; every other setting stays
Install the agent hooks? [y/N/show] y
hooks: installed; undo with `commet hook remove`
Commet can ask your own coding agent (your Claude Code, run with no tools) to write quiz questions and teammate summaries.
  Sent, only when you start one: the chosen file's committed text, or a teammate's diffs, to your agent CLI under your own login.
  Never sent: files that look like secrets (.env, keys, credential files), text matching known key formats, files the scan leaves out, and commit authors' names, emails and commit messages.
  Everything else in the committed text you choose is sent as is, so don't start an AI mission on a file that holds a password or personal data. Commet itself uploads nothing.
  Model haiku, at most 40 calls a day. Everything else works without it; `commet agent on|off` changes it any time.
Turn on AI features for this repo? [y/N] n
AI features (quizzes, summaries): off; turn them on with `commet agent on`, or in the view
Your repo is a star system now: opening the map…
Commet is open at http://127.0.0.1:<port>/#t=<token>
Watching HEAD and branches: a commit, checkout, merge, rebase or fetch rescans, and the view follows.
Serving on 127.0.0.1 only. Press Ctrl+C to stop.
```

- **The three questions.** The main code folder: its subfolders become the inner planets. The agent hooks: git hooks that rescan after each commit and merge, and a Claude Code hook that records edit hashes. `show` prints the hooks' exact text first. AI features: whether your own agent CLI may write quiz questions and summaries (Enter is no). The answers are saved in `.git/commet/`, so the next run skips straight to the map.
- `--yes` takes every default: the suggested folder, and no hooks; it never turns AI features on, and records nothing for them. Without a terminal nothing is asked, and each line says what was used and how to change it.
- If your global git config sets `core.hooksPath` outside the repo, the git hooks are skipped and only the Claude Code hook is offered (`commet hook install --claude-only`); a manual `commet scan` still works.
- `--no-open` prints the URL without starting a browser, which keeps the token out of process lists. `--port <n>` picks the port. Ctrl+C stops the server.
- Outside a repo, in a repo with no commits, or in a shallow clone (exit 3: run `git fetch --unshallow`), it says what to do and writes nothing.
- A first run fogs every change you didn't provably write. `commet chart baseline` marks everything up to HEAD as read, so only later changes are fogged; `commet chart baseline --undo` takes it back.
- Drones come from the Claude Code session logs on this machine (`~/.claude`, or `CLAUDE_CONFIG_DIR`). A fresh clone of someone else's repo has none, so it shows no drones and every commit as unknown.
- Hooks installed from an npx run call npx's copy of Commet. If npx's cache is cleared they do nothing (commits are never blocked) until you run `commet hook install` again.

To try it without installing anything, there's a [live demo](https://ephemerallycaden.github.io/qodo-2026/) on invented data that runs entirely in your browser.

To work on Commet itself, run it from a checkout:

```sh
git clone https://github.com/ephemerallyCaden/qodo-2026.git commet
cd commet
npm ci                 # also builds dist/
alias commet="node $PWD/dist/cli.js"
```

`commet scan` and `commet open` still run the two halves on their own.

Nothing leaves your machine. Commet reads local git history and agent logs, writes only to `.git/commet/` (and to your hooks, if you install them), and has no telemetry ([Privacy](#privacy)).

## What you see

In the view: `drag: look · wasd: fly · r f: up down · [ ]: planets · esc: free flight`.

- The star is the repo. Each top-level folder with code is a planet, second-level folders are continents, files are settlements, and test files are moons of the planet they test.
- A planet's look is its code health, in four bands from healthy to ash, toxic and lava. The bands come from debt markers (`TODO`, `FIXME`, `HACK` and `XXX` per 1,000 lines) and, with `commet scan --with-qodo`, open Qodo review findings.
- Fog has three levels. Fogged clouds cover any file with a change you didn't write (an agent's, a teammate's, or one Commet can't attribute) that you haven't reviewed since. A thin mist means you've read it: you opened its whole diff in the review panel, charted it, or set a baseline. Clear means you understood it: you passed a quiz on that version, from a mission, today's mission, a call chain or an incident drill. The quizzes run through your own agent CLI, so they need the one-time opt-in (`commet agent on`); without it no file turns clear. Each planet shows a mastery %: its clear files' share of all its files, weighted by each file's size, changes and co-change partners.
- Each Claude Code session that edited the repo is a drone circling the planet it worked on most. Click one to see the files that session edited and when, with its branch and model.
- Every human author in the scan window rides in the crew spaceship (up to 16, the rest shown as +N), with you as captain in the gold cap. Click a porthole to see the planets and files that person touched.
- Lines between files show co-change constellations: files that usually change together in git history. A teal flag marks a file whose usual partner changed recently without it.
- The `files` toggle opens a folder tree beside the map, with each file's fog level and each folder's mastery %.
- The gear in the top right (or `O` on the map) opens the accessibility settings. Each change shows at once, beside the map. The panels and controls can use a reading font instead of the pixel font: OpenDyslexic, or your system's plain sans-serif, which some readers find easier to read. Planet labels stay in the pixel font, and diffs and commands stay monospace. There are also text size (100%, 150% or 200%), wide letter and line spacing, high-contrast panels and controls, motion controls (reduce motion, pause all animation, no flashes) and a list of every key on the map. The settings are kept in this browser's localStorage. That storage is per port, and `commet open` picks a new port on each launch, so pass a fixed `--port` to keep them.
- Charting a file can leave a one-line captain's log note pinned to it.

<p>
<img width="49%" alt="The same blue-green planet three times: under cream clouds labelled fogged (never reviewed), with a little mist labelled misted (read, not yet tested), and bare labelled clear (understood)" src="https://github.com/user-attachments/assets/ec9296eb-16ca-4114-8b1f-52b718fb7771" />
<img width="49%" alt="A fogged planet with orange drones around it; the open agent session panel lists the tool, branch, model and the files that session edited, with an edit timeline" src="https://github.com/user-attachments/assets/9481dd05-a840-43e9-8d19-4af5d451596e" />
</p>

The Day 15 video walks through the map and one ticket's trip through the factory:

https://github.com/user-attachments/assets/dc3eb9dd-2d00-4539-a404-69b487d5cfdb

## Commands

| Command | What it does |
|---|---|
| `commet [--yes] [--port <n>] [--no-open]` | The guided start: checks the repo, scans, asks its three questions once, and opens the map. Also takes the scan's options. |
| `commet scan [--window <months>] [--no-ingest] [--with-qodo] [--root <dir>]... [--no-root] [--ask] [--out <file>]` | Reads git history and agent logs, writes `snapshot.json` and `layout.json` to `.git/commet/`. The same repo and logs always give byte-identical output. |
| `commet open [--port <n>] [--no-open]` | Serves the view on 127.0.0.1 and rescans after each commit, checkout, merge, rebase or fetch. |
| `commet chart status` | Lists each planet's files by fog level, with its mastery %. |
| `commet chart [--note <text>] <file>` | Marks a file as read (misted), optionally with a captain's log note. |
| `commet chart baseline [--undo]` | Marks everything up to HEAD as read, or undoes that. |
| `commet beacon [list]`, `commet beacon <file> <note>` | Lists, adds or removes captain's log notes. |
| `commet hook install [--yes] [--git-only \| --claude-only]`, `commet hook remove [--git-only \| --claude-only]` | Adds git hooks that refresh the snapshot and a Claude Code hook that records edit hashes. Asks first and chains any existing hook. |
| `commet agent on\|off [--cap <n>] [--model <name>] [--cli <path>]`, `commet agent status` | The one-time, per-repo opt-in for the AI features (quizzes, missions, summaries), run by your own agent CLI with no tools. Off by default. |

Exit codes: 0 ok, 1 internal error, 2 usage, 3 shallow clone, 4 not a repo or no HEAD, 5 state error, 6 the server couldn't bind, 7 hook install not confirmed.

## Privacy

- No telemetry, no uploads, no remote server. The only server is `commet open`, bound to 127.0.0.1. It rejects requests whose Host header isn't 127.0.0.1 or localhost, requires the per-launch token from the URL, and sends no CORS headers.
- Agent logs are read through a field allowlist. Prompt and message text are never read or stored, edits are kept only as line hashes, and the snapshot holds no absolute paths ([AGENTS.md Rule 2](AGENTS.md#rule-2-private-by-construction), checked by `test/privacy.test.ts`).
- `commet scan --with-qodo` is the one network opt-in: it reads this repo's PRs and Qodo findings through your `gh` and `qodo` CLIs, read-only. Without the flag, a scan makes no network calls.
- State files in `.git/commet/` are written with mode 0600 and never pushed. Captain's log notes live there too, not in git notes.

## Status

Built solo for Qodo's "Build a Software Factory in 30 Days" (Nov 2 – Dec 2, 2026). Work lands on the `session/week1` branch through reviewed task PRs and reaches `main` through PRs the human merges.

Works today:
- **The map:** the scanner and agent attribution (Claude Code logs only); the 3D view with health looks and orbits; per-session drones, the crew spaceship and space debris (stale branches and worktrees); co-change constellations and a connections panel (line-level imports); and the directory view.
- **Understanding:** fog of war with the review panel and mastery %; file and change quizzes and daily missions that clear fog, plus call-chain quizzes and incident drills; on-demand teammate summaries. AI features are a one-time per-repo opt-in that runs your own agent CLI (`commet agent on`).
- **Getting going:** the one-command guided start (`npx github:ephemerallyCaden/qodo-2026`), a first-run tour and a help panel, captain's log notes, live rescans and the optional hooks.
- **Accessibility settings:** a reading font (OpenDyslexic or plain), text size, spacing, high contrast, motion controls, a shortcut list, camera speed, screen-reader detail and a click-only mode.
- **A public demo on GitHub Pages:** invented data, watched hourly by a [Checkly browser check](monitoring/checkly).

Open findings and follow-ups are tracked as issues, including Qodo findings deferred from merged PRs ([`qodo-deferred`](https://github.com/ephemerallyCaden/qodo-2026/issues?q=label%3Aqodo-deferred)).

## The software factory

Commet is built by a factory of Claude Code agents, project rules, CI and Qodo review. A team lead session plans tasks and gives each one to an agent in its own git worktree; every task becomes a PR that Qodo reviews; the lead merges into the session branch once the gates pass; only the human merges `main`.

![Commet's software factory: a ticket rides a conveyor through Claim, Wisdom (Qodo), Build, Checks (Qodo), Review (Qodo), qodo-gate (Qodo), Merge and Ship (human), with a learning loop that turns repeated Qodo findings into house rules a human adopts. Full description in docs/design/factory.md.](docs/design/factory.png)

Purple stations are Qodo, gold ones are human gates. Live on `main` now: the runner's pre-build Codebase Wisdom check, review notes from a ticket's `## Decisions`, `@qodo` replies disputing the findings its agent rejects, a WIP limit (shipped off), heartbeats that tell a live run from an orphaned one, a timer on each check, the `gate` CLI, `close-fixed.yml`, capped and deduped rule proposals, and `report --metrics` ([#391](https://github.com/ephemerallyCaden/qodo-2026/pull/391), [#393](https://github.com/ephemerallyCaden/qodo-2026/pull/393), [#404](https://github.com/ephemerallyCaden/qodo-2026/pull/404); the runner's part reached `main` with [#273](https://github.com/ephemerallyCaden/qodo-2026/pull/273)). The `qodo-gate` workflow runs on PRs, but every run that reached its Qodo read so far has failed `tools-not-loaded` because the `QODO_API_KEY` secret was empty, so `npm run factory -- gate --pr <N>` is the check of record. No ruleset requires `qodo-gate` or any other status. Qodo applies Merge Risk labels; REVIEW.md and Qodo Auto fix reached `main` with #273, after Qodo's daily cap had stopped reviews, so no review has used them yet. The [full table](docs/design/factory.md#4-whats-live-and-what-isnt) says which piece is which.

| Piece | What it does | Where |
|---|---|---|
| Agent runner | A launchd job takes the oldest issue labelled `ready-for-agent`, runs Claude Code in a sandbox with no credentials and no network beyond localhost, runs the checks, opens a PR, then works through Qodo's findings. Labels track it (`agent-working`, then `agent-done` or `agent-needs-help`). It never merges or pushes `main`. Example: [PR #216](https://github.com/ephemerallyCaden/qodo-2026/pull/216) for ticket [#209](https://github.com/ephemerallyCaden/qodo-2026/issues/209). | [`factory/`](factory), [AGENTS.md](AGENTS.md#agent-runner-factory), [feature doc](docs/features/agent-runner.md) |
| Definition of done | Every valid High or Medium Qodo finding is fixed with a test that fails first, or disputed with evidence recorded in Qodo. A skipped review never counts as clean, and the reviewed commit must be the PR's head. That is the rule, and not every merge met it: `npm run factory -- report --metrics` counts 9 merged PRs with a High or Medium finding still unsettled. Qodo's trial cap of 100 reviews a day stopped reviews after 03:12Z on 2026-12-03, so the last merges went through a local gate instead: green CI, local tests and an independent bar-raiser review ([#273's record](https://github.com/ephemerallyCaden/qodo-2026/pull/273#issuecomment-7384028519)). | [AGENTS.md](AGENTS.md#definition-of-done-the-saved-quality-gate) |
| House rules | 15 numbered rules, each with its reason and how it is checked (a test, a lint rule, or review where no tool enforces it yet, as each rule says): evidence or unknown, private by construction, same input same output, pixel honesty, palette consistency, understanding not output, NUL-framed git output, async state survives a retry, one rule one place, state files go through `src/state`, latest result wins, docs and checks say only what's enforced, derived values follow their source, work is bounded before it happens, and UI state survives a re-render. | [AGENTS.md](AGENTS.md), [CONSTITUTION.md](CONSTITUTION.md) |
| `visual-proof` | For a view change: builds the base and the head, films the same scene from the same data, takes every capture twice and requires the takes to match pixel for pixel, scans the frames for private data, and writes a text summary Qodo can read, since Qodo can't see images. | [`.claude/skills/visual-proof`](.claude/skills/visual-proof/SKILL.md) |
| `fix-proof` | Removes a fix's logic on a scratch branch and records which of its tests fail, then restores it. A test that still passes without the fix doesn't test the bug. | [`.claude/skills/fix-proof`](.claude/skills/fix-proof/SKILL.md) |
| Findings sweep | Each runner tick groups Qodo findings from the owner's PRs and local reviews by the mistake they make. A mistake seen 3 times across 2 tickets opens a [`rule-proposal`](https://github.com/ephemerallyCaden/qodo-2026/issues?q=label%3Arule-proposal) issue with a draft rule; the human adopts or closes it. | [`factory/`](factory), [feature doc](docs/features/repeat-findings.md) |
| Agent roles and guards | Feature agents, debuggers, scouts and bar-raisers each have a prompt, and a hook checks every shell command they run: feature agents can't push, merge, open or close PRs and issues, move branches, run git aliases or publish, and scouts run only read-only commands. | [`.claude/agents/`](.claude/agents), [`.claude/hooks/agent-guard.mjs`](.claude/hooks/agent-guard.mjs) |
| CI | Build, typecheck, lint and tests on Node 20 and 22, plus render tests and golden images under SwiftShader, on every PR and session-branch push. | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |

## Daily hackathon posts

| Day | Challenge | My post |
|---|---|---|
| 1 | Your factory’s first delivery | [My project: Commet](https://github.com/orgs/qodo-hackathon/discussions/2#discussioncomment-19408392) |
| 2 | Your factory, your rules | [My factory's house rules](https://github.com/orgs/qodo-hackathon/discussions/4#discussioncomment-19429326) |
| 3 | Connect your factory to the backlog | [Ticket → branch → PR](https://github.com/orgs/qodo-hackathon/discussions/5#discussioncomment-19536827) |
| 4 | Automate your factory’s first job | [It runs in my sleep now](https://github.com/orgs/qodo-hackathon/discussions/6#discussioncomment-19550653) |
| 5 | Make your factory self-improve | [Improving the continuous-improver](https://github.com/orgs/qodo-hackathon/discussions/7#discussioncomment-19553529) |
| 6 | Ask your codebase before you build | [Wisdom caught a bug in my drones feature](https://github.com/orgs/qodo-hackathon/discussions/8#discussioncomment-19685476) |
| 7 | Close the feedback loop | [Every agent session is a drone now](https://github.com/orgs/qodo-hackathon/discussions/9#discussioncomment-19761460) |
| 8 | Review before you commit | [Leave a note on a planet](https://github.com/orgs/qodo-hackathon/discussions/10#discussioncomment-19761464) |
| 9 | Set up quality gates | [A saved quality gate for the drone panel](https://github.com/orgs/qodo-hackathon/discussions/11#discussioncomment-19773624) |
| 10 | Factory with verification | [One ticket, every gate](https://github.com/orgs/qodo-hackathon/discussions/12#discussioncomment-19782490) |
| 11 | make the reviewer yours | [Telling the reviewer how my project works](https://github.com/orgs/qodo-hackathon/discussions/13#discussioncomment-19820999) |
| 12 | Give your factory the full picture | [Orbiting planets](https://github.com/orgs/qodo-hackathon/discussions/14#discussioncomment-19821076) |
| 13 | Teach your factory a new skill | [The visual-proof skill: the drone is always visible](https://github.com/orgs/qodo-hackathon/discussions/15#discussioncomment-19829408) |
| 14 | Turn your quality gate into a workflow. | ["Qodo Approved" label and another human gate](https://github.com/orgs/qodo-hackathon/discussions/16#discussioncomment-19822697) |
| 15 | Show your factory | [Video demo](https://github.com/orgs/qodo-hackathon/discussions/17#discussioncomment-19830417) |
| 16 | Scan your repo with Arnica | [Getting Arnica to see my repo](https://github.com/orgs/qodo-hackathon/discussions/18#discussioncomment-19837727) |
| 17 | What did your agent decide? | [Fog and mist now signal levels of understanding](https://github.com/orgs/qodo-hackathon/discussions/19#discussioncomment-19906838) |
| 18 | Turn a red build into useful feedback | [The spaceship's first red build](https://github.com/orgs/qodo-hackathon/discussions/20#discussioncomment-19915277) |
| 19 | What is your factory learning? | [Do our command-guard findings point to one gap?](https://github.com/orgs/qodo-hackathon/discussions/21#discussioncomment-20011062) |
| 20 | Monitor your factory’s output | [Checkly watching the live demo](https://github.com/orgs/qodo-hackathon/discussions/22#discussioncomment-20011022) |
| 21–23 | Finalize your software factory | [Final submission](https://github.com/orgs/qodo-hackathon/discussions/23#discussioncomment-20093669) |

## Who wrote what

The code is written by AI coding agents under the factory's gates above, with the human's decisions recorded in the PRs and issues. The daily posts were drafted by my AI agents from the factory's own records (PRs, reviews, CI runs), then edited and posted by me.

## Docs

- [CONSTITUTION.md](CONSTITUTION.md): product principles, what agents may do alone, and the quality gates.
- [AGENTS.md](AGENTS.md): house rules for every coding agent and for Qodo. [CLAUDE.md](CLAUDE.md) adds the build commands and layout notes for Claude Code.
- [docs/features/](docs/features): one doc per feature, with requirements and their status.
- [docs/design/art-direction.md](docs/design/art-direction.md): the pixel-art spec, including what every visual channel encodes.
- [docs/contracts/phase2.md](docs/contracts/phase2.md): the snapshot, layout, fog and local API contracts.

## License

MIT, see [LICENSE](LICENSE). The bundled OpenDyslexic font (`web/src/fonts/`, unmodified) is under the SIL Open Font License 1.1 (`web/src/fonts/OFL.txt`).
