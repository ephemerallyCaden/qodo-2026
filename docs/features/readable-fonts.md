# Feature: readable fonts

## Status
Ready. Build it before the 05:00 UTC Dec 3 freeze, after the must-ship work. It's dropped if it isn't green by the freeze (human, 2026-12-02).

## Trigger
The human, 2026-12-02: "for accessibility we should be able to change the font of the demo to something more readable for people with dyslexia and also just normal font".

## Decisions (human, 2026-12-02)
- D1. The dyslexia option is **OpenDyslexic**.
- D2. The choice is **remembered in the browser** (localStorage). The demo's title card copy changes so it stays true.
- D3. Priority: after must-ship, before the freeze. It's merged by the must-ship lead's session (it fast-forwards session/week1), based on PR #267.
- D4. Art direction §3 and §10 and AGENTS.md Rule 4 are amended: an opt-in reading font for UI text, at native resolution and outside the pixel pass, with the bitmap font as the default. That amendment is part of this branch.
- D5. Scope before the freeze: all DOM text and all bitmap-drawn UI text. Planet and scene labels on the label canvas stay bitmap for now (follow-up).
- Lead defaults: "plain" is the system sans-serif stack, with nothing bundled. Diff and command text stays monospace in every mode, because its alignment matters. In the product, a localStorage choice is per origin, and `commet open` picks a port on every launch, so the choice survives only with a fixed `--port`. A shared `.git/commet/` prefs route, together with onboarding O5, is a follow-up.

## Requirements
- [ ] R1. *(Moved: the control lives in the accessibility settings dialog, `accessibility-settings.md` S4; human, 2026-12-02.)* The view (product and demo) has a font control with three options: **pixel** (default), **OpenDyslexic** and **plain**. It's keyboard-operable and has an accessible name, and the current choice is announced. The control is in both HTML pages (the page-parity test).
- [ ] R2. With OpenDyslexic or plain chosen, every DOM text surface uses that font: drone, crew and debris panels, `#counts`, the directory view, the review panel's DOM parts, and the demo's lede, fine print, legend text, "how" and captions. Diff and command text stays monospace.
- [ ] R3. With OpenDyslexic or plain chosen, every bitmap-drawn UI text surface shows real text in that font instead: the HUD labels ("pixels N", "reduce motion", "files"), the error screen, the review panel's headings, buttons, paths, counts and "captain's log", the tree panel's bitmap text, and the demo's title card text (the pitch), Play button, DEMO label, badge, legend titles and Close. The big **COMMET** wordmark is a logo, not reading text: it stays as it is in every mode, with the accessible name "Commet". A separate logo redesign is replacing it (human, 2026-12-02). The accessible name stays correct, and no text is announced or present twice.
- [ ] R4. Planet and scene labels on the label canvas stay bitmap in every mode (D5). Code-layer glyphs and icons are untouched (art direction §9).
- [ ] R5. The choice persists in localStorage under a namespaced key, and is applied before first paint, so pixel text doesn't flash first. Storage errors (blocked or full) fall back to pixel without throwing. Test mode (`?test=1`) ignores the preference.
- [ ] R6. **Pixel mode is unchanged:** goldens, colour floors, the bitmap-metric specs (`review.spec.ts` #169, `crew-panel.spec.ts`) and the Checkly journey (`monitoring/checkly`) all pass as they are. `npm test` in `monitoring/checkly` passes against a local build.
- [ ] R7. OpenDyslexic is **self-hosted**, with no off-origin request in any mode. It's the unmodified upstream file, with its OFL licence and copyright notice shipped next to it (OFL FAQ 1.20). It's referenced from CSS only, not through a `<link rel=preload>` in index.html (the static-site test). The demo CSP changes from `font-src 'none'` to `font-src 'self'`, and nothing else loosens. The product server CSP is already `default-src 'self'`.
- [ ] R8. **Privacy gate:** `web/demo/site.ts` and the visual-proof privacy scan treat a font file as clean only if its SHA-256 equals the pinned, reviewed hash. Any other binary is still scanned as it is today. A fail-first test shows that an unpinned binary carrying a path-like byte run still fails the gate, and that the pinned font passes. It's privacy-critical: the gate must not get weaker for anything except that one hash.
- [ ] R9. **Layout:** at 1280×720 and at the smallest panel size from #267, no panel text is clipped or overflows in either reading font, and HUD controls don't overlap. A Playwright check covers each mode.
- [ ] R10. The demo title card copy stays true with D2, for example "nothing you do leaves your browser". The noscript line stays as it is.
- [ ] R11. The option is described as reader choice ("easier for some readers to read"), never as a proven aid: studies found no measured reading gain from OpenDyslexic (Wery & Diliberto 2017; Kuster et al. 2017).
- [ ] R12. Docs: CLAUDE.md or the README mention the option. The new dependency or vendored asset has a one-line justification in the PR.

## Assumptions
- [x] A1. No text is drawn into the 320×180 target. **Verified** (font-scout [SOURCE] overlay.ts, frame.ts).
- [x] A2. Goldens compare only the low-resolution target, so a font change outside it can't move them. **Verified** (test/render/frame.ts).
- [x] A3. The unmodified upstream OpenDyslexic v0.990 Regular woff2 (103,336 B) passes today's gate by chance, while the fontsource builds don't. **Probed**, but it's still a byte lottery, hence R8.
- [ ] A4. Bold isn't needed. Browsers synthesise it, or headings use Regular. The agent decides, and if it adds Bold, R7 and R8 apply to it too.

## Flow
The control changes → `font-pref` writes localStorage and sets `html[data-font]` → CSS `--ui-font` switches the DOM text → the bitmap hosts (HUD, panels, demo page) re-render as DOM text through the existing re-render hooks (`hud.scale`, `panel.scale`, `tree.scale`, `paintAll`) → the browser fetches the woff2 from the same origin the first time OpenDyslexic text appears.

## Research
font-scout L1, 2026-12-02 (JOURNAL). Its surface table, file list and the evidence on dyslexia fonts are summarised above.

## Tasks
- Task: readable-fonts (one feature agent, `feature/readable-fonts`, based on PR #267) covers R1–R12.

## Follow-ups (after the hackathon)
- Planet and scene labels on the label canvas, through a font provider that measures and draws (L).
- A shared prefs route in `.git/commet/` so the product remembers the choice across launches (with onboarding O5).
- Letter-spacing or size options, since extra spacing is the measured lever (Zorzi et al. 2012).
