# Feature: accessibility settings

## Status
Built (2026-12-02): tier 1 (S1–S12) and tier 2 (T1–T3), in the combined accessibility PR. Tier 3 is the follow-up.

## Trigger
The human, 2026-12-02: "instead of it being in the toolbar, there should be a settings screen with loads more accessibility options."

## Decisions (human, 2026-12-02)
- D1. A **settings dialog** with a live preview: an opaque dialog to one side, in the same style as the other panels. Every change applies immediately, so the reader sees the effect on the map beside it. Esc or Close shuts it, and focus returns to the control that opened it.
- D2. **Opening it:** a gear button in the HUD, a keyboard shortcut, and a visible "accessibility settings" link on the demo's title card, so a reader can set things up before pressing Play.
- D3. **Tiers.**
  - Tier 1, before the freeze: the dialog, the gear, the shortcut and the title-card link; font (`readable-fonts.md`); text size; letter and line spacing; high-contrast UI; motion controls; the keyboard shortcut list.
  - Tier 2, if time allows: camera and mouse speed; screen-reader detail; click-only mode.
  - Tier 3, after the hackathon: colour-blind-friendly health as a **health tag on planet labels** (for example `src/core · ice`); bigger planet labels; fewer labels on the map. All three touch the label canvas and `view.ts`, which the other session is editing tonight.
- D4. "Reduce motion" moves into the dialog. *(Updated 2026-12-03: the pixels slider moved into the dialog too, in the Reading tab; the dialog is now full screen with tabs, after the human picked mockup B.)*
- D5. Everything is remembered in the browser, in one localStorage record (`readable-fonts.md` D2). Test mode (`?test=1`) ignores it.

## Requirements: tier 1
- [x] S1. **Dialog.** A WAI-ARIA modal dialog (`role="dialog"`, `aria-modal`, labelled "Accessibility settings"). Focus moves into it on open, Tab is trapped inside, Esc and Close shut it, and focus returns to whatever opened it. It's opaque, with no translucency, gradient, shadow or transition (demo.css and art rules), and its colours come only from the palette CSS variables (Rule 5). It docks to one side without covering the HUD, and it fits at 1280×720 and 1024×768 in every text size, scrolling inside if it has to. It's in both the product and the demo page (the page-parity test).
- [x] S2. **Opening.** A gear button in the HUD with an accessible name. A keyboard shortcut that doesn't clash with existing keys (WASD, R, F, [ ], H, Esc, the tour's) and is listed in S8. A link on the demo's title card, "accessibility settings", that opens the dialog before Play, without starting the demo. Every option is reachable by keyboard and by pointer.
- [x] S3. **Live preview.** Each change applies at once to the HUD, the panels and the map, with no reload, and is saved at once.
- [x] S4. **Font:** pixel (default), OpenDyslexic or plain, as in `readable-fonts.md` R2–R12. The control moves from the HUD into the dialog, and each option is drawn in its own face.
- [x] S5. **Text size:** at least 3 steps, default 100%. It scales all UI text in every font mode (the bitmap text by whole-number pixel steps, so it stays crisp). Panels grow or scroll to fit, with no clipping (R9's checks run at each step). On the demo's title card, the wordmark never grows, and DEMO and Play grow only by whole grid steps (k at 100% and 150%, 2k at 200%; `sceneTextScale`).
- [x] S6. **Spacing:** normal (default) or wide, which adds extra letter and line spacing to UI text in the reading fonts. Its effect on bitmap text is the agent's call; it can leave bitmap text alone and say so. It's offered as reader choice, not as a proven aid. Extra spacing is the measured lever (Zorzi et al. 2012).
- [x] S7. **High-contrast UI:** stronger text and panel contrast, solid 2 px borders and bold focus outlines in the HUD, panels and dialog. Text contrast is at least 7:1 (WCAG AAA). The map's own colours are unchanged. It's built from the existing palette variables, or from new ones added deliberately under Rule 5 and named in the PR.
- [x] S8. **Motion:** "reduce motion", moved here, still defaulting to the OS setting and still overriding it once chosen. Plus "pause all animation", which freezes orbits, spin, drones, debris drift and sweeps, and "no flashes", which turns off one-shot sweeps and any brightness pulse. Check what reduce motion already freezes (art §10: "reduced motion freezes") and fill only the gaps. Determinism and the loop lock are unchanged when these are off.
- [x] S9. **Keyboard shortcut list:** a readable section in the dialog listing every key and what it does, generated from the view's real key bindings rather than retyped, so it can't drift. It's read-only; there's no remapping.
- [x] S10. **Defaults unchanged.** With every setting at its default: goldens, colour floors, bitmap-metric specs and the Checkly journey pass unchanged; there's no new off-origin request; and the demo's privacy gate passes.
- [x] S11. **Persistence:** one namespaced localStorage record, validated key by key. An unknown, invalid or blocked record falls back to the defaults without throwing. Applied before first paint. Ignored in test mode.
- [x] S12. **Tests:** Playwright for the dialog's keyboard and focus behaviour, the title-card link, persistence and reload, each tier 1 option's visible effect, and no clipping at each text size × reading font × both viewport sizes. Vitest for the prefs record's validation.

## Requirements: tier 2 (only after tier 1 is green)
- [x] T1. **Camera and mouse speed:** a slider that scales fly, turn and zoom rates (default 1×). Determinism in test mode is unchanged.
- [x] T2. **Screen-reader detail:** brief or full for the live summary, and announce changes on or off.
- [x] T3. **Click-only mode:** hides keyboard-only hints, and every keyboard action has an on-screen button (focus next and previous planet, home, up and down).

## Contract: the prefs record
`readable-fonts` builds a generic prefs store, with `font` as its first key. `accessibility-settings` adds the other keys to it. It's one record, `commet.prefs` in localStorage, holding a versioned JSON object. Every key is validated against its allowed values, and an invalid key falls back to its default on its own. The API is get, set and subscribe, plus an apply-before-first-paint entry used by `main.ts` and `demo/main.ts`. Test mode bypasses it.

## Assumptions
- [x] A1. The current reduce-motion path already freezes the planets. To verify (S8).
- [x] A2. The view's key bindings can be listed from one source (S9). If they're scattered, the agent collects them into one table without changing behaviour.

## Tasks
- readable-fonts (feature agent, `feature/readable-fonts`): the generic prefs store, the font plumbing, the vendored font, the CSP and the privacy gate (`readable-fonts.md`). No HUD control.
- a11y-settings (feature agent, `feature/a11y-settings`, based on `feature/readable-fonts`): S1–S12, then T1–T3. It rebases onto `feature/readable-fonts` when that's done, and is the branch handed to the merging session.
