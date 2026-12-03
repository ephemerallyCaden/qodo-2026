# Commet's software factory: the diagram

Files: `factory.svg` (source, plain text with a `<title>` and `<desc>`), `factory.png` (1600×900) and `factory@2x.png` (3200×1800), both rendered from the SVG with `rsvg-convert`. It is drawn as the factory stands **once tonight's open factory PRs land**; section 4 says which parts are live now.

Style: Commet's pixel style on a 4 px grid. Every station has the same box: a 1-pixel ink outline (`#12173d`), 2-step pixel corners, a flat fill and a top band. Fills, belts and lines all come from BLK 36, the palette `docs/design/art-direction.md` uses for the crew. Text stays crisp vector type in the system font. Colour encodes role, and the same colours are used in the Mermaid version below:

| Role | Fill | Band | Tag |
|---|---|---|---|
| Factory machinery | `#ffffff` | `#c1d9f2` | none |
| Qodo touchpoint | `#b991f2` (purple) | `#8c51cc` | QODO, white on `#643499` |
| Human gate | `#ffe091` (gold) | `#ff965f` | HUMAN, ink on `#ff965f` |
| Needs help | red dashed line, `#d83843` | | |

## 1. Caption

Commet is built on a factory floor. A GitHub issue with acceptance criteria goes in on the left once a human labels it `ready-for-agent`. The runner (or the team lead) claims it, and Qodo's Codebase Wisdom checks the ticket against the code. A sandboxed Claude Code agent then builds it and runs the checks. Qodo reviews the PR, and the `qodo-gate` status passes it only when every High and Medium finding is fixed or disputed. The lead fast-forwards it into `session/week1`, and a human merges it to `main`. Purple marks every Qodo touchpoint and gold every human gate. Underneath, a return belt turns Qodo findings that repeat into rule proposals. The ones a human adopts become AGENTS.md rules, which the agents and Qodo both read.

## 2. Alt text

Pixel-art diagram titled "Commet's software factory", subtitle "A ticket goes in on the left and comes out a merged, shipped change." Legend: white boxes are factory machinery, purple is Qodo, gold is a human gate, and a red dashed line means needs help.

A conveyor belt runs left to right with nine numbered stations on it. Items ride the belt: a ticket card under station 1, a crate under station 4, a crate marked PR under station 6, and a crate with a tick under station 9.
1. Ticket (gold, HUMAN tag): issue + criteria, labelled ready-for-agent by a human.
2. Claim (white): the runner, every 15 min, or the team lead.
3. Wisdom (purple, QODO tag): checks the ticket against the code and similar past PRs.
4. Build (white): a Claude Code agent with no keys, no network and no push.
5. Checks (purple, QODO tag): types, lint and tests, plus a local Qodo review.
6. Review (purple, QODO tag): the PR, CI and Qodo's review, with at most 2 fix rounds. An arrow rises into it from a purple box: "Qodo Auto fix: every severity, as separate PRs".
7. qodo-gate (purple, QODO tag): every High and Medium finding fixed or disputed. An arrow rises into it from a gold box with a HUMAN tag: "High Merge Risk waits for human-read".
8. Merge (white): the lead fast-forwards it into session/week1.
9. Ship (gold, HUMAN tag): a human merges it to main, through the PR-only ruleset. An arrow leads down to a white box: "Live demo on GitHub Pages; Checkly opens it every hour".

Two lines return over the top of the belt, both into Ticket:
- Red, dashed, from stations 2 to 6: "Needs help: a stopped run gets agent-needs-help and a table of what passed. Only a human re-queues it."
- Slate, from qodo-gate: "Deferred: a valid finding left for later becomes a qodo-deferred issue, and so a new ticket."

Below, the "Learning loop" ("Qodo findings that repeat come back as house rules. A human decides which."): a purple dashed line, "every runner tick reads the Qodo findings", runs from Review down to a second belt that runs right to left through five stations:
1. Sweep (purple, QODO tag): each tick logs Qodo findings in a ledger.
2. Repeat (white): the same mistake 3 times, across 2 tickets.
3. Propose (white): a rule-proposal issue; proposals are capped, deduped and ranked.
4. Adopt (gold, HUMAN tag): a human labels it ready-for-agent.
5. AGENTS.md (white): a new house rule, with a lint or a test first where one can catch it.

From AGENTS.md, a line rises and splits into two arrows: one up into Build ("the agents read it") and one up into Review ("and so does Qodo").

## 3. Mermaid (for the README)

Same stations and loops, in the same role colours. 🧑 marks a human gate; dotted lines are the loops.

```mermaid
flowchart LR
  T["1 Ticket<br/>issue + criteria<br/>🧑 a human labels it ready-for-agent"]
  C["2 Claim<br/>runner every 15 min,<br/>or the team lead"]
  W["3 Wisdom · Qodo<br/>ticket vs the code<br/>and similar past PRs"]
  B["4 Build<br/>Claude Code agent:<br/>no keys, net or push"]
  K["5 Checks<br/>types, lint, tests<br/>+ local Qodo review"]
  R["6 Review · Qodo<br/>PR, CI, Qodo review<br/>at most 2 fix rounds"]
  AF{{"Qodo Auto fix<br/>every severity,<br/>as separate PRs"}}
  G["7 qodo-gate · Qodo<br/>every High/Medium<br/>fixed or disputed"]
  M["8 Merge<br/>lead fast-forwards<br/>into session/week1"]
  S["9 Ship<br/>🧑 a human merges it to main<br/>(PR-only ruleset)"]
  D["Live demo on GitHub Pages<br/>Checkly opens it every hour"]
  HR{{"🧑 High Merge Risk<br/>waits for human-read"}}
  NH["Needs help<br/>agent-needs-help +<br/>a table of what passed"]

  T --> C --> W --> B --> K --> R --> G --> M --> S --> D
  AF -.-> R
  HR -.-> G
  C -.-> NH
  W -.-> NH
  B -.-> NH
  K -.-> NH
  R -.-> NH
  NH -.->|"🧑 only a human re-queues it"| T
  G -.->|"deferred finding:<br/>qodo-deferred issue"| T

  subgraph loop["Learning loop"]
    direction RL
    SW["Sweep · Qodo findings<br/>each tick, to a ledger"]
    RP["Repeat<br/>same mistake 3×<br/>across 2 tickets"]
    PP["Propose<br/>rule-proposal issue,<br/>capped, deduped, ranked"]
    AD["Adopt<br/>🧑 a human labels it<br/>ready-for-agent"]
    AG["AGENTS.md<br/>a new house rule,<br/>lint or test first"]
    SW --> RP --> PP --> AD --> AG
  end
  R -.->|"every runner tick reads<br/>the Qodo findings"| SW
  AG -.->|"the agents read it"| B
  AG -.->|"and so does Qodo"| R

  classDef machine fill:#ffffff,stroke:#12173d,stroke-width:3px,color:#12173d
  classDef qodo fill:#b991f2,stroke:#12173d,stroke-width:3px,color:#12173d
  classDef human fill:#ffe091,stroke:#12173d,stroke-width:3px,color:#12173d
  classDef help fill:#ffffff,stroke:#d83843,stroke-width:3px,stroke-dasharray:6 4,color:#12173d
  class C,B,M,D,RP,PP,AG machine
  class W,K,R,G,SW,AF qodo
  class T,S,HR,AD human
  class NH help
  linkStyle default stroke:#293268
```

## 4. What's live tonight and what's planned

As of 2026-12-03 00:35Z. "Live" means on `session/week1` or on GitHub now. Two settings only take effect from `main`, which next updates after the 05:00Z freeze. Those are marked.

| Piece in the diagram | State | PR |
|---|---|---|
| Ticket: issue, criteria, `ready-for-agent` | Live | — |
| Claim: launchd runner every 15 min, labels `agent-working` → `agent-done` / `agent-needs-help`; or the team lead | Live (the lead's path merged 91 of 95 PRs) | — |
| **Wisdom**, as a pre-build step | **Planned.** Today Codebase Wisdom is run by hand (Day 6; #148 on Day 10), not as a standing step | #395 (runner), #404 (`/wisdom-check` for the lead's agents) |
| Build: sandbox with no credentials and no network; guard hooks against push, merge and publish; AGENTS.md rules | Live | — |
| Checks: build, typecheck, lint, tests | Live | — |
| Checks: one local Qodo review before the PR | Live for the lead's agents (AGENTS.md, merged 2026-12-03 00:16Z). The runner's sandbox can't reach Qodo, so its runs skip it; the PR review is their gate | #306 (merged) |
| Checks: a timed-out check stops the run as a timeout | **Planned** (hard timers on each check) | #395 |
| Review: PR to `session/week1`, CI (Node 20/22, render goldens), Qodo PR review, at most 2 fix rounds | Live | — |
| Review: Qodo reads REVIEW.md; Merge Risk labels | Merged, but **live only once `main` updates** (Qodo reads `.pr_agent.toml` from the default branch only) | #308 (merged) |
| Review: **Qodo Auto fix**, every severity, as separate PRs; the factory's own loop still owns High and Medium | **Planned.** Configured (`action_level_threshold = 1`, the human's decision) but live only once `main` updates, so no Auto fix PRs land on tonight's PRs | #308 (merged) |
| Review: the ticket's `## Decisions` as Qodo review notes; `@qodo` replies for disputed findings | **Planned** | #395 (runner), #404 (`/qodo-notes`, `/qodo-dispute`) |
| **qodo-gate** commit status, with High Merge Risk waiting for `human-read` | **Planned.** It runs on `pull_request_target`, which GitHub takes from the default branch, so it goes live only once its workflow file reaches `main` **and** the `QODO_API_KEY` secret and `QODO_GATE=on` variable are set. Until then `npm run factory -- gate --pr <N>` (same PR) is the check of record, and today the lead applies the definition of done by hand | #393 |
| Merge: the lead rebases and fast-forwards | Live | — |
| Ship: the human merges `session/week1` → `main` (ruleset "main: PR only, no force-push or deletion") | Live | — |
| Live demo on GitHub Pages | Live (published from the `gh-pages` branch, not by the `main` merge; republished 2026-12-03) | — |
| Checkly, hourly | Live: a Checkly browser check of the live demo, hourly from us-east-1, redeployed 2026-12-03 01:03Z from `monitoring/checkly` | — |
| Needs help: `agent-needs-help` with a summary table; only a human re-queues | Live (the runner never adds `ready-for-agent`). Wisdom stops, orphaned runs and check timeouts as new reasons are planned | #395 |
| Deferred: `qodo-deferred` issues | Live (label in use, e.g. #398, #400, #401) | — |
| Sweep, ledger, 3 findings across 2 tickets → `rule-proposal` | Live | — |
| Proposals capped (10 open), deduped, ranked; code-first drafts | **Planned** | #391 |
| Adopt by labelling `ready-for-agent` → AGENTS.md rule | Live (Rules 8–12 adopted from 17 proposals) | #306 (merged) |
| "lint or test first": a rule enforced as code | **Planned** as the default. Example: the privacy canary that adopts proposal #121 as a test | #391, #397 |
| Not in the image: report-only mutation testing and supply-chain checks in CI | **Planned** | #394 |
| Not in the image: `npm run factory -- report --metrics` | **Planned** | #391 |
| Not in the image: `fix-proof` and `visual-proof` skills | Live | — |

Not drawn: #396 (Qodo MCP setup with a read-only guard). It's local dev setup, not a station a ticket passes through. #395's WIP limit ships switched off.
