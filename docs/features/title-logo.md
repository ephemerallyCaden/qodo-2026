# Feature: the title logo

## Status
Built (2026-12-02), in the combined accessibility PR. W8 is a demo before/after proof made with a scratch script, because visual-proof has no demo scene (evidence/title-logo-proof-v2).

## Trigger
The human, 2026-12-02: "I also want to fix the Commet logo/title screen, the big pixel art text right now breaks our rule of pixel inconsistency, and also looks bad. I think we need a custom logo or some text".

## The problem (logo-lab, measured)
The demo title draws COMMET in the 3×5 UI font at a fixed 8 CSS px per font pixel, whatever the scene's upscale. At ×3 it falls off the scene's grid (2.67 internal px per title pixel, and 260 of 1,520 cells hold two colours), and one screen shows five pixel sizes. That breaks art direction §1 pillar 2: "Every pixel on screen is a real low-resolution pixel."

## Decisions (human, 2026-12-02)
- D1. **Concept E:** B's comet-commit emblem with A's two-band cloud wordmark, under one top-left key light, with the 1 px offset shadow over the whole mark. It comes in two lockups, stacked and side by side, chosen by measuring the card (lab `mockups/logo-lab/`, `feature/logo-lab` 1ec2cf9b).
- D2. The art-direction §3 and Rule 4 wordmark sentence is approved (it's on this branch).
- D3. The rest of the title card goes on the grid as well: DEMO and Play at the scene's scale, and the pitch at the label scale but never under 2 px per font pixel.
- D4. The 16 px comet becomes the favicon.
- D5. The autofocus scroll fix is in scope.

## Requirements
- [x] W1. The title card's wordmark is concept E, drawn from code-defined pixel data, never a font or an image file. One wordmark pixel is one internal pixel at the current upscale, and every cell holds one colour at ×2, ×3 and ×4 (a grid-placement test). Colours come from `src/core/palette.ts` only.
- [x] W2. **Lockup choice:** stacked unless it makes the card scroll, then side by side if that fits. It's re-chosen on resize, a DPR change, and a change of text size or reading font (the accessibility settings). It's a pure function with a unit test, and a browser check confirms stacked at 1280×720 and side by side at 960×540.
- [x] W3. **Accessibility:** the h1's text stays "Commet", and the pixels are `aria-hidden`. The wordmark stays the same in every reading-font mode and text size (`readable-fonts.md`).
- [x] W4. **The rest of the card on the grid:** `#demo-label` and `#demo-play` are drawn at the scene's scale (`pass.scale`; at 200% text size, twice that, `sceneTextScale`), and the pitch at `max(2, fontScale(pass.scale))`. They're repainted on resize and DPR change. In the reading-font modes they follow `readable-fonts` R3 instead (real text), with no doubled text, and the Checkly journey's exact `#demo-label` text assertion still passes in pixel mode.
- [x] W5. **No scroll on open:** the demo opens with the title card scrolled to the top at 640×360 and at every size (autofocus removed, since `titleScreen()` already focuses Play with preventScroll).
- [x] W6. **Favicon:** the 16 px comet replaces the lush-planet favicon (`web/demo/site.ts` faviconSvg). It's still inline and self-only.
- [x] W7. **Nothing else changes:** after Play, goldens, colour floors and the Checkly journey (`monitoring/checkly` `npm run test:local`) are unchanged. There are no off-origin requests, the privacy gate passes, and page parity holds.
- [x] W8. A visual-proof of the title screen before and after, at 1280×720, 960×540 and 640×360, and its summary pasted in the PR.

## Constraints
- PR #280 (the first-run tour) moves the demo legend and its bitmap helpers from `web/src/demo/page.ts` into `web/src/ui/{legend,bitmap}.ts`. Rebase once it merges.
- `readable-fonts` changes how the card's bitmap text is drawn (uiText). This branch is based on it and has to stay compatible with it.
- A fractional per-canvas CSS translate drifted 1 device px at ×3 in Chromium (lab). Paint on one layer the size of the view canvas.

## Tasks
- title-logo (the logo-lab agent, `feature/title-logo`, based on `feature/readable-fonts`): W1–W8.
