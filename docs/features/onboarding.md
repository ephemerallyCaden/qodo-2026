# Feature: Onboarding (one command, first-run tour)

## Status
Ready (2026-12-02)

## Trigger
The human, 2026-12-02: "I want the app to be fully feature complete by the end of today! And hopefully with a nice easy intuitive flow to activating and understanding it." They chose "one command + in-app tour".

## Requirements
Activation (CLI)
- [x] O1. **One command.** In any git clone, `commet` with no subcommand (and so `npx commet` once published) runs a guided start: check the repo, scan (with a progress line), confirm the content root (#71's guess and confirm), offer the agent hooks (#77's consent), offer the AI opt-in (U11, default no), then open the view on the hardened server (R14) and print its URL.
- [x] O2. **Answer once.** Every question is saved in `.git/commet/config.json`, so a second run goes straight to scanning and opening. `--yes` accepts every default. Without a TTY nothing is asked: the defaults apply and the output says which, plus how to change them.
- [x] O3. **Errors say what to do next.** Not a repo, no commits, a shallow clone (exit 3: suggest `git fetch --unshallow`), no browser to open (print the URL), a port in use. Exit codes stay as documented in CLAUDE.md.

Understanding (view)
- [x] O4. **First-run tour.** The first time the view opens for a repo, a short, skippable tour walks through what's on screen, using the real scene: the camera moves to each thing and its panel opens. The steps cover:
  - the star system (star = repo, planets = top-level folders, moons = second-level, size = lines of code)
  - fog (fogged, haze, clear: what you haven't seen, have seen, and have understood)
  - drones (your AI agent sessions) and the crew ship (teammates)
  - debris (stale branches)
  - how to clear fog: click a planet, read or chart it, start a mission

  It ends on "start here": the suggested first planet (#210) or today's daily mission (#205) when those exist.
- [x] O5. **Seen once, reopenable.** The tour is shown once per repo, and that is remembered across launches (the port changes on every launch, so per-origin browser storage isn't enough). It can always be replayed from the help control.
- [x] O6. **Always-on help.** The product view gets the legend the demo already has (what each colour, shape and line means) behind a help control.
- [x] O7. **Accessible.** Keyboard only (Tab/Enter/Esc), reduced motion respected (no camera flights, just cuts), labels and UI crisp outside the pixel pass (principle 4), and no control hidden under the tour's card (the #250 lesson).
- [x] O8. **The demo too.** (Republish approved 2026-12-02, same gates as 11-28.) The public demo (showcase fixture) shows the same tour after Play, since that's where judges meet Commet.

## Assumptions
- [x] The content-root confirm (#71), hook consent (#77) and `commet open` (R14) already exist; O1 orchestrates them rather than re-implementing them. (Verified in CLAUDE.md, Build & Test.)
- [x] The AI opt-in step uses the consent store from #202 (agent bridge). **Mapped:** `offerAi({ dir, ask, say })` in `src/cli/start-ai.ts` reads `agentStatus(dir)`. While consent is unasked and a real terminal can answer, it says what is sent, what never is, to whom, the model and the daily cap, then asks once (`Turn on AI features for this repo? [y/N]`, Enter is no) and records the answer with `setAgentConsent(dir, …)`; end of input records nothing. Under `--yes` or without a TTY it never asks and never records anything, and says to turn AI on with `commet agent on` or in the view. Once answered it isn't asked again (docs/contracts/agent-bridge.md §4).
- [x] `npx commet` needs an npm publish, which needs the human. O1 is verified with `node dist/cli.js` / `npm link`. **Superseded** by the install decision below: `npx github:ephemerallyCaden/qodo-2026` builds through `prepare`. It was verified with `npm pack` + `npx --package=<tgz>` and a `git+file://` install of the branch.

## Tasks
- O1–O3: onboard-cli (feature agent)
- O4–O8: onboard-tour (feature agent)

## Decisions (2026-12-02, the human)
- Install: `npx github:ephemerallyCaden/qodo-2026`, which needs a `prepare` build step. No npm publish.
- Tone: plain for explanations, in-world for mission starts and wins.
- Code freeze: 05:00 UTC, Dec 3.

## Completion
- O1–O3: `feature/onboard-cli` (`src/cli/start.ts`, `src/cli/start-ai.ts`, `src/state/start.ts`, `test/start.test.ts`).
- O2 storage: the roots stay in `config.json` (`{ roots }`, unchanged). The hooks answer goes in its own `.git/commet/start.json` (`{ start: 1, hooks }`), so no version of commet reads config.json as damaged.
