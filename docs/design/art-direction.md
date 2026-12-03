# Art Direction: Commet

*The settled visual style of Commet. This is a definition, not a plan: it says what everything looks like and why. If a rule here conflicts with a mockup, this document wins. How each rule was reached is in `art-direction-history.md`. The reference implementation is the asset viewer on `feature/hype-gif` (`mockups/asset-viewer/`).*

## 1. The feel

Commet is **a calm, hand-held pocket universe of your codebase, with the code layer glitching through it.**

You look down at a small, softly lit solar system that loops on its own. Clouds drift, moons swing past and rings shimmer, and the whole scene comes back to where it started without a seam, while the planets themselves creep round the star far more slowly (§7). It reads like a toy you could hold. Over that natural world sits a thin, honest layer of *code*: glyphs, corrupted sectors and decoded labels. It never looks like decoration. It looks like the planet itself briefly showing its source.

**Pillars**
1. **Softness first.** The natural world is gentle, rounded and warm-lit. Nothing is harsh except the code layer, and that only in small doses.
2. **Pixel honesty.** Everything is real 3D, then rendered small and blown up. Every pixel on screen is a real low-resolution pixel. No fake pixel art, no sub-pixel smoothing; surfaces are banded, and only distance is allowed to grade smoothly.
3. **Readable at 180 pixels tall.** Every feature must survive the internal resolution: lines at least 2 px, faces as shapes rather than text, and clear value contrast. If it can't be read at 320×180, it doesn't ship.
4. **Mesmerising loops.** Every moving layer completes a whole number of cycles per loop. The eye never catches a reset. The one exception is the planets' slow orbits round the star (§7).
5. **The code layer is a filter, not a sticker.** Glitches reuse the colours of whatever they cover. One accent colour, used sparingly, marks events.

## 2. Influences

| Influence | What we take | What we deliberately don't |
|---|---|---|
| **Daniel Linssen, *Planetarium*** (2015, managore.itch.io/planetarium), our primary reference | Puffy cream clouds that spill past the planet's silhouette. Chunky ring debris drawn in the planet's own colours. Sparse, static 1 px stars. A single hero planet at about half the frame height. Small warm moons orbiting in front of and behind the disc. The hypnotic, perfectly looping motion. | Its mid-plum background, fully flat shading and 7–9 colour scenes. We keep a lit terminator, a darker space and a richer palette. |
| **The animated teal planet GIF** (moodboard) | The *mesmerising* quality, measured: every layer locked to one loop period, the surface turning one revolution per loop, clouds creeping along the rim and bunching at the limb, warm peach cloud shadows, and moons whose speed changes only through circular projection. | Its GIF compression streaks, which are artefacts, not design. |
| **Adam Robinson-Yu, *A Short Hike*** | The pixel feel: 3D drawn at a low internal resolution and blown up with nearest-neighbour, flat shading, no anti-aliasing, "big and crunchy" pixels. | Its soft outlines. We have none. |
| **64-planet pixel-art grid** (moodboard) | Variety within one family. Orange lava worlds with yellow accents, white ice sheets over blue water, cool-shaded rock, chunky moons and asteroid belts. | Its dithered and hatched shading (we use flat bands). |
| **Cyberbrutalist ASCII references** (acid-lime glyph grid, glyph mosaic) | The glyph vocabulary for the code layer: ◎ ✕ ▢ + · \ / hatching, solid slabs, `{ } ; < > # = *`. Glyph choice driven by content. | Acid lime as a colour. Our accent is teal. |
| **ApprenticeHack avatar V2** (the human's own work) | The robot eye designs on a dark screen visor. | V1's ASCII glyph faces and the mouths. |
| **True-colour planetary science** (verified research) | What *not* to do. Real rings are never magenta or violet, true planet colour is muted, and lava glows by blackbody temperature. Teal is the most physically justified accent on black ([OIII] emission). | Literal true colour. Ours is deliberately richer (see §4). |

## 3. Rendering format

- **Live 3D only.** three.js meshes and GLSL shaders render into a low-resolution target, which is upscaled by the largest integer factor that fits. No sprite sheets and no pre-rendered 2D assets.
- **Internal resolution:** 320×180 by default, for a 1280×720 output at ×4. It's adjustable with a live slider (120–480 px tall). Below about 150 px the astronaut visor gets cramped.
- **Nearest-neighbour only.** No anti-aliasing, no bilinear filtering. Surface colour arrives in quantised bands. The one sanctioned gradient is the per-pixel depth fade (§5).
- **No outlines and no dithering.** Shapes are defined by colour bands, light and silhouette alone.
- **Deterministic.** The same seed and time always give the same pixels. No `Math.random` in render code.
- **Labels and UI** are drawn at native resolution **outside** the pixel pass, in a crisp bitmap pixel font (Planetarium-style tiny lowercase).
- **Reading font (opt-in):** a reader can switch UI text to a reading font, OpenDyslexic or the system sans-serif. It's drawn crisp at the screen's native resolution, still outside the pixel pass and never into the low-resolution target. The default stays the bitmap font. Planet and scene labels on the label canvas stay bitmap for now (human, 2026-12-02, `docs/features/readable-fonts.md`).
- **Wordmark:** the Commet wordmark and its comet emblem are the one piece of UI drawn on the scene's grid: one wordmark pixel is one internal pixel, at the current upscale. They aren't drawn at native resolution in the label font. They're code-drawn pixel shapes in palette colours, under one top-left key light, with the clouds' two flat bands and 1 px offset shadow (concept E, `mockups/logo-lab/` on `feature/logo-lab`; human, 2026-12-02, `docs/features/title-logo.md`). The 16 px comet is the favicon.

## 4. Colour

### Philosophy
- **Two palettes, one for each kind of thing.**
  - **The world** (planets, clouds, rings, space, stars) uses our own **v2** palette: an Earth-anchored family, punchier than true colour.
  - **The crew** (astronauts) uses **BLK 36** (BurakoIRL, lospec.com/palette-list/blk-36), a published pixel-art palette. Its cool blue-whites make the suits read as clean, slightly sci-fi objects against the warmer, more natural world.
- **Why not literal true colour.** Verified measurements show real planets are very muted. Earth's ocean is a slate navy `#2a3543`, forest is near-grey, and Saturn's rings have chroma near zero. We tested a palette built strictly from measured colours with a uniform ×2 saturation boost. It was coherent but too dull for this game, so we rejected it. v2 is a deliberate stylisation: real **lightness and hue relationships**, with richer saturation.
- **Why not Planetarium's pastels.** Planetarium's 7–9 pastel colours on mid-plum read as too soft and too flat for a world with depth. We keep its *shapes and motion*, not its colours.
- **Cohesion rules.** Warm highlights trend toward cream, shadows toward deep navy. Rings and clouds only reuse planet-family colours. Accents stay small. No colour appears in one place without a relative elsewhere in the scene.

### Space and stars (v2)
| Role | Colours | Why |
|---|---|---|
| Space | `#0d0b16` flat | Near-black with a hint of blue-plum. Darker than Planetarium so planets and the depth fade have room to breathe, but never pure black, which reads as dead. |
| Stars | `#3b3866` `#9a90e0` `#fff8ff` | Mostly dim, 1 px, static, with no twinkle. Real stars sit on an orange→white→pale-blue line, so there are no green or saturated stars. |

### Planet family (v2)
All ramps run dark → light, and the shader picks a band per pixel from lighting and terrain.

| Ramp | Colours | Notes |
|---|---|---|
| Ocean | `#141d5c` `#1d3fa6` `#2b6ee0` `#4ea3f7` `#94dcff` | The dominant hue family. Deep navy shadows give Earth its weight. |
| Land | `#123d33` `#1d7350` `#38a85a` `#7cd65a` `#d0f56c` | Lush greens rising to a lime highlight. |
| Polar cap | `#3f4590` `#98a3e8` `#dfe5ff` `#ffffff` | A cool white, kept bluer than the clouds. |
| Cloud | `#30285a` `#f2d8b8` `#f2d8b8` `#fffaf0` | Cream with a **warm** shadow (from the moodboard GIF). The old purple mid-shadow was removed because it clashed. |
| Water (ocean world) | `#0f1a4e` `#18378f` `#2560c8` `#3f92ec` `#86ccff` | |
| Ice | `#5a78ac` `#93b6dc` `#c6e0f4` `#e6f4ff` `#ffffff` | Crevasses use `#16234e` `#24407e` `#3a64b0` `#6a96d6`. |
| Sand / desert | `#6a3a1e` `#a8602c` `#d8944a` `#f0c27a` `#fff0b8` | Iron-oxide tans, never red (Mars is butterscotch). |
| Lava crust | `#0e0809` `#0e0809` `#1c0f0d` `#2e1712` `#432118` | Truly near-black, as real lava rock is (albedo ≲0.1), so the glow carries the planet. *Being shifted slightly bluer (§6).* |
| Lava glow | `#d63c1a` `#ff8a1e` `#ffe066` | Emissive and unlit. Hue follows blackbody temperature. *Being shifted more orange, with yellow only on the hottest cores (§6).* |
| Ash | `#1a1719` `#332e30` `#565052` `#827b7c` | |
| Gas giant | A: `#5a2e1c`→`#fff0d0`; B: `#481a18`→`#ffc6a0` | Jupiter-like cream zones and salmon-brown belts. |
| Moon / barren | `#26262c` `#4a4a54` `#76767f` `#a4a4ac` `#d2d2d6` | Neutral regolith grey. Told apart by craters, not hue. |
| Small orbiting moons | `#a8602c` `#d8944a` `#f0c27a` `#f2d8b8` | Warm peach spheres, as in the moodboard GIF. |
| Toxic (ember) | ground `#3a1c12`→`#e88a34`; slag seas `#150e0e`→`#643218`; crusts (fungus role) `#7a4a1e`→`#e8b45c`; smoke (spore role) `#2a2022`→`#b49680` | The second-worst health band, between lava and desert: cooled slag seas with ember veins, rust ground and dull smoke. Hues sit between lava glow and sand (#19). |
| Haze | ocean `#86ccff`, ice `#ffffff`, toxic `#e07a48` | A thin lit-limb sliver, never an outline. |
| Halo (optional) | `#30285a` | A 1–2 px dark back-shell, one step above space. Off by default. |
| Star (the repo) | disc `#c9361a` `#ff761a` `#ffc93c` `#fff0b8` `#fffaf0`; corona crown `#c9361a`, halo `#481a18` | The Day 1 sun (human, 2026-11-11): five flat limb bands, hottest at the centre, with churning granulation; a flat undithered corona. Emissive; depth fade 0.15, so its cream core stays the hottest point at any distance. Built from the glow, sand, cloud and gas-giant ramps, so no new colours. |

### Rings
`#141d5c` (in the planet's shadow) · `#f2d8b8` (most debris) · `#4ea3f7` · `#94dcff` (specks).

**Rule: rings use only the planet family's own colours, never pink, violet or yellow.** Two reasons:
- **Physics.** No natural ring process makes magenta. Ring colours come from ice and contaminants (cream and tan), fine dust (cool grey) or darkening (charcoal).
- **Perception.** A saturated magenta ring is a near-complement of the land green. Against black it looks brighter and nearer than the planet (the Helmholtz–Kohlrausch effect), so it reads as pasted on.

### Crew (BLK 36, exactly)
| Role | Colours |
|---|---|
| Suit | `#4185d8` `#5ab9e5` `#c1d9f2` `#ffffff`: the blueish cool white the human chose |
| Gear (mitts, boots, backpack, visor rim) | `#293268` `#464b8c` `#6b74b2` `#909edd` |
| Visor | `#12173d` `#29174c`: two near-black tones |
| Glint | `#ffffff` |
| Contributor colours | From BLK 36, hashed per contributor. Shown on shoulder bands, the backpack stripe and the eye glow. |

The crew palette is never retuned. Use the BLK 36 mapping as it is.

### Accent: [OIII] teal
`#004538` `#007c66` `#00bc9c` `#00ffd5`
- **The only accent colour,** reserved for the code layer: events, reveal wavefronts and HUD marks.
- **Why teal:** it is a real emission line (oxygen [OIII], 500.7 nm) and bright to the eye. It sits next to the dark-adapted eye's peak sensitivity, so it's literally the first colour you notice in space, and it can't be confused with any natural surface colour in the palette.
- **Use:** small areas only, under about 10% of pixels. Acid lime was tried and rejected as too loud.

## 5. Depth

- **Fade:** distant objects fade toward the space colour using the v2 depth tint `#1b1f4a`, at strengths 0 / 0.38 / 0.72, then toward `#17172f` at 0.88. Every object keeps its full colours.
- **Per pixel:** the fade level is chosen **per pixel** from each fragment's own camera distance, with thresholds at **12 / 26 / 44**. A planet that straddles a threshold shades its near side and far side differently, and a ring's far arc fades more than its near arc.
- **Smooth (default):** the fade is a **continuous per-pixel blend** toward the depth tint ("pixel-smooth"), so distance grades softly across every planet and ring. It's the one deliberate gradient in the style, chosen by the human over stepped bands for its smoothness. Object-level, 3-band and 6/8-band stepped fades remain as viewer options.
- **Scaled to the system (human, 2026-11-11, #59):** the fade's reach grows with the system, so a whole system seen from its start pose isn't washed out. The first step (0 → 0.38, out to about 10 units, the hero's range) stays as tuned, so a focused planet and its moons fade exactly as in the viewer. Past an extent of 8.4 render units (the `mini` fixture's size), the 0.72 and 0.88 steps move out in proportion to the extent, and always at least as far as the farthest planet seen from the start pose. So the farthest planet of any system's start pose fades by 0.72 or less, the level up to which the health bands still read. The 0.88 step still applies to anything beyond the system, such as when flying out. Code: `web/src/model/depth.ts`.
- **Overview readability:** at a system's start pose, the farthest planet on screen fades by at most 0.72, and its health band still separates from the next band (≥ 0.05 OKLab). Measured on Commet's own repo with `--root src`: before this change every planet sat at 0.84–0.88 and toxic, ash and healthy were 0.03 apart; after it they sit at 0.58–0.72 and 0.07 apart. Checked by `test/render/overview.spec.ts`.
- **Lava** glow fades at half strength, so a distant lava world still glows.
- **Rejected:** cutting colour counts with distance (5/3/2/1 tones). It clipped the look too hard.

## 6. Planets

### Form and shading
- **Shape:** a procedural shader sphere with noise-driven terrain, quantised into colour bands.
- **Light:** a **lit directional terminator**, keyed top-left at about 40°, which gives soft concentric crescents. Its dark side uses each ramp's own darks.
- **Framing:** the hero planet fills **42–50% of frame height** in close-ups, alone, with little clutter.
- **Meaning:** a planet's look shows its **code health** (below). Cleaning code heals the planet. **Planet size = lines of code.**

### What a planet tells you
Every visual property of a planet either carries data or is seeded variety that stays inside one meaning (constitution principle 4; human, 2026-11-06 and 2026-11-09).

| Channel | Encodes | Source |
|---|---|---|
| Look (health band) | Code health, worst to best: **lava → toxic → ash (the desert look) → healthy** | Debt markers per 1k LOC, plus open Qodo findings when opted in (#17/#18). Thresholds live in one constants file |
| Healthy look | Nothing (seeded variety): **lush, ocean or ice**, all three meaning "healthy" | Hash of the planet's stable ID |
| Size | Lines of code (clamped log) | #18 |
| Moons | Test files | #18 |
| Debris | Stale work: stale PRs and abandoned, merged-but-not-deleted or orphaned agent branches | R13; PRs only with the opt-in token |
| Rings | **Open (human, 2026-11-09).** No longer unmerged branches. Rings need a new meaning or stay out of the product view | — |
| Fog, drones, constellations, beacons | Charting (R5), agent sessions (R2b), co-change (R9), notes (R10) | — |

Gas giant and barren moon are **asset-library extras**, never shown in the product view.

**Legibility rules.** Health must inform, not decorate:
1. **Ordered at a glance.** The bands read as one scale, from molten through smouldering and dry to living, so you can rank two planets without a legend. Each step is carried by at least one cue, and no cue runs backwards: lava → toxic by glow, toxic → ash by lightness (both are warm; ash is the lighter ground), ash → healthy by temperature (cool blues and greens under clouds). "Darker" means the ground: lava's glow stays bright with distance by design (§5).
2. **Variety never crosses a band.** Seeded variation (continent shapes, cloud masses, crater layout, the lush/ocean/ice choice) stays recognisably inside its band. A healthy look must never read as a worse band; the known risk is ice reading as "frozen, stale".
3. **Survives distance and size** (on charted land; fog hides health on purpose, see §9). The band stays identifiable on the smallest and farthest planets (about 10 px discs at full depth fade), with clouds, debris and artefacts on top. **Limit (human, 2026-11-10):** the 0.88 full fade stays, for depth. At that distance only lava still reads (measured in `mockups/health-looks/`), so a far planet's band is carried by its label and by selecting it (rule 5), and the look takes over as you fly closer. The bands must stay readable up to the 0.72 level.
4. **Not by hue alone.** Bands also differ in value structure and texture (glowing fissures, slag seas, dunes and craters, clouds and water), so they stay distinct under common colour-vision deficiencies.
5. **Explained on demand.** Selecting a planet shows its band in words and its inputs, e.g. "toxic: 14 debt markers per 1k LOC, Qodo findings unknown". Unknown inputs are labelled unknown (AGENTS.md Rule 1), never shown as healthy.
6. **No look without a meaning.** A biome, modifier or effect enters the product view only with a row in the table above.

### Biomes
| Biome | Look |
|---|---|
| Lush (healthy) | Ocean plus green continents and polar caps (no weather of its own: its clouds are the fog, §9). |
| Ocean (healthy) | Mostly water with a few islands and a lit-limb haze (no weather of its own: its clouds are the fog, §9). |
| Ice (healthy) | White strata over **open dark-blue water leads**, cut by bold jagged crevasses. |
| Desert / crater (ash band) | Wind-dune bands and Worley craters with a dark floor and bright rim. No clouds. |
| Lava (worst band) | Near-black, slightly blue-shaded crust broken by **open molten lava pools** and bold glowing fissures. Low, streaky ash smoke rises off the fissures. |
| Toxic (second-worst band) | Between lava and desert: cooled slag seas with ember veins, rust ground, oxidised orange crusts, dull rust smoke and a warm haze. |
| Gas giant (library extra) | Turbulent alternating bands and a storm. Large sizes only. |
| Barren moon (library extra) | Small, grey, densely cratered. |

### Cracks (lava fissures, ice crevasses)
- **Shape:** Voronoi-edge cracks with straight segments, pointed junctions and branching. Never wobbly noise contours.
- **Width:** main lines are **at least 2 internal px** (measured median 3–5 px), tapering to 1 px tips. They never break into isolated pixels.
- **Scale:** width is set in screen pixels, so lines stay bold at every planet size. Small planets show fewer cracks rather than filling solid.
- **Mix:** each planet balances three things: solid ground, crack networks, and open pools (lava) or water (ice).

### Clouds
- **Meaning (human, 2026-11-16):** in the product, clouds are the fog of war (§9): they cover undiscovered code, and a fully discovered planet has none. The seeded weather below is the cloud layer's look, used by the fog exactly (#228), its cover set by the undiscovered share; lava's ash and toxic's rust smoke keep their own weather.
- **Altitude:** clouds float as their own layer, with bases at r ≈ 1.05, and cast a faint shadow on the terrain, one band darker and offset along the light. Only clouds actually between the surface and the light cast shadows.
- **Form:** clouds **blend into soft continuous clumps**. Each mass is shaded as a single dome, with a lumpy outline that bulges past the silhouette.
- **Cover:** the seeded weather now draws only toxic's rust smoke (about **28%** of the visible disc) and lava's ash (about **8%**); lush and ocean have no weather of their own (their clouds are the fog, §9, with cover set by the undiscovered share). Seeded cover comes from a quantile of the weather density, so it's consistent across seeds.
- **Placement:** noise-clustered into merged masses and east–west streaks, with clear sky between them. Never an even polka-dot scatter.
- **Colour:** two tones, cream plus a warm shadow. Exception: toxic's weather is dull rust smoke (the spore ramp, chroma under 0.05), so it never reads as desert cream.

### Rings
- **Shape:** a thin band of chunky debris. At least 70% of particles are 2×2 or plus-shaped clumps forming clusters, and every dot stays exactly 1 internal pixel at every resolution.
- **Depth sorting:** the front arc is drawn over the disc, and the back arc is hidden behind it.
- **Colour:** the planet's own colours (§4).
- **Meaning:** rings are a modifier on any biome, not a biome. **What they encode is open** (human, 2026-11-09): they no longer mean unmerged branches, because stale work is debris. Until rings get a meaning they stay in the asset library and out of the product view.
- **Parameters:** ring **width** (thread → wide belt) and ring **distance** (hugging the surface → far out) are per-planet values with viewer sliders. Particle density scales with ring area.

### Debris
Stale work (R13) drifts near the planets it touches, as tumbling satellite parts on crooked orbits: a modifier on any planet, whatever its band (human, 2026-11-10; `docs/features/space-debris.md`).
- **Kind by shape:** stale PR = a comms satellite (bus, solar wings, dish); abandoned branch = a snapped mast boom; merged but not deleted = a spent stage; orphaned agent branch = a loose solar array.
- **Size** follows the diff on a log scale (8.5–16 px at hero range). Beyond a cap of 12, the rest is a "+N" count drawn outside the pixel pass.
- **Colour (two debris-only exceptions, approved by the human):** neutral grey metal #3d3d3d #616161 #8e8c8a #b4b2b0, off BLK 36; and a **1 px red outline** #d83843, although outlines are banned everywhere else (§3). Two 2 px red nav lights #ff6866 blink 8 times per loop with staggered phases.
- **Age:** intact (bright outline, lights on) → weathered (dim outline #872a38, one light out, scorch) → broken (fragments, lights dead).
- **Sweep:** when the branch or PR is gone, the piece flashes teal and breaks apart in 1.2 s, leaving no trace.

### Moons
Two per featured planet (about 9 px and 5 px). They are 3-tone warm spheres on inclined elliptical orbits, passing in front at the bottom and fully behind the disc, depth-sorted. Their speed changes come only from circular projection, with no easing. Moons mean test files (#18, up to 24 per planet with the rest counted); how many moons read at a glance isn't designed yet.

### Constellations (co-change)
Files that usually change in the same commit (R9, #211; the human picked option B, "signal", from `mockups/cochange-lab/` on `feature/asset-library`, 2026-11-23). The view's code is `web/src/cochange/`.
- **Only in focus:** lines are drawn only for the focused planet or file; an unfocused frame has none (no hairball). A planet draws one line per partner body, at most 4, at its strongest file pair there; a file one per body holding one of its 5 strongest partners. A partner on the file's own planet can't be drawn without crossing the disc, so it's named under the focused file ("with core/territory.ts"); file focus relies on labels, with no extra surface mark.
- **The signal line:** a dim 2 px rail (`#3b3866`) with 1, 2 or 3 travelling beads by strength step (Jaccard from 0.15, 0.30, 0.50), each bead a `#fff8ff` head and a `#9a90e0` tail, running from the focus to the partner once every 3 s (16 trips a loop). These are the starfield's own three colours, never depth-faded: a constellation is drawn in starlight, as a HUD layer.
- **Don't fight:** lines are whole 2 px stamps at the internal resolution, drawn only over empty space (space or a star) and stopping 1 px short of every body, cloud, moon, drone, beacon, the star and its corona, every label and every marker, then carrying on past it.
- **Draw-in:** over 0.7 s from the focused end, strongest first, 0.1 s apart, easing out. Reduced motion draws them at once with the beads frozen (§7).
- **Off screen:** a partner whose body is off the frame gets an edge arrow (a `#9a90e0` chevron) where its line leaves the frame, with the partner's name; clicking it focuses that partner (the star's: free flight).
- **Missing-pair flag:** a flat teal 12×6 glyph, a filled `#00bc9c` dot linked to an empty `#00ffd5` ring (the pair's missing half), 2 px beside the flagged file's body at mid height, on the side with room for its text. It's an alert, so it's **always visible**, focused or not; its two lines of text ("<file>" / "usually changes with <file>") show while its pair is in focus, for at most 3 flags, strongest first, with the rest as one "+N more" line. Recent changes only (the human, 2026-11-23): a strong partner (3 or more shared commits) changed in the last 10 commits and the file didn't; an older skip is settled. It clears when a later change touches the file, or when the file is charted.
- **Test pairs:** a file paired with its own test gets no line to the moon. The moon gets a 1 px teal tick (2 px tall, 1 px above it), and the planet's flag says "tests usually change with this".

### File highlight
Opening one file (a directory-view row, the review card's diff, a start-here file, a connections row) lights that file's own area of its planet: its territory, the surface cells the fog shares out to it. The area is drawn in one flat band of starlight lavender `#9a90e0` (`world.stars[1]`, the constellations' bead tail), never depth-faded. It's a HUD mark over the ground and its cloud shadows, and as an x-ray over the clouds and haze above it, so fog never hides where the file is. The file's continent's other files' ground is drawn one light band lighter as context, under its clouds. The light shows only while its planet is in focus, and clears with a new focus, another file or the closing of its diff. It's constant, never pulsing, and never teal, which stays for events. It's display only: fog levels never change with it (human, 2026-12-03).

### Hover
Hovering anything clickable (a planet, the star, a drone, debris, the crew ship or a porthole, an edge arrow) shows four 2 px bracket corners round its screen box, in the UI ink (`world.cloud[3]`), in the internal target. They're static and never teal. A small tooltip in the UI font says what it is and what a click does (human, 2026-12-03).

## 7. Motion

- **Loop lock:** every layer except the planets' orbits completes a whole number of cycles per loop. The default loop is **48 s** (human, 2026-11-19, #174; it was 24 s, so every looped layer now runs at half that rate, with the same turns per loop and so the same ratios):
  - the surface turns **2** times, right to left, once every 24 s (about 0.26 rad/s);
  - clouds turn **3** times, once every 16 s, drifting 1.5× faster than the surface so they visibly slide over the terrain;
  - each moon orbits once per surface turn, and so does each drone round its home;
  - the molten lava field churns once per surface turn; the star turns once per loop and its granulation churns once;
  - ring debris flows 1/5 turn per surface turn;
  - the crew's bob, sway and blink, and a drone's idle (its own 12 s loop: bob, drift, look-around, blink, working face and smoke), are locked to whole cycles. They are character animation, not planetary motion, so they kept their rate when the loop doubled (#174).
- **Alternative loop:** 72 s at 3:4 (the old 36 s at 3:4, halved with the default, #174).
- **Slow orbits (human, 2026-11-10, #60; 12 minutes since 2026-11-19, #174):** planets orbit the star very slowly, off the loop: one turn every **12 minutes** (0.5°/s, 15 loops; `ORBIT_SECONDS` in `web/src/model/motion.ts`). One whole turn per 24 s loop would have been 15°/s, which swept a large system past the camera and fought free flight and focus, so the orbits gave up the seamless loop. The 10-minute orbit of #60 isn't a whole number of 48 s loops, so #174 made it 12.
  - Every planet turns at the same constant rate, with no easing, so the system turns as one: planets keep their places relative to each other (the layout's slots and phases), and a speed never reads as data (constitution principle 4).
  - Seen from the start pose, no planet crosses more than 1.5% of the frame per second (over a minute to cross it), in a small system and a large one alike, because the start pose's distance grows with the system. Commet's own outermost planet moves 0.30 units/s, under the slowest free-flight speed (0.5 units/s).
  - Moons, clouds, drones, fog and labels ride with their planet.
  - Orbit position is a function of the frame number alone. Every 21 600 frames (one orbit, 15 loops) the whole scene is exactly frame 0 again.
- **Focus follows the orbit:** clicking a planet, or `[` / `]`, locks the camera onto it. The camera glides in, then moves with the planet along its orbit without turning, so the planet stays centred at the angle and zoom the user chose while the star and the other planets turn past behind it. Escape, or any fly key, returns to free flight from wherever the camera is, and the planet orbits on out of the centre. Home returns to the start pose turned with the orbits, so it frames the system exactly as it first appeared, with every planet as far from the eye (the depth fade of §5 holds).
- **Parallax order:** stars are static, then ring, surface, small moon and large moon, each moving faster.
- **Seamless test:** the difference between the last frame and the first must be no more than a normal frame-to-frame difference, for every loop-locked layer. One loop on (frame 1440) is no longer frame 0 for planets, so render tests pin the frames they compare: they follow a planet with the camera, as focus does, or compare across one whole orbit (`test/render/orbits.spec.ts`).
- **Reduced motion** freezes every layer, orbits included, on the frame where it was switched on (frame 0 when it is on from the start), and switching it off resumes from there, so switching it never moves a planet. Focus cuts instead of gliding. The accessibility settings add two more: **pause all animation** holds the clock (the camera still glides), and **no flashes** snaps fog fronts and pulses and debris sweeps (`View.noFlashes`), while the loop runs on (human, 2026-12-02, `docs/features/accessibility-settings.md` S8).

## 8. Astronauts (the crew)

- **Construction:** a procedural raymarched SDF figure: one continuous surface lit in a single pass, with real self-shadowing (the helmet shadows the shoulders, the arms shadow the torso).
- **Proportions:** chibi. The helmet is about **55%** of the figure's height, with a short, narrow torso. Arms and legs are stubby **single continuous bent tubes** with soft elbows and knees that flex with the idle bob.
- **Visor:** a **4:3 rounded "monitor" screen** in two near-black tones, with a small fixed glint in the top-left corner that never overlaps the eyes.
- **Eyes:** the **ApprenticeHack V2** designs, eyes only:
  - **The set:** dots, cyclops, visor slit, binocular, three, happy, LED bar, heartbeat, slant, X.
  - **Rendering:** evaluated as resolution-independent shapes on the visor, so only the pixel pass pixelates them. They glow unlit in the contributor colour.
  - **Choice:** each contributor's design is picked from a hash of their handle.
  - **Blink:** each astronaut blinks every few seconds.
  - At a distance the eyes shrink with the figure; that's accepted.
- **Contributor identity:** shoulder bands, the backpack stripe and the eye glow.

**Drones (agent sessions).** Each supported provider has its own variation of the base drone D-final, in BLK 36 only and with V2 eyes (`docs/features/agent-drones.md`, `feature/drone-lab`). Drones may also use two provider eye designs, approved by the human on 2026-11-10: **Pills** (Copilot) and a **`>_` prompt** (Codex). That makes 12 eye designs for drones; astronauts keep the 10 V2 designs. OpenCode's and Kiro's near-suit whites are approved too: they stay apart from the crew by size, shape and the dark screen.

## 9. The code layer (ASCII / cyberbrutalist)

- **Glyphs:** custom hand-drawn pixel glyphs at 5–8 px, never font text.
  - **Vocabulary:** ◎ ✕ ▢ + · \ / hatching, solid brutalist slabs, and code glyphs `{ } ; < > # = *`.
  - **Choice:** glyphs are chosen by luminance or content (land, water, cloud).
- **The filter rule:** glitch cells take the colour of the scene they cover, as a darker or lighter step, inverted lightness, a channel slip or a posterise. They never add a new colour. Teal (§4) appears only where something needs to read as an *event*.
- **Adopted: planet artefacts.**
  - **Look:** corrupted sectors inside the planet's own surface shader. A bug glyph in the terrain's inverted lightness sits on a darker band of the same terrain, mixed with flat terrain blocks, terrain moshed in from elsewhere on the planet, flipped light bands and torn rows.
  - **Behaviour:** sectors rotate with the planet and pass under clouds. On lava, glyphs switch to whichever colour contrasts more, so they stay legible.
  - **Count:** scales with planet size, from **1 sector on the smallest planets to 5 on the biggest**, deterministic from the seed.
  - **Glyph clamp:** each sector holds a bounded number of glyph cells across it (3 to 10). Zooming in makes cells larger instead of multiplying them, and zooming out never shrinks a sector below the lower limit; a disc too small to hold one draws none.
  - **Colour:** a glitch cell only reuses the colours it covers (§9's filter rule). The product never adds teal to them.
  - **Motion:** cells re-roll on a loop-locked tick (180 a surface turn); reduced motion, pause and no flashes hold them still.
  - **In the product (the human, 2026-12-03: decorative, as in the mockup):** off by default for `commet open` and **on in the demo**, with a "Glitch artefacts" switch in the settings dialog's Motion pane. Test mode draws none unless a render input asks (`RenderInput.artefacts`). The file highlight, the fog's cloud and the hover bracket draw over them. Code: `web/src/model/artefacts.ts`, `web/src/render/artefacts{,-glsl}.ts`, `web/src/settings/artefacts.ts`.
  - **Asset viewer:** a toggle, off by default, with teal as a sub-toggle and a manual sector override.
- **Adopted: fog of war is cloud (human, 2026-11-16; `docs/features/fog-of-war-art.md`).** Undiscovered code is under **the planets' own cream weather** (#228; the human, 2026-11-25: "keep the same cloud visual language as before just make its coverage proportional… the puffs were smaller and blended into each other"): the asset viewer's `WEATHER.cloud` exactly (small puffs 0.058–0.108 R on 1500 sites, float 0.055, flat 0.6, edges lumpy with satellites, cores domed, each mass shaded as one dome, the offset shadow at the weather's 0.1 R reach), over each undiscovered file's territory (its share of the planet's surface cells, computed when drawing), locked to the ground rather than drifting. The cloud wears the weather's own noise pattern (merged masses and east–west streaks, clear sky between them) at density **0.35** of the planet's sites: a fully undiscovered planet is about 55–60% clouded (somewhat more on a planet of many files, its files' floors added), a partly discovered one carries the part of that pattern over its undiscovered files, and a **fully discovered planet has no clouds**. A site's cloud depends on its own file alone, so a planet's cloudiness is the sum of its undiscovered files' and tracks their share. **Every undiscovered file covers at least 0.35 of its own sites** (its highest in the noise) and no misted file more than that of its own, so fogged always reads cloudier than misted and no undiscovered file ever lies in clear sky (Rule 1; the human chose the full floor, 2026-11-25, accepting about 0.45 cover on a fully fogged planet of many files). **Health shows through the clear sky** between masses (about half of a fully fogged lava world's glow), by the human's choice of option C at the #228 checkpoint (2026-11-25), over A (0.9, an overcast ball that hid health but lost the weather's look) and B (0.5). The planets' own weather (lush, ocean) stays gone in the product, since it is the fog; lava's ash plumes and toxic's rust smoke stay, as health-band cues. Charting a file turns its cloud [OIII] teal while it thins away (about 0.6 s of the 1 s clear); a refog rolls cloud back in from the far edge, with no teal. The dark veil (D2d, adopted 2026-11-11) and #224's C6 storm front (big domed masses at 0.9 cover, bulging past the limb) are replaced, and kept in the asset library's history.
  - **Three levels (#201, #224, #228; the human, 2026-11-25: "there should be no black area… it should be clouds for completely unknown, and misted for read but untested").** Fogged (never reviewed since someone else changed it) is the cloud above. **Misted** (stored `haze`: read, not yet tested) is "a little cloud" in the same language: the viewer's thin weather (`WEATHER.thin`: puffs 0.7× the cloud's on 3061 sites, lift 0.5, float 0.05), flatter (flat 0.4) and much sparser (density 0.07 against the cloud's 0.35; every misted file shows at least 0.07 of its own sites, so read never draws like understood, and never more than 0.35), the same placement rule over each misted file's territory, locked to the ground, no shadow, in `palette.fog.mist`: the cloud's white top on every lit band and its cream only on the night side, so it reads clearly lighter than fogged and is never dark. Clear (understood) has nothing over it. Unknown or damaged fog draws every file fogged, as cloud. Test moons: all cloud when fogged, a thin mist line round the equator when misted. Charting turns the file's cloud teal while it thins to mist; a passed quiz fades the mist site by site (no teal); a change rolls the new level in from the far edge (no teal). The human picked the cloud (C) and the lighter mist, then sparser still (0.07), at the #228 checkpoint (2026-11-25). Numbers: `web/src/model/fog-cloud.ts` (`CLOUD`, `MIST`; `FOG_SKY_TOP`, the cloud's reach, 1.204 R, which drones and the crew ship clear).
- **Candidates, not yet adopted:**
  - glitch packets whose heads carry their source planet's colour;
  - terminal and drifting-band view modes;
  - a pixel↔glyph mosaic transition;
  - decode tags, as inverted-lightness label slabs.

## 10. Spec at a glance and scope

**Scope.** These rules apply to the main 3D view. The 2D map, terminal mode (R11) and status-message card (R12) are separate formats.

| Area | Settled |
|---|---|
| References | *Planetarium* (primary), the teal planet GIF, *A Short Hike* (pixel feel), the 64-planet grid, cyberbrutalist ASCII refs, ApprenticeHack V2 eyes |
| Format | Live 3D with a pixel post-process; 320×180 default; nearest upscale; no outlines, AA or dithering |
| Camera | **Pending:** ortho snapped vs ortho free rotation vs perspective free flight (mockups in progress) |
| Palette | Crew = **BLK 36** exactly; world = **v2**; rings = planet-family colours only |
| Accent | **[OIII] teal**, events only, under 10% of pixels |
| Depth | v2 fade with full colours; **pixel-smooth** per-pixel blend by distance (stepped and object modes as options); its reach scales with the system, so the farthest planet at the start pose fades ≤ 0.72 (#59) |
| Planet meaning | Code-health bands lava → toxic → ash → healthy (lush, ocean or ice); size = LOC; moons = tests; debris = stale work; fog, drones and constellations carry the rest (§6 "What a planet tells you") |
| Planet types | Healthy: lush, ocean, ice. Ash: desert/crater. Toxic. Lava. Library extras: gas giant, barren moon |
| Shading | Quantised bands, lit directional terminator, hero at 42–50% of frame, optional moons and halo |
| Cracks | ≥2 px jagged Voronoi cracks plus open lava pools / ice water |
| Clouds | Float r≈1.05, offset shadow, blended clumps. They are the fog (§9): the cream weather at 0.35 of the sites over undiscovered files, locked to the ground, health showing through its clear sky (#228); misted (read, untested) files get a little thin weather, white and never dark; seeded weather only as toxic's smoke (~28%, 1.5× drift) and lava's ash (~8%) |
| Rings | Thin chunky clumps, 1 px dots, front arc over disc; meaning open, library only until it has one |
| Motion | 48 s loop lock (surface 2 : clouds 3, #174); 72 s 3:4 alternative; planets orbit once per 12 min, off the loop, and focus follows them (#60, #174); reduced motion freezes |
| Astronaut | Chibi SDF, 4:3 screen visor, ApprenticeHack V2 eyes, BLK 36 |
| Code layer | Filter-style glyphs; planet artefacts in the product: on in the demo, a settings toggle (off by default in `commet open`), never teal |
| Labels and UI | Bitmap pixel font at native resolution, outside the pixel pass; an opt-in reading font (OpenDyslexic or system sans-serif) for UI text, default bitmap (human, 2026-12-02) |
| File highlight | the opened file's area in flat starlight lavender over its fog (an x-ray), its continent one band lighter; focus only; never teal (§6) |
| Hover | 2 px ink bracket corners and a tooltip on anything clickable; static (§6) |
| Constellations | Option B "signal" (#211): focus only; a dim 2 px rail with 1–3 beads by strength in the starfield's colours, only over empty space, 1 px clear of everything; 0.7 s draw-in, at once under reduced motion; edge arrows; the teal missing-pair flag, always visible (§6 "Constellations") |

**Not designed yet:** per-agent drones (the base drone D-final is picked on `feature/drone-lab`), captain's log beacons, the suspicious-silence flag, many moons at a glance, warp transitions, and the label/UI layout.

**In progress:** lava and ice open areas, orange lava with yellow accents, and bluer lava rock (§6); the pixel-smooth default switch (§5).

## 11. Rejected directions (don't revisit without new evidence)

| Direction | Why it was rejected |
|---|---|
| Decorative, hash-picked biomes | Planet looks now encode code health (human, 2026-11-06 and 2026-11-09). Seeded variety lives only inside a band. |
| Rings as unmerged branches (#18) | Stale work is debris (R13; human, 2026-11-09). Rings' meaning is open. |
| Acid-lime and violet toxic | Read as a different world, not as "less bad than lava", and the violet broke the ring hue rule. Replaced by ember for the health band (#19). |
| Sprite sheets / pre-rendered 2D | Breaks live 3D and the per-pixel depth fade. |
| Planetarium pastels (v1) | Too soft and flat for a world with depth. |
| Research "true colour ×2" shared palette | Coherent but too muted. |
| Apollo and the other Lospec palettes for the world | v2 is preferred; BLK 36 is kept for the crew only. |
| BLK 36 banded space gradient | Space stays flat v2. |
| Pink, violet or yellow ring dust | Not physical, and clashes (§4). |
| Acid lime accent | Too loud; teal is quieter and physically justified. |
| ASCII glyph faces and mouths | Replaced by ApprenticeHack V2 eyes. |
| Depth colour budgets (5/3/2/1) | Clipped the look too hard. |
| Copying the moodboard GIF's vertical streaks | They're GIF compression artefacts. |

## 12. Where the numbers live

The asset viewer is the reference implementation (`mockups/asset-viewer/`):
- **`planet-ramps.js`:** `V2_PLANET_RAMPS` (the world palette).
- **`palette-map.js`:** `mapPalette('blk-36')` (the crew).
- **`viewer.js`:** `DEPTH_RANGES` (12/26/44), `LOOP` (24 s, 2:3; the mockup's own loop; the product's is §7), `WEATHER` (cover and float), `CRACKS` (crack frequency and cut).
- **`npm test`** guards the solid clouds, the cloud shadow, crack width, per-pixel depth and loop seams.

References live in `<main-checkout>/.archive/docs/design/refs/`. That folder is gitignored, so use absolute paths: `planetarium-teal-ring.png`, `moodboard-planet-gif/planet.gif`, `vibe-neon-ring-gif-frame.png`, `planet-variety-grid-64.png`, `ascii-cyberbrutalist-lime.png`, `ascii-glyph-mosaic.png`. The colour research is in `.archive/docs/design/colour-research/`.
